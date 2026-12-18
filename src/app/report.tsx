import { useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import { blockMatchPartner } from "../api/matches";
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
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

// Contract §11: POST /support/report  { subject (max 150), message (max 2000), match_id? }
const SUBJECT_MAX = 150;
const MESSAGE_MAX = 2000;

const CATEGORY_KEYS = [
  "report.cat.photo",
  "report.cat.harassment",
  "report.cat.fake",
  "report.cat.scam",
  "report.cat.other",
] as const;

export default function Report() {
  const router = useRouter();
  const t = useT();
  const { matchId, partnerName } = useLocalSearchParams<{
    matchId?: string;
    partnerName?: string;
  }>();
  const parsedMatchId = matchId ? Number(matchId) : NaN;
  const hasMatch = Number.isFinite(parsedMatchId) && parsedMatchId > 0;

  const [selectedCat, setSelectedCat] = useState<string>("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  function goBack() {
    if (hasMatch && alsoBlock && sent) {
      router.replace("/matches");
      return;
    }
    if (router.canGoBack()) router.back();
    else router.replace("/settings");
  }

  function pickCategory(label: string) {
    setSelectedCat(label);
    const tagged = partnerName ? `${label} · ${partnerName}` : label;
    setSubject(tagged.slice(0, SUBJECT_MAX));
    if (errors.subject) setErrors((prev) => ({ ...prev, subject: "" }));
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
        ...(hasMatch ? { match_id: parsedMatchId } : {}),
      });
      if (hasMatch && alsoBlock) {
        await blockMatchPartner(parsedMatchId, `${subject.trim()}: ${message.trim()}`);
      }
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
          {hasMatch ? (
            <View style={styles.contextBanner}>
              <Text style={styles.contextText}>
                {t("report.partnerContext")} {partnerName || `#${parsedMatchId}`}
              </Text>
            </View>
          ) : null}

          <Text style={styles.intro}>{t("report.intro")}</Text>

          {hasMatch ? (
            <View style={styles.catWrap}>
              <Text style={styles.catLabel}>{t("report.categoryLabel")}</Text>
              <View style={styles.catGrid}>
                {CATEGORY_KEYS.map((key) => {
                  const label = t(key);
                  const active = selectedCat === label;
                  return (
                    <Pressable
                      key={key}
                      onPress={() => pickCategory(label)}
                      style={[styles.catChip, active && styles.catChipActive]}
                      accessibilityRole="button"
                    >
                      <Text
                        style={[
                          styles.catChipText,
                          active && styles.catChipTextActive,
                        ]}
                      >
                        {label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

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

          {hasMatch ? (
            <CheckRow
              checked={alsoBlock}
              onToggle={() => setAlsoBlock((prev) => !prev)}
            >
              {t("report.alsoBlock")}
            </CheckRow>
          ) : null}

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
  contextBanner: {
    backgroundColor: light.goldSoft,
    borderRadius: 10,
    padding: 10,
    marginBottom: 10,
  },
  contextText: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 13,
  },
  catWrap: { marginTop: 12, marginBottom: 4, gap: 8 },
  catLabel: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
  },
  catGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  catChip: {
    borderWidth: 1,
    borderColor: light.border,
    backgroundColor: light.background,
    borderRadius: 16,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catChipActive: {
    borderColor: light.gold,
    backgroundColor: light.goldSoft,
  },
  catChipText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: light.text,
  },
  catChipTextActive: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
  },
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
