import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import { Image, Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../api/client";
import {
  ButtonRow,
  Card,
  PageTitle,
  PrimaryButton,
  Screen,
  SecondaryButton,
} from "../components/ui";
import { ENV } from "../config/env";
import {
  EDUCATION_KEYS,
  LANGUAGE_KEYS,
  languagesLabel,
  optionLabelWithFallback,
  opts,
  RELIGION_KEYS,
} from "../config/profileOptions";
import { fonts, light } from "../config/theme";
import type { TranslationKey } from "../i18n";
import { useT } from "../i18n";

type StatusData = {
  status: string;
  submitted_at: string | null;
  reviewed_at: string | null;
  rejection_reason: string | null;
  can_pay: boolean;
};
type StatusResponse = { data: StatusData };
type ConfigResponse = {
  data: { fee_amount: number; fee_currency: string; support_email: string };
};
type ProfileData = {
  full_name?: string;
  date_of_birth?: string;
  gender?: string;
  country_of_residence?: string;
  city?: string;
  address?: string | null;
  phone?: string;
  profession?: string;
  looking_for?: string;
  preferred_age_min?: number;
  preferred_age_max?: number;
  has_children?: boolean | null;
  education_level?: string | null;
  religion?: string | null;
  languages?: string[];
  bio?: string | null;
  tiktok_username?: string;
};
type ApplicationDetailResponse = {
  data: {
    status: string;
    profile: ProfileData | null;
    photos?: { slot: number; url: string }[];
  };
};

type StepState = "done" | "current" | "todo" | "failed";
type Step = { label: string; state: StepState };
type T = (key: TranslationKey) => string;

const DEMO_OPTIONS: { value: string; key: TranslationKey }[] = [
  { value: "pending", key: "status.chip.pending" },
  { value: "approved", key: "status.chip.approved" },
  { value: "payment_pending", key: "status.chip.payment_pending" },
  { value: "active", key: "status.chip.active" },
  { value: "rejected", key: "status.chip.rejected" },
  { value: "suspended", key: "status.chip.suspended" },
];

function timelineFor(status: string, t: T): Step[] {
  const base: Step[] = [
    { label: t("tl.profile"), state: "done" },
    { label: t("tl.photos"), state: "done" },
    { label: t("tl.sent"), state: "done" },
  ];
  switch (status) {
    case "pending":
      return [
        ...base,
        { label: t("tl.review"), state: "current" },
        { label: t("tl.decision"), state: "todo" },
      ];
    case "approved":
      return [
        ...base,
        { label: t("tl.approved"), state: "done" },
        { label: t("tl.payment"), state: "current" },
        { label: t("tl.member"), state: "todo" },
      ];
    case "payment_pending":
      return [
        ...base,
        { label: t("tl.approved"), state: "done" },
        { label: t("tl.paymentPending"), state: "current" },
        { label: t("tl.member"), state: "todo" },
      ];
    case "active":
      return [
        ...base,
        { label: t("tl.approved"), state: "done" },
        { label: t("tl.paid"), state: "done" },
        { label: t("tl.member"), state: "done" },
      ];
    case "rejected":
      return [...base, { label: t("tl.rejected"), state: "failed" }];
    default:
      return [];
  }
}

function money(n: number) {
  return `${String(n).replace(/\B(?=(\d{3})+(?!\d))/g, " ")} FCFA`;
}

function infoFor(
  status: string,
  fee: number | null,
  supportEmail: string,
  t: T,
) {
  switch (status) {
    case "pending":
      return {
        title: t("status.pending.title"),
        text: t("status.pending.text"),
      };
    case "approved":
      return {
        title: t("status.approved.title"),
        text:
          Platform.OS === "ios"
            ? t("status.approved.iosText")
            : `${t("status.approved.text")}${
                fee ? ` ${t("status.approved.of")} ${money(fee)}` : ""
              }.`,
      };
    case "payment_pending":
      return {
        title: t("status.paymentPending.title"),
        text: t("payment.waitingText"),
      };
    case "active":
      return {
        title: t("status.active.title"),
        text: t("payment.paidText").replace(/^[^!]*!\s*/, ""),
      };
    case "rejected":
      return {
        title: t("status.rejected.title"),
        text: t("status.rejected.text"),
      };
    case "suspended":
      return {
        title: t("status.suspended.title"),
        text: `${t("status.suspended.text")}${
          supportEmail
            ? ` ${t("status.suspended.contact")} ${supportEmail}.`
            : ""
        }`,
      };
    default:
      return {
        title: t("status.default.title"),
        text: `${t("status.default.text")} ${status}`,
      };
  }
}

function demoData(status: string): StatusData {
  return {
    status,
    submitted_at: "2026-11-30T10:15:00Z",
    reviewed_at: status === "pending" ? null : "2026-12-01T09:00:00Z",
    rejection_reason:
      status === "rejected"
        ? "Les photos fournies ne permettent pas de vérifier votre identité."
        : null,
    can_pay: status === "approved",
  };
}

export default function Status() {
  const router = useRouter();
  const t = useT();
  const [live, setLive] = useState<StatusData | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [photos, setPhotos] = useState<{ slot: number; url: string }[]>([]);
  const [demo, setDemo] = useState<string | null>(null);
  const [fee, setFee] = useState<number | null>(null);
  const [supportEmail, setSupportEmail] = useState("");
  const [hasMatches, setHasMatches] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [checking, setChecking] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const [res, appRes, matchesRes] = await Promise.all([
        apiRequest<StatusResponse>("GET", "/application/status"),
        apiRequest<ApplicationDetailResponse>("GET", "/application").catch(
          () => null,
        ),
        apiRequest<{ data: unknown[] }>("GET", "/me/matches").catch(
          () => null,
        ),
      ]);
      setLive(res.data);
      if (appRes?.data) {
        setProfile(appRes.data.profile);
        setPhotos(appRes.data.photos ?? []);
      }
      if (matchesRes && Array.isArray(matchesRes.data)) {
        setHasMatches(matchesRes.data.length > 0);
      }
      setLoadError(false);
    } catch {
      setLoadError(true);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadStatus();
    }, [loadStatus]),
  );

  useEffect(() => {
    apiRequest<ConfigResponse>("GET", "/config")
      .then((res) => {
        setFee(res.data.fee_amount);
        setSupportEmail(res.data.support_email);
      })
      .catch(() => {});
  }, []);

  // Contract §12B: draft goes to the wizard
  useEffect(() => {
    if (live?.status === "draft") router.replace("/application");
  }, [live, router]);

  async function onCheckPayment() {
    setChecking(true);
    await loadStatus();
    setChecking(false);
  }

  const data = demo ? demoData(demo) : live;
  const info = data ? infoFor(data.status, fee, supportEmail, t) : null;
  const steps = data ? timelineFor(data.status, t) : [];
  const chipKey = data
    ? (`status.chip.${data.status}` as TranslationKey)
    : "status.chip.pending";

  return (
    <Screen tab="profile">
      <PageTitle>{t("profile.pageTitle")}</PageTitle>

      {ENV.USE_MOCKS && (
        <View style={styles.demo}>
          <Text style={styles.demoLabel}>{t("status.demo")}</Text>
          <View style={styles.demoChips}>
            {DEMO_OPTIONS.map((o) => {
              const on = demo === o.value;
              return (
                <Pressable
                  key={o.value}
                  style={[styles.demoChip, on && styles.demoChipOn]}
                  onPress={() => setDemo(o.value)}
                >
                  <Text
                    style={[styles.demoChipText, on && styles.demoChipTextOn]}
                  >
                    {t(o.key)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      <Card>
        {!data && !loadError && (
          <Text style={styles.muted}>{t("common.loading")}</Text>
        )}

        {!data && loadError && (
          <Text style={styles.muted}>{t("status.loadError")}</Text>
        )}

        {data && info && (
          <>
            <View style={styles.badgeWrap}>
              <View style={styles.statusBadge}>
                <Text style={styles.statusBadgeText}>
                  {t("profile.statusLabel")}: {t(chipKey)}
                </Text>
              </View>
            </View>
            <Text style={styles.statusTitle}>{info.title}</Text>
            <Text style={styles.sub}>{info.text}</Text>

            {data.status === "rejected" && data.rejection_reason && (
              <View style={styles.reasonBox}>
                <Text style={styles.reasonLabel}>{t("status.reason")}</Text>
                <Text style={styles.reasonText}>{data.rejection_reason}</Text>
              </View>
            )}

            {steps.length > 0 && (
              <View style={styles.timeline}>
                {steps.map((step, i) => (
                  <View key={`${i}-${step.label}`}>
                    <View style={styles.row}>
                      <View
                        style={[
                          styles.circle,
                          step.state === "done" && styles.circleDone,
                          step.state === "current" && styles.circleCurrent,
                          step.state === "failed" && styles.circleFailed,
                        ]}
                      >
                        <Text
                          style={[
                            styles.circleText,
                            step.state === "done" && styles.circleTextDone,
                            step.state === "failed" && styles.circleTextFailed,
                          ]}
                        >
                          {step.state === "done"
                            ? "✓"
                            : step.state === "failed"
                              ? "✕"
                              : step.state === "current"
                                ? "…"
                                : ""}
                        </Text>
                      </View>
                      <Text
                        style={[
                          styles.label,
                          step.state === "todo" && styles.labelOff,
                        ]}
                      >
                        {step.label}
                      </Text>
                    </View>
                    {i < steps.length - 1 && (
                      <View
                        style={[
                          styles.line,
                          step.state === "done" && styles.lineDone,
                        ]}
                      />
                    )}
                  </View>
                ))}
              </View>
            )}

            {Platform.OS !== "ios" &&
              data.can_pay &&
              (data.status === "approved" || data.status === "payment_pending") && (
              <ButtonRow>
                <PrimaryButton
                  title={
                    fee ? `${t("payment.pay")} ${money(fee)}` : t("payment.pay")
                  }
                  onPress={() => router.push("/payment")}
                />
              </ButtonRow>
            )}

            {Platform.OS === "ios" && data.status === "approved" && (
              <ButtonRow>
                <SecondaryButton
                  title={checking ? t("status.checking") : t("profile.refresh")}
                  onPress={onCheckPayment}
                />
              </ButtonRow>
            )}

            {data.status === "pending" && (
              <ButtonRow>
                <SecondaryButton
                  title={checking ? t("status.checking") : t("profile.refresh")}
                  onPress={onCheckPayment}
                />
                <PrimaryButton
                  title={t("nav.explore")}
                  onPress={() => router.replace("/matches")}
                />
              </ButtonRow>
            )}

            {data.status === "payment_pending" && (
              <ButtonRow>
                <SecondaryButton
                  title={checking ? t("status.checking") : t("payment.check")}
                  onPress={onCheckPayment}
                />
              </ButtonRow>
            )}

            {(data.status === "active" || hasMatches) && (
              <ButtonRow>
                <PrimaryButton
                  title={t("matches.title")}
                  onPress={() => router.replace("/matches")}
                />
              </ButtonRow>
            )}

            <ButtonRow>
              <SecondaryButton
                title={t("supportChat.openBtn")}
                onPress={() => router.push("/support-chat")}
              />
            </ButtonRow>
          </>
        )}
      </Card>

      {profile && (
        <Card>
          <Text style={styles.profileHeading}>{t("profile.detailsTitle")}</Text>
          {profile.full_name ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.fullName")}</Text>
              <Text style={styles.infoVal}>{profile.full_name}</Text>
            </View>
          ) : null}
          {profile.city || profile.country_of_residence ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.review.residence")}</Text>
              <Text style={styles.infoVal}>
                {[profile.city, profile.country_of_residence]
                  .filter(Boolean)
                  .join(" · ")}
              </Text>
            </View>
          ) : null}
          {profile.address ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.address")}</Text>
              <Text style={styles.infoVal}>{profile.address}</Text>
            </View>
          ) : null}
          {profile.phone ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.phone")}</Text>
              <Text style={styles.infoVal}>{profile.phone}</Text>
            </View>
          ) : null}
          {profile.profession ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.profession")}</Text>
              <Text style={styles.infoVal}>{profile.profession}</Text>
            </View>
          ) : null}
          {profile.looking_for ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.looking")}</Text>
              <Text style={styles.infoVal}>
                {t(`looking.${profile.looking_for}` as TranslationKey)}
              </Text>
            </View>
          ) : null}
          {profile.preferred_age_min && profile.preferred_age_max ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.review.prefAge")}</Text>
              <Text style={styles.infoVal}>
                {profile.preferred_age_min} – {profile.preferred_age_max}{" "}
                {t("common.years")}
              </Text>
            </View>
          ) : null}
          {profile.education_level ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.education")}</Text>
              <Text style={styles.infoVal}>
                {optionLabelWithFallback(opts(EDUCATION_KEYS, t), profile.education_level)}
              </Text>
            </View>
          ) : null}
          {profile.religion ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.religion")}</Text>
              <Text style={styles.infoVal}>
                {optionLabelWithFallback(opts(RELIGION_KEYS, t), profile.religion)}
              </Text>
            </View>
          ) : null}
          {profile.languages && profile.languages.length > 0 ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.languages")}</Text>
              <Text style={styles.infoVal}>
                {languagesLabel(opts(LANGUAGE_KEYS, t), profile.languages)}
              </Text>
            </View>
          ) : null}
          {profile.bio ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>{t("app.f.bio")}</Text>
              <Text style={styles.infoVal}>{profile.bio}</Text>
            </View>
          ) : null}
          {profile.tiktok_username ? (
            <View style={styles.infoRow}>
              <Text style={styles.infoKey}>TikTok</Text>
              <Text style={styles.infoVal}>
                @{profile.tiktok_username.replace(/^@/, "")}
              </Text>
            </View>
          ) : null}

          {photos.length > 0 && (
            <>
              <Text style={styles.photosLabel}>{t("profile.photosTitle")}</Text>
              <View style={styles.thumbs}>
                {[...photos]
                  .sort((a, b) => a.slot - b.slot)
                  .map((p) => (
                    <Image
                      key={p.slot}
                      source={{ uri: p.url }}
                      style={styles.thumb}
                    />
                  ))}
              </View>
            </>
          )}

          <ButtonRow>
            <SecondaryButton
              title={t("settings.editProfile")}
              onPress={() => router.push("/edit-profile")}
            />
          </ButtonRow>
        </Card>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  back: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 15 },
  topBar: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  badgeWrap: { alignItems: "center", marginBottom: 10 },
  statusBadge: {
    backgroundColor: light.goldSoft,
    borderWidth: 1,
    borderColor: light.gold,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 5,
  },
  statusBadgeText: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 12,
  },
  profileHeading: {
    fontFamily: fonts.serif,
    fontSize: 19,
    color: light.text,
    marginBottom: 8,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 8,
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: light.border,
  },
  infoKey: { fontFamily: fonts.sans, color: light.textMuted, fontSize: 13 },
  infoVal: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
    flexShrink: 1,
    textAlign: "right",
  },
  photosLabel: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 13,
    marginTop: 14,
  },
  thumbs: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 8 },
  thumb: { width: "18%", aspectRatio: 3 / 4, borderRadius: 8 },

  demo: { marginTop: 4 },
  demoLabel: {
    fontFamily: fonts.sans,
    color: light.pageMuted,
    fontSize: 12,
    marginBottom: 8,
  },
  demoChips: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  demoChip: {
    borderWidth: 1,
    borderColor: light.pageGold,
    borderRadius: 16,
    paddingVertical: 6,
    paddingHorizontal: 12,
  },
  demoChipOn: { backgroundColor: light.pageGold },
  demoChipText: { fontFamily: fonts.sans, color: light.pageGold, fontSize: 12 },
  demoChipTextOn: { fontFamily: fonts.sansBold, color: light.onGold },

  muted: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    textAlign: "center",
  },
  statusTitle: {
    fontFamily: fonts.serif,
    fontSize: 22,
    color: light.text,
    textAlign: "center",
  },
  sub: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
  },

  reasonBox: {
    backgroundColor: light.errorBg,
    borderWidth: 1,
    borderColor: light.error,
    borderRadius: 12,
    padding: 14,
    marginTop: 18,
  },
  reasonLabel: {
    fontFamily: fonts.sansBold,
    color: light.error,
    fontSize: 12,
    marginBottom: 4,
  },
  reasonText: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 14,
    lineHeight: 20,
  },

  timeline: { marginTop: 26, paddingHorizontal: 8 },
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: light.border,
    backgroundColor: light.white,
    alignItems: "center",
    justifyContent: "center",
  },
  circleDone: { backgroundColor: light.gold, borderColor: light.gold },
  circleCurrent: { borderColor: light.gold },
  circleFailed: { backgroundColor: light.error, borderColor: light.error },
  circleText: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 15,
  },
  circleTextDone: { color: light.onGold },
  circleTextFailed: { color: light.white },
  label: { fontFamily: fonts.sans, color: light.text, fontSize: 15 },
  labelOff: { color: light.textMuted },
  line: {
    width: 2,
    height: 22,
    backgroundColor: light.border,
    marginLeft: 15,
  },
  lineDone: { backgroundColor: light.gold },
});
