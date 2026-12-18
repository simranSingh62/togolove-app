import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../../api/client";
import TikTokButton from "../../components/TikTokButton";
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
import type { TranslationKey } from "../../i18n";
import type { Match } from "../../types/matches";
import { formatDate } from "../../types/matches";

function badgeFor(m: Match, t: (k: TranslationKey) => string) {
  if (m.status === "both_accepted")
    return { text: t("matches.badge.confirmed"), kind: "done" };
  if (m.my_consent === "accepted")
    return { text: t("matches.badge.sent"), kind: "sent" };
  return { text: t("matches.badge.todo"), kind: "todo" };
}

export default function Matches() {
  const router = useRouter();
  const t = useT();
  const [matches, setMatches] = useState<Match[] | null>(null);
  const [appStatus, setAppStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [matchRes, statusRes] = await Promise.all([
        apiRequest<{ data: Match[] }>("GET", "/me/matches"),
        apiRequest<{ data: { status: string } }>(
          "GET",
          "/application/status",
        ).catch(() => null),
      ]);
      const st = statusRes?.data?.status ?? null;
      if (st === "draft") {
        router.replace("/application");
        return;
      }
      setAppStatus(st);
      setMatches(matchRes.data);
      setError(null);
    } catch (err) {
      setError(asApiError(err).message);
    }
  }, [router]);

  // reload every time the screen comes back into focus
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );

  const isPending = appStatus === "pending";
  const needsPayment =
    appStatus === "approved" || appStatus === "payment_pending";
  const isBlocked = appStatus === "rejected" || appStatus === "suspended";

  return (
    <Screen tab="explore">
      <PageTitle subtitle={t("matches.subtitle")}>
        {isPending ? t("nav.explore") : t("matches.title")}
      </PageTitle>

      {isPending && (
        <View style={styles.banner}>
          <View style={styles.pillRow}>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>
                {t("status.chip.pending")}
              </Text>
            </View>
          </View>
          <Text style={styles.bannerTitle}>
            {t("explore.pendingBannerTitle")}
          </Text>
          <Text style={styles.bannerText}>
            {t("explore.pendingBannerText")}
          </Text>
          <ButtonRow>
            <SecondaryButton title={t("profile.refresh")} onPress={load} />
            <PrimaryButton
              title={t("explore.viewProfile")}
              onPress={() => router.push("/status")}
            />
          </ButtonRow>
        </View>
      )}

      {needsPayment && (
        <View style={styles.banner}>
          <Text style={styles.bannerTitle}>
            {t("explore.approvedBannerTitle")}
          </Text>
          <Text style={styles.bannerText}>
            {t("explore.approvedBannerText")}
          </Text>
          <ButtonRow>
            <PrimaryButton
              title={
                Platform.OS === "ios"
                  ? t("explore.viewProfile")
                  : t("explore.completePayment")
              }
              onPress={() => router.push("/status")}
            />
          </ButtonRow>
        </View>
      )}

      {isBlocked && (
        <Card>
          <Text style={styles.emptyTitle}>{t("status.default.title")}</Text>
          <ButtonRow>
            <PrimaryButton
              title={t("explore.viewProfile")}
              onPress={() => router.push("/status")}
            />
          </ButtonRow>
        </Card>
      )}

      {error && (
        <Card>
          <Text style={styles.muted}>{error}</Text>
          <ButtonRow>
            <SecondaryButton title={t("common.retry")} onPress={load} />
          </ButtonRow>
        </Card>
      )}

      {!error && matches === null && !isPending && (
        <Card>
          <Text style={styles.muted}>{t("common.loading")}</Text>
        </Card>
      )}

      {!error && matches !== null && matches.length === 0 && !isPending && !needsPayment && !isBlocked && (
        <Card>
          <View style={styles.pillRow}>
            <View style={styles.statusPill}>
              <Text style={styles.statusPillText}>{t("matches.activeBadge")}</Text>
            </View>
          </View>
          <Text style={styles.emptyTitle}>{t("matches.emptyTitle")}</Text>
          <Text style={styles.muted}>{t("matches.emptyText")}</Text>
          <ButtonRow>
            <SecondaryButton title={t("profile.refresh")} onPress={load} />
            <PrimaryButton
              title={t("explore.viewProfile")}
              onPress={() => router.push("/status")}
            />
          </ButtonRow>
          <View style={styles.tiktokWrap}>
            <TikTokButton variant="light" />
          </View>
        </Card>
      )}

      {!error && matches !== null && !isBlocked && (
        <Card>
          <Text style={styles.exploreTitle}>{t("matches.shortcutsTitle")}</Text>
          <Pressable
            accessibilityRole="button"
            style={styles.shortcutRow}
            onPress={() => router.push("/status")}
          >
            <View style={styles.shortcutIcon}>
              <Ionicons name="person-outline" size={18} color={light.goldDark} />
            </View>
            <View style={styles.shortcutText}>
              <Text style={styles.shortcutLabel}>{t("matches.shortcutProfile")}</Text>
              <Text style={styles.shortcutSub}>{t("matches.shortcutProfileSub")}</Text>
            </View>
            <Text style={styles.shortcutChevron}>›</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            style={[styles.shortcutRow, styles.shortcutLast]}
            onPress={() => router.push("/support-chat")}
          >
            <View style={styles.shortcutIcon}>
              <Ionicons name="chatbubble-ellipses-outline" size={18} color={light.goldDark} />
            </View>
            <View style={styles.shortcutText}>
              <Text style={styles.shortcutLabel}>{t("matches.shortcutSupport")}</Text>
              <Text style={styles.shortcutSub}>{t("matches.shortcutSupportSub")}</Text>
            </View>
            <Text style={styles.shortcutChevron}>›</Text>
          </Pressable>
        </Card>
      )}

      {(isPending || needsPayment) && (
        <Card>
          <Text style={styles.exploreTitle}>{t("explore.howTitle")}</Text>
          <View style={styles.stepBox}>
            <Text style={styles.stepHeading}>{t("explore.step1Title")}</Text>
            <Text style={styles.stepCopy}>{t("explore.step1Text")}</Text>
          </View>
          <View style={styles.stepBox}>
            <Text style={styles.stepHeading}>{t("explore.step2Title")}</Text>
            <Text style={styles.stepCopy}>{t("explore.step2Text")}</Text>
          </View>
          <View style={styles.stepBox}>
            <Text style={styles.stepHeading}>{t("explore.step3Title")}</Text>
            <Text style={styles.stepCopy}>{t("explore.step3Text")}</Text>
          </View>
          <View style={styles.tiktokWrap}>
            <TikTokButton variant="light" />
          </View>
        </Card>
      )}

      {matches?.map((m) => {
        const p = m.partner;
        const badge = badgeFor(m, t);
        if (!p) {
          return (
            <View key={m.id} style={styles.card}>
              <Text style={styles.muted}>{t("matches.unavailable")}</Text>
            </View>
          );
        }
        return (
          <Pressable
            key={m.id}
            style={styles.card}
            onPress={() =>
              router.push({
                pathname: "/matches/[id]",
                params: { id: String(m.id) },
              })
            }
          >
            <View style={styles.row}>
              <Text style={styles.name}>
                {p.first_name}, {p.age} {t("common.years")}
              </Text>
              <View
                style={[
                  styles.badge,
                  badge.kind === "todo" && styles.badgeTodo,
                  badge.kind === "sent" && styles.badgeSent,
                  badge.kind === "done" && styles.badgeDone,
                ]}
              >
                <Text
                  style={[
                    styles.badgeText,
                    badge.kind === "todo" && styles.badgeTextTodo,
                  ]}
                >
                  {badge.text}
                </Text>
              </View>
            </View>

            <Text style={styles.line}>
              {p.city} · {p.country_of_residence}
            </Text>
            <Text style={styles.line}>{p.profession}</Text>
            <Text style={styles.line}>
              {t("matches.looking")} {t(`looking.${p.looking_for}`)}
            </Text>

            {m.status === "awaiting_consent" &&
              m.my_consent === "pending" &&
              m.expires_at && (
                <Text style={styles.deadline}>
                  {t("matches.replyBefore")} {formatDate(m.expires_at)}
                </Text>
              )}
            {m.status === "awaiting_consent" && m.my_consent === "accepted" && (
              <Text style={styles.deadline}>{t("matches.youAccepted")}</Text>
            )}
            {m.status === "both_accepted" && (
              <View style={styles.chatRow}>
                <Pressable
                  style={styles.chatBtn}
                  onPress={(e) => {
                    e.stopPropagation();
                    router.push({
                      pathname: "/matches/chat",
                      params: { id: String(m.id) },
                    } as never);
                  }}
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={15} color={light.onGold} />
                  <Text style={styles.chatBtnText}>
                    {t("matches.openChat")}
                    {typeof m.messages_count === "number" && m.messages_count > 0
                      ? ` (${m.messages_count})`
                      : ""}
                  </Text>
                </Pressable>
              </View>
            )}
          </Pressable>
        );
      })}
    </Screen>
  );
}

