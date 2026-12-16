import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { apiRequest, asApiError } from "../api/client";
import { Field } from "./ui";
import { fonts, light } from "../config/theme";
import { useLocale, useT } from "../i18n";

export type TikTokVerifyResponse = {
  data: {
    status: "verified" | "not_found" | "invalid_format" | "unavailable" | "disabled";
    verified: boolean;
    blocks_submit: boolean;
    username: string;
    message: string;
    profile: {
      uid: string;
      unique_id: string;
      nickname: string;
      avatar_url?: string | null;
      follower_count: number;
      following_count: number;
      video_count: number;
      likes_count: number;
      is_verified: boolean;
      is_private: boolean;
    } | null;
  };
};

type Props = {
  label: string;
  hint?: string;
  value: string;
  error?: string;
  verificationEnabled?: boolean;
  onChangeText: (value: string) => void;
  onError: (msg?: string) => void;
  onVerifiedHandle?: (verifiedHandle: string) => void;
};

/** Shared TikTok username input that auto-verifies handles via KeyAPI without a manual button. */
export default function TikTokField({
  label,
  hint,
  value,
  error,
  verificationEnabled = true,
  onChangeText,
  onError,
  onVerifiedHandle,
}: Props) {
  const t = useT();
  const locale = useLocale();
  const [checkingHandle, setCheckingHandle] = useState<string>("");
  const [verifiedState, setVerifiedState] = useState<{
    handle: string;
    profile: TikTokVerifyResponse["data"]["profile"];
    infoMsg: string | null;
  }>({ handle: "", profile: null, infoMsg: null });

  const cacheRef = useRef<Map<string, TikTokVerifyResponse["data"]>>(new Map());
  const seqRef = useRef(0);
  const onErrorRef = useRef(onError);
  const onVerifiedRef = useRef(onVerifiedHandle);

  useEffect(() => {
    onErrorRef.current = onError;
    onVerifiedRef.current = onVerifiedHandle;
  }, [onError, onVerifiedHandle]);

  const normalized = value.trim().replace(/^@/, "").toLowerCase();
  const formatValid = normalized !== "" && /^[a-z0-9_.]{2,50}$/.test(normalized);
  const checking = Boolean(verificationEnabled && formatValid && checkingHandle === normalized);
  const isCurrent = verifiedState.handle === normalized && normalized !== "";
  const verifiedProfile = isCurrent ? verifiedState.profile : null;
  const infoMsg = isCurrent ? verifiedState.infoMsg : null;

  useEffect(() => {
    const seq = ++seqRef.current;

    if (!verificationEnabled || !formatValid) {
      return;
    }

    const cached = cacheRef.current.get(normalized);
    const delay = cached ? 0 : 700;

    const timer = setTimeout(async () => {
      if (seqRef.current !== seq) return;

      if (cached) {
        setVerifiedState({
          handle: normalized,
          profile: cached.verified ? cached.profile : null,
          infoMsg: cached.status === "unavailable" ? cached.message || null : null,
        });
        if (cached.verified) {
          onErrorRef.current(undefined);
          onVerifiedRef.current?.(normalized);
        } else {
          onErrorRef.current(cached.blocks_submit ? cached.message || t("app.err.tiktok") : undefined);
          onVerifiedRef.current?.("");
        }
        return;
      }

      setCheckingHandle(normalized);
      try {
        const res = await apiRequest<TikTokVerifyResponse>(
          "POST",
          "/tiktok/verify",
          { tiktok_username: normalized },
        );
        if (seqRef.current !== seq) return;

        const d = res.data;
        if (d.status === "verified" || d.status === "not_found") {
          cacheRef.current.set(normalized, d);
        }

        setVerifiedState({
          handle: normalized,
          profile: d.verified ? d.profile : null,
          infoMsg: d.status === "unavailable" ? d.message || null : null,
        });

        if (d.verified) {
          onErrorRef.current(undefined);
          onVerifiedRef.current?.(normalized);
        } else {
          onErrorRef.current(d.blocks_submit ? d.message || t("app.err.tiktok") : undefined);
          onVerifiedRef.current?.("");
        }
      } catch (err) {
        if (seqRef.current !== seq) return;
        const api = asApiError(err);
        onErrorRef.current(api.message || t("app.err.tiktok"));
        onVerifiedRef.current?.("");
      } finally {
        if (seqRef.current === seq) {
          setCheckingHandle("");
        }
      }
    }, delay);

    return () => {
      clearTimeout(timer);
    };
  }, [normalized, formatValid, verificationEnabled, t]);

  return (
    <View style={styles.wrap}>
      <Field
        label={label}
        value={value}
        onChangeText={onChangeText}
        autoCapitalize="none"
        placeholder="@kofi_m"
        error={checking ? undefined : error}
        hint={!checking && !verifiedProfile && !infoMsg ? hint : undefined}
      />

      {checking ? (
        <View style={styles.checkingRow}>
          <ActivityIndicator size="small" color={light.gold} />
          <Text style={styles.checkingText}>{t("app.tiktok.checking")}</Text>
        </View>
      ) : null}

      {!checking && !error && infoMsg ? <Text style={styles.infoText}>{infoMsg}</Text> : null}

      {!checking && !error && verifiedProfile ? (
        <View style={styles.badge}>
          {verifiedProfile.avatar_url ? (
            <Image
              source={{ uri: verifiedProfile.avatar_url }}
              style={styles.avatar}
            />
          ) : (
            <View style={styles.avatarFallback}>
              <Text style={styles.avatarTick}>✓</Text>
            </View>
          )}
          <View style={styles.badgeBody}>
            <Text style={styles.badgeTitle} numberOfLines={1}>
              @{verifiedProfile.unique_id}
              {verifiedProfile.nickname ? ` · ${verifiedProfile.nickname}` : ""}
            </Text>
            <Text style={styles.badgeSub}>
              {t("app.tiktok.verified")} ·{" "}
              {verifiedProfile.follower_count.toLocaleString(
                locale === "fr" ? "fr-FR" : "en-US",
              )}{" "}
              {t("app.tiktok.followers")}
            </Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 4 },
  checkingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  checkingText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: light.textMuted,
  },
  infoText: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: "#92400E",
    marginTop: 4,
  },
  badge: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: "#ECFDF5",
    borderWidth: 1,
    borderColor: "#A7F3D0",
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#D1FAE5",
  },
  avatarFallback: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#059669",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarTick: { color: "#FFF", fontFamily: fonts.sansBold, fontSize: 15 },
  badgeBody: { flex: 1 },
  badgeTitle: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: "#064E3B",
  },
  badgeSub: {
    fontFamily: fonts.sans,
    fontSize: 11.5,
    color: "#047857",
    marginTop: 1,
  },
});
