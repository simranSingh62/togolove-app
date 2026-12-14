import { useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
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
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

// Contract §11: POST /support/report  { subject (max 150), message (max 2000) }
const SUBJECT_MAX = 150;
const MESSAGE_MAX = 2000;

export default function Report() {
  const router = useRouter();
  const t = useT();
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function goBack() {
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }

  async function send() {
    const e: Record<string, string> = {};
    if (!subject.trim()) e.subject = t("common.required");
    if (!message.trim()) e.message = t("common.required");
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length > 0) return;

    setSending(true);
    try {
      await apiRequest("POST", "/support/report", {
        subject: subject.trim(),
        message: message.trim(),
      });
      setSent(true);
    } catch (err) {
      const api = asApiError(err);
      if (api.errors) {
        setErrors({
          ...(api.errors.subject ? { subject: api.errors.subject[0] } : {}),
          ...(api.errors.message ? { message: api.errors.message[0] } : {}),
        });
      } else {
        setFormError(api.message);
      }
    } finally {
      setSending(false);
    }
  }

  return (
    <Screen>
      <Pressable onPress={goBack} accessibilityRole="button">
        <Text style={styles.back}>{t("language.back")}</Text>
      </Pressable>

      <PageTitle>{t("settings.report")}</PageTitle>

      {sent ? (
        <Card>
          <Text style={styles.okTitle}>{t("report.okTitle")}</Text>
          <Text style={styles.okText}>{t("report.okText")}</Text>
          <ButtonRow>
            <PrimaryButton title={t("report.backSettings")} onPress={goBack} />
          </ButtonRow>
        </Card>
      ) : (
        <Card>
          <Text style={styles.intro}>{t("report.intro")}</Text>

          <Grid>
            <Field
              label={t("report.subject")}
              value={subject}
              onChangeText={setSubject}
              maxLength={SUBJECT_MAX}
              error={errors.subject}
            />
            <Field
              label={t("report.message")}
              value={message}
              onChangeText={setMessage}
              maxLength={MESSAGE_MAX}
              multiline
              numberOfLines={6}
              style={styles.multiline}
              error={errors.message}
              hint={`${message.length} / ${MESSAGE_MAX}`}
            />
          </Grid>

          {formError ? <Text style={styles.error}>{formError}</Text> : null}

          <ButtonRow>
            <PrimaryButton
              title={sending ? t("report.sending") : t("report.send")}
              disabled={sending}
              onPress={send}
            />
          </ButtonRow>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  intro: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    lineHeight: 19,
  },
  multiline: { minHeight: 150, textAlignVertical: "top" },
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 13,
    marginTop: 14,
  },
  okTitle: {
    fontFamily: fonts.serif,
    fontSize: 22,
    color: light.text,
    textAlign: "center",
  },
  okText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
  },
});