const styles = StyleSheet.create({
  topRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  back: { color: light.pageGold, fontSize: 15 },
  banner: {
    backgroundColor: light.card,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: light.gold,
    padding: 18,
    marginTop: 14,
  },
  pillRow: { flexDirection: "row", marginBottom: 8 },
  statusPill: {
    backgroundColor: light.goldSoft,
    borderWidth: 1,
    borderColor: light.gold,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 12,
  },
  bannerTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: light.text,
  },
  bannerText: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    lineHeight: 20,
    marginTop: 6,
  },
  exploreTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: light.text,
    marginBottom: 8,
  },
  stepBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: light.border,
  },
  stepHeading: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 14,
  },
  stepCopy: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 4,
  },
  tiktokWrap: { marginTop: 16 },
  shortcutRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: light.border,
  },
  shortcutLast: { paddingBottom: 4 },
  shortcutIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: light.goldSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  shortcutText: { flex: 1 },
  shortcutLabel: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 14,
  },
  shortcutSub: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 12,
    marginTop: 2,
  },
  shortcutChevron: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 18,
  },
  muted: {
    color: light.textMuted,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 21,
  },
  emptyTitle: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: light.text,
    textAlign: "center",
    marginBottom: 8,
  },
  card: {
    backgroundColor: light.card,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: light.border,
    padding: 18,
    marginTop: 14,
  },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  name: {
    fontFamily: fonts.serif,
    fontSize: 20,
    color: light.text,
    flexShrink: 1,
  },
  line: { color: light.text, fontSize: 14, marginTop: 6 },
  deadline: {
    color: light.goldDark,
    fontSize: 12,
    marginTop: 12,
    fontWeight: "600",
  },
  badge: {
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: light.border,
  },
  badgeTodo: { backgroundColor: light.gold, borderColor: light.gold },
  badgeSent: { backgroundColor: light.white, borderColor: light.gold },
  badgeDone: { backgroundColor: light.goldSoft, borderColor: light.goldSoft },
  badgeText: { color: light.goldDark, fontSize: 11, fontWeight: "700" },
  badgeTextTodo: { color: light.onGold },
  chatRow: { marginTop: 12, flexDirection: "row" },
  chatBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: light.gold,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chatBtnText: {
    fontFamily: fonts.sansSemiBold,
    color: light.onGold,
    fontSize: 13,
  },
});
