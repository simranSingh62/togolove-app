import { Link, useRouter } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { apiRequest, asApiError } from "../../api/client";
import { routeForStatus } from "../../auth/routing";
import {
  ButtonRow,
  Card,
  PageTitle,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "../../components/ui";
import { ENV } from "../../config/env";
import { fonts, light } from "../../config/theme";
import { getLocale, useT } from "../../i18n";
import { setMockPaymentOutcome } from "../../mocks";

const APP_RETURN_LINK = "togolove://payment/return";

function getReturnUrl() {
  if (Platform.OS === "web" && typeof window !== "undefined") {
    return `${window.location.origin}/payment/return`;
  }
  return `${ENV.SITE_URL}/paiement/retour?mobile=1&lang=${getLocale()}`;
}

type PaymentStatus = "pending" | "paid" | "failed" | "cancelled" | "refunded";
type InitiateResponse = {
  data: {
    payment_id: number;
    amount: number;
    currency: string;
    status: PaymentStatus;
    checkout_url: string;
  };
};
type PaymentResponse = {
  data: {
    payment_id: number;
    amount: number;
    currency: string;
    status: PaymentStatus;
    payment_method?: string | null;
    paid_at?: string;
  };
};
type PaymentMethodOption = {
  id: string;
  type: "gateway" | "manual" | "sandbox";
  name: string;
  subtitle: string;
  configured: boolean;
};
type MethodsResponse = { data: PaymentMethodOption[] };
type ConfigResponse = { data: { fee_amount: number; fee_currency?: string } };
type MeResponse = { data: { status: string } };

type Phase =
  | "idle"
  | "starting"
  | "waiting"
  | "submitted"
  | "paid"
  | "failed"
  | "cancelled";

const MANUAL_PROOF_METHODS = new Set([
  "pi_spi",
  "mixx_yas",
  "flooz",
  "bank_transfer",
  "local_mobile",
  "cash_deposit",
]);

function money(n: number, currency?: string) {
  const unit = !currency || currency.toUpperCase() === "XOF" ? "FCFA" : currency.toUpperCase();
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} ${unit}`;
}

export default function Payment() {
  const router = useRouter();
  const t = useT();
  const [phase, setPhase] = useState<Phase>("idle");
  const [paymentId, setPaymentId] = useState<number | null>(null);
  const [fee, setFee] = useState<number | null>(null);
  const [currency, setCurrency] = useState<string>("XOF");
  const [methods, setMethods] = useState<PaymentMethodOption[]>([]);
  const [selectedMethod, setSelectedMethod] = useState<string>("");
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ConfigResponse>("GET", "/config")
      .then((res) => {
        setFee(res.data.fee_amount);
        if (res.data.fee_currency) setCurrency(res.data.fee_currency);
      })
      .catch(() => {});
    apiRequest<MethodsResponse>("GET", "/payments/methods")
      .then((res) => {
        const list = res.data ?? [];
        setMethods(list);
        const preferred = list.find((m) => m.configured) ?? list[0];
        if (preferred) setSelectedMethod(preferred.id);
      })
      .catch(() => {});
    apiRequest<MeResponse>("GET", "/application/status")
      .then((res) => {
        if (res.data.status === "active") setPhase("paid");
      })
      .catch(() => {});
  }, []);

  const checkApplicationActive = useCallback(async () => {
    try {
      const st = await apiRequest<MeResponse>("GET", "/application/status");
      if (st.data.status === "active") {
        setPhase("paid");
        return true;
      }
    } catch {
      // ignore network flake
    }
    return false;
  }, []);

  // The app NEVER decides that a payment succeeded: it only reads the status
  // returned by the API (set by the provider webhook / sandbox checkout on the server).
  const checkPayment = useCallback(
    async (id: number | null) => {
      if (id === null) {
        await checkApplicationActive();
        return;
      }
      try {
        const res = await apiRequest<PaymentResponse>("GET", `/payments/${id}`);
        const s = res.data.status;
        if (s === "paid") setPhase("paid");
        else if (s === "failed") setPhase("failed");
        else if (s === "cancelled") setPhase("cancelled");
        else if (
          res.data.payment_method &&
          MANUAL_PROOF_METHODS.has(res.data.payment_method)
        ) {
          setPhase("submitted");
        } else await checkApplicationActive();
      } catch {
        await checkApplicationActive();
      }
    },
    [checkApplicationActive],
  );

  // Poll every 3 seconds (max ~2 minutes) while waiting
  useEffect(() => {
    if (phase !== "waiting") return;
    let tries = 0;
    const timer = setInterval(() => {
      tries += 1;
      checkPayment(paymentId);
      if (tries >= 40) clearInterval(timer);
    }, 3000);
    return () => clearInterval(timer);
  }, [phase, paymentId, checkPayment]);

  async function onPay() {
    setMessage(null);
    setPhase("starting");
    const returnUrl = getReturnUrl();
    try {
      const res = await apiRequest<InitiateResponse>(
        "POST",
        "/payments/initiate",
        {
          return_url: returnUrl,
          platform: Platform.OS === "web" ? "web" : "mobile",
          ...(selectedMethod ? { method: selectedMethod } : {}),
        },
      );
      setPaymentId(res.data.payment_id);
      setPhase("waiting");

      if (!ENV.USE_MOCKS) {
        if (Platform.OS === "web" && typeof window !== "undefined") {
          window.location.href = res.data.checkout_url;
          return;
        }
        try {
          await WebBrowser.openAuthSessionAsync(
            res.data.checkout_url,
            APP_RETURN_LINK,
          );
        } catch {
          // browser could not open or closed manually: check status below
        }
        await checkPayment(res.data.payment_id);
      }
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 403) {
        try {
          const st = await apiRequest<MeResponse>("GET", "/application/status");
          if (st.data.status === "active") {
            setPhase("paid");
            return;
          }
          if (st.data.status === "payment_pending") {
            setPhase("waiting");
            return;
          }
        } catch {
          // fallback to unavailable message
        }
      }
      setPhase("idle");
      const firstValidation = api.errors
        ? Object.values(api.errors).flat().find(Boolean)
        : undefined;
      setMessage(
        api.status === 403
          ? t("payment.unavailable")
          : firstValidation || api.message,
      );
    }
  }

  async function onContinue() {
    try {
      const me = await apiRequest<MeResponse>("GET", "/auth/me");
      router.replace(routeForStatus(me.data.status));
    } catch {
      router.replace("/status");
    }
  }

  function retry() {
    setPaymentId(null);
    setMessage(null);
    setPhase("idle");
  }

  function simulate(outcome: "paid" | "failed" | "cancelled") {
    setMockPaymentOutcome(outcome);
    if (paymentId !== null) checkPayment(paymentId);
  }

  const amountText = fee ? money(fee, currency) : "";

  return (
    <Screen>
      <Link href="/status" replace style={styles.back}>
        {t("common.back")}
      </Link>

      <PageTitle>{t("payment.title")}</PageTitle>

      <Card>
        {Platform.OS === "ios" ? (
          <View>
            <Text style={styles.title}>{t("payment.iosConciergeTitle")}</Text>
            <Text style={styles.text}>{t("payment.iosConciergeText")}</Text>

            <ButtonRow>
              <SecondaryButton
                title={t("profile.refresh")}
                onPress={onContinue}
              />
              <PrimaryButton
                title={t("supportChat.openBtn")}
                onPress={() => router.push("/support-chat")}
              />
            </ButtonRow>
          </View>
        ) : (
        <>
        {(phase === "idle" || phase === "starting") && (
          <View>
            <Text style={styles.label}>{t("payment.fee")}</Text>
            <Text style={styles.amount}>{amountText || "…"}</Text>
            <Text style={styles.text}>{t("payment.intro")}</Text>

            {methods.length > 0 && !(methods.length === 1 && methods[0].id === "sandbox") && (
              <View style={styles.methodsBox}>
                <Text style={styles.methodsLabel}>
                  {getLocale() === "fr" ? "Moyen de paiement" : "Payment method"}
                </Text>
                {methods.map((m) => {
                  const active = selectedMethod === m.id;
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => {
                        setSelectedMethod(m.id);
                        setMessage(null);
                      }}
                      style={[styles.methodItem, active && styles.methodItemActive]}
                    >
                      <View style={styles.methodInfo}>
                        <Text style={styles.methodName}>{m.name}</Text>
                        <Text style={styles.methodSub} numberOfLines={2}>
                          {m.subtitle}
                        </Text>
                      </View>
                      <View style={[styles.radio, active && styles.radioActive]} />
                    </Pressable>
                  );
                })}
              </View>
            )}

            {message && <Text style={styles.error}>{message}</Text>}

            <ButtonRow>
              <PrimaryButton
                title={
                  phase === "starting"
                    ? t("payment.preparing")
                    : amountText
                      ? `${t("payment.pay")} ${amountText}`
                      : t("payment.pay")
                }
                disabled={phase === "starting"}
                onPress={onPay}
              />
            </ButtonRow>
          </View>
        )}

        {phase === "waiting" && (
          <View>
            <ActivityIndicator color={light.gold} size="large" />
            <Text style={styles.title}>{t("payment.waitingTitle")}</Text>
            <Text style={styles.text}>{t("payment.waitingText")}</Text>

            <ButtonRow>
              <SecondaryButton
                title={t("payment.check")}
                onPress={() => checkPayment(paymentId)}
              />
            </ButtonRow>

            {ENV.USE_MOCKS && (
              <View style={styles.demo}>
                <Text style={styles.demoLabel}>{t("payment.simulation")}</Text>
                <View style={styles.demoChips}>
                  <Pressable
                    style={styles.demoChip}
                    onPress={() => simulate("paid")}
                  >
                    <Text style={styles.demoChipText}>{t("payment.paidChip")}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.demoChip}
                    onPress={() => simulate("failed")}
                  >
                    <Text style={styles.demoChipText}>{t("payment.failedChip")}</Text>
                  </Pressable>
                  <Pressable
                    style={styles.demoChip}
                    onPress={() => simulate("cancelled")}
                  >
                    <Text style={styles.demoChipText}>{t("payment.cancelledChip")}</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
        )}

        {phase === "submitted" && (
          <View>
            <View style={styles.okCircle}>
              <Text style={styles.okTick}>✓</Text>
            </View>
            <Text style={styles.title}>{t("payment.submittedTitle")}</Text>
            <Text style={styles.text}>{t("payment.submittedText")}</Text>
            <ButtonRow>
              <PrimaryButton title={t("common.continue")} onPress={onContinue} />
            </ButtonRow>
          </View>
        )}

        {phase === "paid" && (
          <View>
            <View style={styles.okCircle}>
              <Text style={styles.okTick}>✓</Text>
            </View>
            <Text style={styles.title}>{t("payment.paidTitle")}</Text>
            <Text style={styles.text}>{t("payment.paidText")}</Text>
            <ButtonRow>
              <PrimaryButton title={t("common.continue")} onPress={onContinue} />
            </ButtonRow>
          </View>
        )}

        {(phase === "failed" || phase === "cancelled") && (
          <View>
            <View style={styles.failCircle}>
              <Text style={styles.failTick}>✕</Text>
            </View>
            <Text style={styles.title}>
              {phase === "failed"
                ? t("payment.failedTitle")
                : t("payment.cancelledTitle")}
            </Text>
            <Text style={styles.text}>{t("payment.failedText")}</Text>
            <ButtonRow>
              <PrimaryButton title={t("common.retry")} onPress={retry} />
            </ButtonRow>
          </View>
        )}
        </>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  label: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    textAlign: "center",
  },
  amount: {
    fontFamily: fonts.serif,
    fontSize: 36,
    color: light.text,
    textAlign: "center",
    marginTop: 6,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 22,
    color: light.text,
    textAlign: "center",
    marginTop: 14,
  },
  text: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 12,
  },
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 13,
    textAlign: "center",
    marginTop: 14,
  },
  okCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: light.gold,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  okTick: { fontFamily: fonts.sansBold, color: light.onGold, fontSize: 28 },
  failCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: light.error,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
  },
  failTick: { fontFamily: fonts.sansBold, color: light.white, fontSize: 26 },
  demo: {
    marginTop: 22,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: light.border,
  },
  demoLabel: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 12,
    marginBottom: 8,
  },
  demoChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  demoChip: {
    borderWidth: 1,
    borderColor: light.gold,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  demoChipText: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 12,
  },
  methodsBox: {
    marginTop: 18,
    gap: 8,
  },
  methodsLabel: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 12,
    textTransform: "uppercase",
    letterSpacing: 0.6,
    marginBottom: 4,
  },
  methodItem: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 14,
    paddingVertical: 11,
    paddingHorizontal: 14,
    backgroundColor: light.background,
  },
  methodItemActive: {
    borderColor: light.gold,
    backgroundColor: light.goldSoft,
  },
  methodInfo: {
    flex: 1,
  },
  methodName: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 14,
  },
  methodSub: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: light.border,
    backgroundColor: light.white,
  },
  radioActive: {
    borderColor: light.gold,
    backgroundColor: light.gold,
  },
});
