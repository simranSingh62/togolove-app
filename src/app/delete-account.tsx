import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import { clearToken } from "../auth/session";
import {
    ButtonRow,
    Card,
    Field,
    Grid,
    PageTitle,
    PrimaryButton,
    Screen,
    SecondaryButton,
} from "../components/ui";
import { ENV } from "../config/env";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

const DANGER = "#B3261E";

function DangerButton(props: {
  title: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={props.disabled}
      onPress={props.onPress}
      style={[styles.danger, props.disabled && styles.dangerOff]}
    >
      <Text style={styles.dangerText}>{props.title}</Text>
    </Pressable>
  );
}

// Contract §9 / rule 9: POST /me/delete-request { password } -> 202
export default function DeleteAccount() {
  const router = useRouter();
  const t = useT();
  const [password, setPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }

  function onContinue() {
    setFormError(null);
    if (!password) {
      setPasswordError(t("common.required"));
      return;
    }
    setPasswordError(null);
    setConfirming(true);
  }

  async function onDelete() {
    setSending(true);
    setFormError(null);
    try {
      await apiRequest("POST", "/me/delete-request", { password });
      // The account is being deleted: forget the token on this device
      await clearToken();
      setDone(true);
    } catch (err) {
      const api = asApiError(err);
      setConfirming(false);
      if (api.errors?.password) {
        setPasswordError(api.errors.password[0]);
      } else if (api.status === 429) {
        setFormError(t("login.tooMany"));
      } else {
        setFormError(api.message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen>
      {!done && (
        <Pressable onPress={goBack} accessibilityRole="button">
          <Text style={styles.back}>{t("language.back")}</Text>
        </Pressable>
      )}

      <PageTitle>{t("settings.delete")}</PageTitle>

      {done ? (
        <Card>
          <Text style={styles.okTitle}>{t("delete.okTitle")}</Text>
          <Text style={styles.text}>{t("delete.okText")}</Text>
          <ButtonRow>
            <PrimaryButton
              title={t("delete.backHome")}
              onPress={() => router.replace("/")}
            />
          </ButtonRow>
        </Card>
      ) : (
        <Card>
          <Text style={styles.text}>{t("delete.warning")}</Text>

          <Grid>
            <Field
              label={t("login.password")}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              placeholder="••••••••"
              hint={t("delete.hint")}
              error={passwordError ?? undefined}
            />
          </Grid>

          {formError ? <Text style={styles.error}>{formError}</Text> : null}

          {!confirming && (
            <ButtonRow>
              <SecondaryButton title={t("common.cancel")} onPress={goBack} />
              <PrimaryButton title={t("common.continue")} onPress={onContinue} />
            </ButtonRow>
          )}

          {confirming && (
            <View style={styles.confirmBox}>
              <Text style={styles.confirmText}>{t("delete.confirmText")}</Text>
              <ButtonRow>
                <SecondaryButton
                  title={t("delete.no")}
                  onPress={() => setConfirming(false)}
                />
                <DangerButton
                  title={sending ? t("delete.deleting") : t("delete.yes")}
                  disabled={sending}
                  onPress={onDelete}
                />
              </ButtonRow>
            </View>
          )}

          {ENV.USE_MOCKS && (
            <Text style={styles.demo}>{t("delete.demo")}</Text>
          )}
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  text: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 22,
  },
  okTitle: {
    fontFamily: fonts.serif,
    fontSize: 22,
    color: light.text,
    textAlign: "center",
    marginBottom: 10,
  },
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 13,
    marginTop: 14,
  },
  confirmBox: {
    backgroundColor: light.errorBg,
    borderWidth: 1,
    borderColor: light.error,
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
  },
  confirmText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  danger: {
    flexGrow: 1,
    backgroundColor: DANGER,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: "center",
  },
  dangerOff: { opacity: 0.5 },
  dangerText: {
    fontFamily: fonts.sansBold,
    color: light.white,
    fontSize: 15,
  },
  demo: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 11,
    marginTop: 16,
  },
});
