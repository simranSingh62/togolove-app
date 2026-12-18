import { Link, useLocalSearchParams, useRouter } from "expo-router";
import * as ScreenCapture from "expo-screen-capture";
import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { apiRequest, asApiError } from "../../api/client";
import { blockMatchPartner } from "../../api/matches";
import {
  ButtonRow,
  Card,
  PageTitle,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "../../components/ui";
import { fonts, light } from "../../config/theme";
import { useT } from "../../i18n";
import type { Match } from "../../types/matches";
import { formatDate } from "../../types/matches";

export default function MatchDetail() {
  const router = useRouter();
  const t = useT();
  const { id } = useLocalSearchParams<{ id: string }>();

  const [match, setMatch] = useState<Match | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<"accepted" | "declined" | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [revealingPhone, setRevealingPhone] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState("");
  const [blocking, setBlocking] = useState(false);
  const [blockError, setBlockError] = useState<string | null>(null);

  async function onConfirmBlock() {
    if (!match || blocking) return;
    setBlocking(true);
    setBlockError(null);
    try {
      await blockMatchPartner(match.id, blockReason);
      router.replace("/matches");
    } catch (err) {
      setBlockError(asApiError(err).message || t("match.blockErr"));
    } finally {
      setBlocking(false);
    }
  }

  async function revealUnlockedPhone() {
    if (!match?.phone_unlocked || revealingPhone) return;
    setRevealingPhone(true);
    try {
      const res = await apiRequest<{
        data: { phone_unlocked: boolean; phone: string | null };
      }>("POST", `/me/matches/${match.id}/exchange-phone`);
      if (res.data.phone_unlocked) {
        setMatch((prev) =>
          prev && prev.partner
            ? {
                ...prev,
                phone_unlocked: true,
                partner: {
                  ...prev.partner,
                  contact: {
                    phone: res.data.phone,
                    tiktok_username: prev.partner.contact?.tiktok_username ?? "",
                  },
                },
              }
            : prev,
        );
        setPhoneRevealed(true);
      }
    } catch {
      if (match?.partner?.contact?.phone) setPhoneRevealed(true);
    } finally {
      setRevealingPhone(false);
    }
  }

  const load = useCallback(async () => {
    try {
      const res = await apiRequest<{ data: Match }>("GET", `/me/matches/${id}`);
      setMatch(res.data);
      setLoadError(null);
    } catch (err) {
      const api = asApiError(err);
      setLoadError(
        api.status === 404 ? t("match.notFound") : api.message,
      );
    }
  }, [id, t]);

  useEffect(() => {
    let active = true;
    apiRequest<{ data: Match }>("GET", `/me/matches/${id}`)
      .then((res) => {
        if (!active) return;
        setMatch(res.data);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        const api = asApiError(err);
        setLoadError(
          api.status === 404 ? t("match.notFound") : api.message,
        );
      });
    return () => {
      active = false;
    };
  }, [id, t]);

  const confirmed = match?.status === "both_accepted";

  // Signed photo URLs last 5 minutes: fetch the match again before they expire
  useEffect(() => {
    if (!confirmed) return;
    const timer = setInterval(load, 4 * 60 * 1000);
    return () => clearInterval(timer);
  }, [confirmed, load]);

  // Protect partner photos: FLAG_SECURE on Android + screenshot warning listener on iOS/Android
  // (keeps Apple's required physical iPhone Screen Recording un-blacked while enforcing Section 4)
  useEffect(() => {
    if (!confirmed || Platform.OS === "web") return;
    if (Platform.OS === "android") {
      ScreenCapture.preventScreenCaptureAsync().catch(() => {});
    }
    const sub = ScreenCapture.addScreenshotListener(() => {
      Alert.alert(t("match.screenshotWarnTitle"), t("match.screenshotWarnText"));
    });
    return () => {
      sub.remove();
      if (Platform.OS === "android") {
        ScreenCapture.allowScreenCaptureAsync().catch(() => {});
      }
    };
  }, [confirmed, t]);

  async function respond(decision: "accepted" | "declined") {
    setSubmitting(true);
    setMessage(null);
    try {
      const res = await apiRequest<{ data: Match }>(
        "POST",
        `/matches/${id}/respond`,
        { decision },
      );
      setMatch(res.data);
      setConfirm(null);
      if (decision === "declined") router.replace("/matches");
    } catch (err) {
      const api = asApiError(err);
      setConfirm(null);
      if (api.status === 409) {
        setMessage(
          api.code === "match_expired" ? t("match.expired") : t("match.conflict"),
        );
        await load();
      } else {
        setMessage(api.message);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const p = match?.partner;
  const unavailable =
    !!match &&
    (match.status === "declined" || match.status === "expired" || !p);
  const canRespond =
    match?.status === "awaiting_consent" && match.my_consent === "pending";
  const waitingOther =
    match?.status === "awaiting_consent" && match.my_consent === "accepted";

  return (
    <Screen>
      <Link href="/matches" replace style={styles.back}>
        {t("matches.back")}
      </Link>

      {!match && !loadError && (
        <Card>
          <Text style={styles.muted}>{t("common.loading")}</Text>
        </Card>
      )}

      {loadError && (
        <Card>
          <Text style={styles.muted}>{loadError}</Text>
        </Card>
      )}

      {match && unavailable && (
        <Card>
          <Text style={styles.muted}>{t("matches.unavailable")}</Text>
        </Card>
      )}

      {match && p && !unavailable && (
        <>
          <PageTitle>
            {p.first_name}, {p.age} {t("common.years")}
          </PageTitle>

          <Card>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("match.city")}</Text>
              <Text style={styles.infoVal}>
                {p.city} · {p.country_of_residence}
              </Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("match.profession")}</Text>
              <Text style={styles.infoVal}>{p.profession}</Text>
            </View>
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("match.looking")}</Text>
              <Text style={styles.infoVal}>{t(`looking.${p.looking_for}`)}</Text>
            </View>

            {match.admin_note ? (
              <View style={styles.note}>
                <Text style={styles.noteLabel}>{t("match.note")}</Text>
                <Text style={styles.noteText}>{match.admin_note}</Text>
              </View>
            ) : null}

            {match.status === "awaiting_consent" && match.expires_at && (
              <Text style={styles.deadline}>
                {t("matches.replyBefore")} {formatDate(match.expires_at)}
              </Text>
            )}

            {message && <Text style={styles.error}>{message}</Text>}

            {canRespond && confirm === null && (
              <ButtonRow>
                <SecondaryButton
                  title={t("match.decline")}
                  onPress={() => setConfirm("declined")}
                />
                <PrimaryButton
                  title={t("match.accept")}
                  onPress={() => setConfirm("accepted")}
                />
              </ButtonRow>
            )}

            {canRespond && confirm !== null && (
              <View style={styles.confirmBox}>
                <Text style={styles.confirmText}>
                  {confirm === "accepted"
                    ? t("match.confirmAccept")
                    : t("match.confirmDecline")}
                </Text>
                <ButtonRow>
                  <SecondaryButton
                    title={t("common.cancel")}
                    onPress={() => setConfirm(null)}
                  />
                  <PrimaryButton
                    title={submitting ? t("match.sending") : t("match.confirm")}
                    disabled={submitting}
                    onPress={() => respond(confirm)}
                  />
                </ButtonRow>
              </View>
            )}

            {waitingOther && (
              <View style={styles.confirmBox}>
                <Text style={styles.confirmText}>{t("match.waitingOther")}</Text>
              </View>
            )}
          </Card>

          {confirmed && (
            <>
              <Card>
                <Text style={styles.sectionTitle}>
                  {t("match.confirmedTitle")}
                </Text>
                <Text style={styles.muted}>{t("match.confirmedText")}</Text>
                <Text style={styles.confidentialNote}>{t("match.confidentialNote")}</Text>

                <ButtonRow>
                  <PrimaryButton
                    title={`${t("match.openChat")} · ${p.first_name}`}
                    onPress={() =>
                      router.push({
                        pathname: "/matches/chat",
                        params: { id: String(match.id) },
                      } as never)
                    }
                  />
                </ButtonRow>

                <View style={styles.grid}>
                  {[...p.photos]
                    .sort((a, b) => a.slot - b.slot)
                    .map((ph) => (
                      <View key={ph.slot} style={styles.photoWrap}>
                        <Image source={{ uri: ph.url }} style={styles.photo} />
                        <View style={styles.pill}>
                          <Text style={styles.pillText}>
                            {t("photos.label").replace("{n}", String(ph.slot))}
                          </Text>
                        </View>
                      </View>
                    ))}
                </View>
              </Card>

              <Card>
                <Text style={styles.sectionTitle}>{t("match.contact")}</Text>
                {!match.phone_unlocked ? (
                  <Text style={styles.muted}>{t("match.phoneLockedNote")}</Text>
                ) : phoneRevealed && p.contact?.phone ? (
                  <Pressable
                    style={styles.infoRow}
                    onPress={() => Linking.openURL(`tel:${p.contact?.phone}`)}
                  >
                    <Text style={styles.infoKey}>{t("app.f.phone")}</Text>
                    <Text style={styles.link}>{p.contact.phone}</Text>
                  </Pressable>
                ) : (
                  <View>
                    <Text style={styles.muted}>{t("match.phoneUnlockedNote")}</Text>
                    <ButtonRow>
                      <PrimaryButton
                        title={t("match.exchangePhoneBtn")}
                        onPress={revealUnlockedPhone}
                        disabled={revealingPhone}
                      />
                    </ButtonRow>
                  </View>
                )}

                {p.contact?.tiktok_username ? (
                  <Pressable
                    style={styles.infoRow}
                    onPress={() =>
                      Linking.openURL(
                        `https://www.tiktok.com/@${p.contact?.tiktok_username}`,
                      )
                    }
                  >
                    <Text style={styles.infoKey}>TikTok</Text>
                    <Text style={styles.link}>
                      @{p.contact.tiktok_username}
                    </Text>
                  </Pressable>
                ) : null}
                <Text style={styles.privacy}>{t("match.privacy")}</Text>
              </Card>
            </>
          )}

          <Card>
            <View style={styles.safetyActions}>
              <Pressable
                onPress={() =>
                  router.push({
                    pathname: "/report",
                    params: { matchId: String(match.id), partnerName: p.first_name },
                  } as never)
                }
                style={styles.reportBtn}
                accessibilityRole="button"
              >
                <Text style={styles.reportBtnText}>{t("match.reportChat")}</Text>
              </Pressable>
              <Pressable
                onPress={() => setBlockOpen((prev) => !prev)}
                style={styles.blockOutlineBtn}
                accessibilityRole="button"
              >
                <Text style={styles.blockOutlineText}>{t("match.blockBtn")}</Text>
              </Pressable>
            </View>

            {blockOpen && (
              <View style={styles.blockBox}>
                <Text style={styles.blockTitle}>{t("match.blockTitle")}</Text>
                <Text style={styles.blockText}>{t("match.blockConfirmText")}</Text>
                <TextInput
                  style={styles.blockInput}
                  value={blockReason}
                  onChangeText={setBlockReason}
                  placeholder={t("match.blockReasonPlaceholder")}
                  placeholderTextColor={light.textMuted}
                  maxLength={500}
                />
                {blockError && <Text style={styles.error}>{blockError}</Text>}
                <ButtonRow>
                  <SecondaryButton
                    title={t("common.cancel")}
                    onPress={() => {
                      if (!blocking) setBlockOpen(false);
                    }}
                  />
                  <PrimaryButton
                    title={t("match.blockConfirmBtn")}
                    onPress={onConfirmBlock}
                    disabled={blocking}
                  />
                </ButtonRow>
              </View>
            )}
          </Card>
        </>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  muted: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
  },
  sectionTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: light.text,
    textAlign: "center",
    marginBottom: 6,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    gap: 12,
  },
  infoKey: { fontFamily: fonts.sans, color: light.textMuted, fontSize: 13 },
  infoVal: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 14,
    flexShrink: 1,
    textAlign: "right",
  },
  note: {
    backgroundColor: light.goldSoft,
    borderRadius: 12,
    padding: 14,
    marginTop: 14,
  },
  noteLabel: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 12,
    marginBottom: 4,
  },
  noteText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 21,
  },
  deadline: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 12,
    marginTop: 14,
  },
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 13,
    marginTop: 14,
  },
  confirmBox: {
    backgroundColor: light.background,
    borderRadius: 12,
    padding: 14,
    marginTop: 16,
  },
  confirmText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  photoWrap: {
    width: "31%",
    aspectRatio: 3 / 4,
    borderRadius: 12,
    overflow: "hidden",
  },
  photo: { width: "100%", height: "100%" },
  pill: {
    position: "absolute",
    left: 6,
    bottom: 6,
    backgroundColor: light.text,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  pillText: {
    fontFamily: fonts.sansSemiBold,
    color: light.white,
    fontSize: 10,
  },
  link: { fontFamily: fonts.sansBold, color: light.goldDark, fontSize: 14 },
  privacy: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 14,
  },
  confidentialNote: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    backgroundColor: light.goldSoft,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 11,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 10,
  },
  safetyActions: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
  },
  reportBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: light.border,
    backgroundColor: light.background,
  },
  reportBtnText: {
    fontFamily: fonts.sansSemiBold,
    color: light.textMuted,
    fontSize: 13,
  },
  blockOutlineBtn: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: light.error,
    backgroundColor: light.errorBg,
  },
  blockOutlineText: {
    fontFamily: fonts.sansSemiBold,
    color: light.error,
    fontSize: 13,
  },
  blockBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: light.error,
    backgroundColor: light.errorBg,
    gap: 10,
  },
  blockTitle: {
    fontFamily: fonts.sansBold,
    color: light.error,
    fontSize: 15,
    textAlign: "center",
  },
  blockText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 13,
    lineHeight: 19,
    textAlign: "center",
  },
  blockInput: {
    backgroundColor: light.white,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: light.text,
  },
});
