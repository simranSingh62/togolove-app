import { Link, useRouter } from "expo-router";
import { useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import { routeForStatus } from "../auth/routing";
import { saveToken } from "../auth/session";
import {
  ButtonRow,
  Card,
  Field,
  type FieldInputHandle,
  Grid,
  PageTitle,
  PrimaryButton,
  Screen,
  useIsNarrow,
} from "../components/ui";
import { ENV } from "../config/env";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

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

export default function Login() {
  const router = useRouter();
  const t = useT();
  const narrow = useIsNarrow();
  const passwordRef = useRef<FieldInputHandle | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string | undefined>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onLogin() {
    const e: Record<string, string> = {};
    if (!email.trim() || !email.includes("@"))
      e.email = t("login.invalidEmail");
    if (!password) e.password = t("login.enterPassword");
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length > 0) return;

    setLoading(true);
    try {
      const res = await apiRequest<AuthResponse>("POST", "/auth/login", {
        email: email.trim(),
        password,
      });
      await saveToken(res.data.token);
      router.replace(routeForStatus(res.data.user.status));
    } catch (err) {
      const api = asApiError(err);
      if (api.status === 401) {
        setFormError(t("login.badCredentials"));
      } else if (api.status === 429) {
        setFormError(t("login.tooMany"));
      } else if (api.status === 422 && api.errors) {
        setErrors({
          email: api.errors.email?.[0],
          password: api.errors.password?.[0],
        });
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
          style={[styles.logo, narrow && styles.logoNarrow]}
          resizeMode="contain"
          accessibilityLabel="TOGOLOVE VIP Matchmaking"
        />
      </View>

      <PageTitle subtitle={t("login.subtitle")}>{t("login.title")}</PageTitle>

      <Card>
        <Grid>
          <Field
            label={t("login.email")}
            value={email}
            onChangeText={setEmail}
            placeholder={t("login.emailPlaceholder")}
            keyboardType="email-address"
            autoCapitalize="none"
            autoComplete="email"
            textContentType="emailAddress"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordRef.current?.focus()}
            error={errors.email}
          />
          <Field
            inputRef={passwordRef}
            label={t("login.password")}
            value={password}
            onChangeText={setPassword}
            placeholder="••••••••"
            secureTextEntry
            autoCapitalize="none"
            autoComplete="password"
            textContentType="password"
            returnKeyType="go"
            onSubmitEditing={onLogin}
            error={errors.password}
          />
        </Grid>

        <Link href="/forgot-password" style={styles.forgot}>
          {t("login.forgot")}
        </Link>

        {formError && <Text style={styles.formError}>{formError}</Text>}

        <ButtonRow>
          <PrimaryButton
            title={loading ? t("login.submitting") : t("login.submit")}
            disabled={loading}
            onPress={onLogin}
          />
        </ButtonRow>

        <Text style={styles.bottom}>
          {t("login.noAccount")}{" "}
          <Link href="/register" style={styles.link}>
            {t("login.create")}
          </Link>
        </Text>
      </Card>

      {ENV.USE_MOCKS && (
        <View style={styles.demo}>
          <Text style={styles.demoTitle}>{t("login.demoTitle")}</Text>
          <Text style={styles.demoText}>{t("login.demoLine1")}</Text>
          <Text style={styles.demoText}>
            draft@test.com · pending@test.com · approved@test.com ·
            payment_pending@test.com · active@test.com · rejected@test.com ·
            suspended@test.com
          </Text>
          <Text style={styles.demoText}>{t("login.demoLine3")}</Text>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  logoWrap: { alignItems: "center", marginTop: 8 },
  logo: { width: 150, height: 150 },
  logoNarrow: { width: 112, height: 112 },
  forgot: {
    fontFamily: fonts.sansSemiBold,
    alignSelf: "flex-end",
    color: light.goldDark,
    fontSize: 13,
    marginTop: 12,
  },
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
  demo: { marginTop: 20, gap: 4 },
  demoTitle: {
    fontFamily: fonts.sansBold,
    color: light.pageGold,
    fontSize: 12,
  },
  demoText: {
    fontFamily: fonts.sans,
    color: light.pageMuted,
    fontSize: 11,
    lineHeight: 16,
  },
});
