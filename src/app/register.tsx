import { Link, useRouter } from "expo-router";
import { useState } from "react";
import { Image, Linking, StyleSheet, Text, View } from "react-native";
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
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const mismatch =
    passwordConfirmation.length > 0 && password !== passwordConfirmation;

  const canSubmit =
    email.length > 0 &&
    address.trim().length >= 3 &&
    password.length >= 8 &&
    password === passwordConfirmation &&
    acceptedTerms &&
    acceptedPrivacy;

  async function onRegister() {
    setErrors({});
    setFormError(null);
    setLoading(true);
    try {
      const res = await apiRequest<AuthResponse>("POST", "/auth/register", {
        email: email.trim(),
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

        {formError && <Text style={styles.formError}>{formError}</Text>}

        <ButtonRow>
          <PrimaryButton
            title={loading ? t("register.submitting") : t("register.submit")}
            disabled={!canSubmit || loading}
            onPress={onRegister}
          />
        </ButtonRow>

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
  link: { fontFamily: fonts.sansBold, color: light.goldDark },
});
