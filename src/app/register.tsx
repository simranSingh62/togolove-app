import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Linking, Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import { routeForStatus } from "../auth/routing";
import { saveToken } from "../auth/session";
import {
  ButtonRow,
  Card,
  CheckRow,
  Field,
  Grid,
  PageTitle,
  PrimaryButton,
  Screen,
} from "../components/ui";
import { ENV } from "../config/env";
import {
  isStrictEmail,
  isStrongPassword,
  isValidOtp,
  sanitizeOtp,
} from "../config/profileOptions";
import { fonts, light } from "../config/theme";
import { getLocale, useT } from "../i18n";

const SITE = ENV.SITE_URL;

type AuthResponse = {
  data: {
    token: string;
    user: {
      id: number;
      email: string;
      role: string;
      status: string;
      locale: string;
    };
  };
};

export default function Register() {
  const router = useRouter();
  const t = useT();
  const [step, setStep] = useState<"details" | "otp">("details");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [otp, setOtp] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const mismatch =
    passwordConfirmation.length > 0 && password !== passwordConfirmation;

  const canSendOtp =
    isStrictEmail(email) &&
    address.trim().length >= 3 &&
    isStrongPassword(password) &&
    password === passwordConfirmation &&
    acceptedTerms &&
    acceptedPrivacy;

  const canRegister = isValidOtp(otp);

  async function onSendOtp() {
    const nextErrors: Record<string, string | undefined> = {};
    if (!isStrictEmail(email)) nextErrors.email = t("login.invalidEmail");
    if (address.trim().length < 3) nextErrors.address = t("app.err.addressMin");
    if (!isStrongPassword(password)) nextErrors.password = t("register.passwordStrong");
    if (password !== passwordConfirmation) {
      setFormError(t("register.mismatch"));
    } else {
      setFormError(null);
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0 || !canSendOtp) return;

    setLoading(true);
    try {
      await apiRequest("POST", "/auth/send-register-otp", {
        email: email.trim(),
        locale: getLocale(),
      });
      setStep("otp");
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 422 && api.errors) {
        setErrors({
          email: api.errors.email?.[0],
        });
      } else if (api.status === 429) {
        setFormError(t("login.tooMany"));
      } else {
        setFormError(api.message);
      }
    } finally {
      setLoading(false);
    }
  }

  async function onRegister() {
    if (!isValidOtp(otp)) {
      setErrors({ otp: t("register.otpRequired") });
      return;
    }
    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      const res = await apiRequest<AuthResponse>("POST", "/auth/register", {
        email: email.trim(),
        otp: otp.trim(),
        address: address.trim(),
        locale: getLocale(),
        password,
        password_confirmation: passwordConfirmation,
        accepted_terms: acceptedTerms,
        accepted_privacy: acceptedPrivacy,
      });
      await saveToken(res.data.token);
      router.replace(routeForStatus(res.data.user.status));
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 422 && api.errors) {
        setErrors({
          email: api.errors.email?.[0],
          otp: api.errors.otp?.[0],
          address: api.errors.address?.[0],
          password: api.errors.password?.[0],
        });
      } else if (api.status === 429) {
        setFormError(t("login.tooMany"));
      } else {
        setFormError(api.message);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <Link href="/" replace style={styles.back}>
        {t("common.home")}
      </Link>

      <View style={styles.logoWrap}>
        <Image
          source={require("../../assets/logo.png")}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="TOGOLOVE VIP Matchmaking"
        />
      </View>

      <PageTitle subtitle={t("register.subtitle")}>
        {t("register.title")}
      </PageTitle>

      <Card>
        {step === "details" ? (
          <>
            <Grid>
              <Field
                label={t("login.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("login.emailPlaceholder")}
                keyboardType="email-address"
                autoCapitalize="none"
                error={errors.email}
              />
              <Field
                label={t("register.address")}
                value={address}
                onChangeText={setAddress}
                placeholder={t("register.addressPlaceholder")}
                error={errors.address}
              />
              <Field
                label={t("login.password")}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                secureTextEntry
                autoCapitalize="none"
                hint={t("register.passwordHint")}
                error={errors.password}
              />
              <Field
                label={t("register.confirm")}
                value={passwordConfirmation}
                onChangeText={setPasswordConfirmation}
                placeholder="••••••••"
                secureTextEntry
                autoCapitalize="none"
                error={mismatch ? t("register.mismatch") : undefined}
              />
            </Grid>

            <CheckRow
              checked={acceptedTerms}
              onToggle={() => setAcceptedTerms(!acceptedTerms)}
            >
              {t("register.acceptThe")}{" "}
              <Text
                style={styles.link}
                onPress={() => Linking.openURL(`${SITE}/conditions`)}
              >
                {t("settings.terms")}
              </Text>
            </CheckRow>

            <CheckRow
              checked={acceptedPrivacy}
              onToggle={() => setAcceptedPrivacy(!acceptedPrivacy)}
            >
              {t("register.acceptThePrivacy")}{" "}
              <Text
                style={styles.link}
                onPress={() => Linking.openURL(`${SITE}/confidentialite`)}
              >
                {t("settings.privacy")}
              </Text>
            </CheckRow>

            <View style={styles.notice}>
              <Text style={styles.noticeText}>{t("register.zeroTolerance")}</Text>
            </View>

            {formError && <Text style={styles.formError}>{formError}</Text>}

            <ButtonRow>
              <PrimaryButton
                title={loading ? t("forgot.sending") : t("register.continueOtp")}
                disabled={!canSendOtp || loading}
                onPress={onSendOtp}
              />
            </ButtonRow>
          </>
        ) : (
          <>
            <View style={styles.notice}>
              <Text style={styles.noticeText}>{t("register.otpSent")}</Text>
              <Text style={styles.noticeEmail}>{email.trim()}</Text>
            </View>
            <Grid>
              <Field
                label={t("register.otpLabel")}
                value={otp}
                onChangeText={(v) => setOtp(sanitizeOtp(v))}
                placeholder={t("register.otpPlaceholder")}
                keyboardType="number-pad"
                autoCapitalize="none"
                maxLength={6}
                error={errors.otp}
              />
            </Grid>

            {formError && <Text style={styles.formError}>{formError}</Text>}

            <ButtonRow>
              <PrimaryButton
                title={loading ? t("register.submitting") : t("register.submit")}
                disabled={!canRegister || loading}
                onPress={onRegister}
              />
            </ButtonRow>

            <View style={styles.actionsRow}>
              <Pressable onPress={onSendOtp} disabled={loading}>
                <Text style={styles.linkSmall}>{t("register.resendOtp")}</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setFormError(null);
                  setErrors({});
                  setStep("details");
                }}
              >
                <Text style={styles.linkSmall}>{t("register.editDetails")}</Text>
              </Pressable>
            </View>
          </>
        )}

        <Text style={styles.bottom}>
          {t("register.haveAccount")}{" "}
          <Link href="/login" style={styles.link}>
            {t("login.title")}
          </Link>
        </Text>
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  logoWrap: { alignItems: "center", marginTop: 8 },
  logo: { width: 150, height: 150 },
  formError: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 13,
    marginTop: 14,
  },
  bottom: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    textAlign: "center",
    marginTop: 20,
  },
  notice: {
    backgroundColor: "#FAF6EF",
    borderWidth: 1,
    borderColor: light.gold,
    borderRadius: 12,
    padding: 12,
    marginBottom: 14,
    alignItems: "center",
  },
  noticeText: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: light.text,
    textAlign: "center",
  },
  noticeEmail: {
    fontFamily: fonts.sansBold,
    fontSize: 14,
    color: light.goldDark,
    marginTop: 4,
  },
  actionsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 14,
  },
  linkSmall: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: light.goldDark,
    textDecorationLine: "underline",
  },
  link: { fontFamily: fonts.sansBold, color: light.goldDark },
});
