import { Link } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import {
  ButtonRow,
  Card,
  Field,
  Grid,
  PageTitle,
  PrimaryButton,
  Screen,
} from "../components/ui";
import {
  isStrictEmail,
  isStrongPassword,
  isValidOtp,
  sanitizeOtp,
} from "../config/profileOptions";
import { fonts, light } from "../config/theme";
import { getLocale, useT } from "../i18n";

type Step = "email" | "otp" | "password" | "done";

export default function ForgotPassword() {
  const t = useT();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSendOtp() {
    if (!isStrictEmail(email)) {
      setError(t("login.invalidEmail"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await apiRequest("POST", "/auth/forgot-password", {
        email: email.trim(),
        locale: getLocale(),
      });
      setStep("otp");
    } catch (err) {
      const api = asApiError(err);
      setError(api.status === 429 ? t("login.tooMany") : api.message);
    } finally {
      setLoading(false);
    }
  }

  async function onVerifyOtp() {
    if (!isValidOtp(otp)) {
      setError(t("reset.codeRequired"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await apiRequest("POST", "/auth/verify-reset-otp", {
        email: email.trim(),
        otp: otp.trim(),
      });
      setStep("password");
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 429) {
        setError(t("login.tooMany"));
      } else {
        setError(api.errors?.otp?.[0] ?? t("forgot.otpInvalid"));
      }
    } finally {
      setLoading(false);
    }
  }

  async function onResetPassword() {
    if (!isStrongPassword(password)) {
      setError(t("reset.passwordMin"));
      return;
    }
    if (password !== confirm) {
      setError(t("register.mismatch"));
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await apiRequest("POST", "/auth/reset-password", {
        email: email.trim(),
        otp: otp.trim(),
        token: otp.trim(),
        password,
        password_confirmation: confirm,
      });
      setStep("done");
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 429) {
        setError(t("login.tooMany"));
      } else {
        const first =
          api.errors?.otp?.[0] ??
          api.errors?.token?.[0] ??
          api.errors?.password?.[0] ??
          api.errors?.email?.[0];
        setError(first ?? api.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Link href="/login" replace style={styles.back}>
        {t("forgot.back")}
      </Link>

      <PageTitle subtitle={t("forgot.subtitle")}>{t("forgot.title")}</PageTitle>

      <Card>
        {step === "email" && (
          <View>
            <Grid>
              <Field
                label={t("login.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("login.emailPlaceholder")}
                keyboardType="email-address"
                autoCapitalize="none"
                error={error ?? undefined}
              />
            </Grid>
            <ButtonRow>
              <PrimaryButton
                title={loading ? t("forgot.sending") : t("forgot.send")}
                disabled={loading}
                onPress={onSendOtp}
              />
            </ButtonRow>
            <Link href="/reset-password" style={styles.backBtn}>
              {t("forgot.haveCode")}
            </Link>
          </View>
        )}

        {step === "otp" && (
          <View>
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{t("forgot.sent")}</Text>
              <Text style={styles.noticeEmail}>{email.trim()}</Text>
            </View>
            <Grid>
              <Field
                label={t("forgot.otpLabel")}
                value={otp}
                onChangeText={(v) => setOtp(sanitizeOtp(v))}
                placeholder={t("forgot.otpPlaceholder")}
                keyboardType="number-pad"
                autoCapitalize="none"
                maxLength={6}
                error={error ?? undefined}
              />
            </Grid>
            <ButtonRow>
              <PrimaryButton
                title={loading ? t("forgot.verifying") : t("forgot.verifyOtp")}
                disabled={loading}
                onPress={onVerifyOtp}
              />
            </ButtonRow>
            <View style={styles.actionsRow}>
              <Pressable onPress={onSendOtp} disabled={loading}>
                <Text style={styles.linkSmall}>{t("forgot.resendOtp")}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setError(null);
                  setStep("email");
                }}
              >
                <Text style={styles.linkSmall}>{t("forgot.changeEmail")}</Text>
              </Pressable>
            </View>
          </View>
        )}

        {step === "password" && (
          <View>
            <Grid>
              <Field
                label={t("reset.newPassword")}
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                placeholder={t("reset.passwordHint")}
              />
              <Field
                label={t("register.confirm")}
                value={confirm}
                onChangeText={setConfirm}
                secureTextEntry
                autoCapitalize="none"
                error={error ?? undefined}
              />
            </Grid>
            <ButtonRow>
              <PrimaryButton
                title={loading ? t("reset.saving") : t("reset.submit")}
                disabled={loading}
                onPress={onResetPassword}
              />
            </ButtonRow>
          </View>
        )}

        {step === "done" && (
          <View>
            <Text style={styles.success}>{t("reset.success")}</Text>
            <Link href="/login" replace style={styles.backBtn}>
              {t("login.submit")}
            </Link>
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  notice: {
    backgroundColor: light.background,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: light.border,
    padding: 12,
  },
  noticeText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  noticeEmail: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 13,
    textAlign: "center",
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 18,
  },
  linkSmall: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 13,
  },
  success: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
  },
  backBtn: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 14,
    textAlign: "center",
    marginTop: 20,
  },
});
