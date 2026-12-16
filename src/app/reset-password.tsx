import { Link, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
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
import { useT } from "../i18n";

export default function ResetPassword() {
  const t = useT();
  const params = useLocalSearchParams<{ token?: string; email?: string }>();
  const [email, setEmail] = useState(params.email ?? "");
  const [otp, setOtp] = useState(params.token ?? "");
  const [verified, setVerified] = useState(false);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(false);

  async function onVerifyOtp() {
    if (!isStrictEmail(email)) {
      setError(t("login.invalidEmail"));
      return;
    }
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
      setVerified(true);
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

  async function onSubmit() {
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
      setDone(true);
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

      <PageTitle subtitle={t("reset.subtitle")}>{t("reset.title")}</PageTitle>

      <Card>
        {done ? (
          <View>
            <Text style={styles.success}>{t("reset.success")}</Text>
            <Link href="/login" replace style={styles.backBtn}>
              {t("login.submit")}
            </Link>
          </View>
        ) : !verified ? (
          <View>
            <Grid>
              <Field
                label={t("login.email")}
                value={email}
                onChangeText={setEmail}
                placeholder={t("login.emailPlaceholder")}
                keyboardType="email-address"
                autoCapitalize="none"
              />
              <Field
                label={t("reset.codeLabel")}
                value={otp}
                onChangeText={(v) => setOtp(sanitizeOtp(v))}
                placeholder={t("reset.codePlaceholder")}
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
          </View>
        ) : (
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
                onPress={onSubmit}
              />
            </ButtonRow>
          </View>
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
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
