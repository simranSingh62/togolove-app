import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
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
};

/** Shared TikTok username input with live KeyAPI verification button and verified badge preview. */
export default function TikTokField({
  label,
  hint,
  value,
  error,
  verificationEnabled = true,
  onChangeText,
  onError,
}: Props) {
  const t = useT();
  const locale = useLocale();
  const [checking, setChecking] = useState(false);
  const [verifiedState, setVerifiedState] = useState<{
    handle: string;
    profile: TikTokVerifyResponse["data"]["profile"];
    infoMsg: string | null;
  }>({ handle: "", profile: null, infoMsg: null });

  const normalizedValue = value.trim().replace(/^@/, "").toLowerCase();
  const isCurrent = verifiedState.handle === normalizedValue && normalizedValue !== "";
  const verifiedProfile = isCurrent ? verifiedState.profile : null;
  const infoMsg = isCurrent ? verifiedState.infoMsg : null;

  async function onVerify() {
    const clean = value.trim().replace(/^@/, "");
    if (!/^[A-Za-z0-9_.]{2,50}$/.test(clean)) {
      onError(t("app.err.tiktok"));
      return;
    }

    setChecking(true);
    setVerifiedState({ handle: normalizedValue, profile: null, infoMsg: null });
    onError(undefined);
    try {
      const res = await apiRequest<TikTokVerifyResponse>(
        "POST",
        "/tiktok/verify",
        { tiktok_username: clean },
      );
      const d = res.data;
      if (d.blocks_submit) {
        onError(d.message || t("app.err.tiktok"));
        return;
      }
      if (d.verified && d.profile) {
        setVerifiedState({
          handle: normalizedValue,
          profile: d.profile,
          infoMsg: null,
        });
        return;
      }
      if (d.status === "unavailable" && d.message) {
        setVerifiedState({
          handle: normalizedValue,
          profile: null,
          infoMsg: d.message,
        });
      }
    } catch (err) {
      const api = asApiError(err);
      onError(api.message || t("app.err.tiktok"));
    } finally {
      setChecking(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <View style={styles.inputRow}>
        <View style={styles.inputCol}>
          <Field
            label={label}
            value={value}
            onChangeText={onChangeText}
            autoCapitalize="none"
            placeholder="@kofi_m"
            error={error}
            hint={!verifiedProfile && !infoMsg ? hint : undefined}
          />
        </View>
        {verificationEnabled && (
          <Pressable
            onPress={onVerify}
            disabled={checking || !value.trim()}
            accessibilityRole="button"
            style={[
              styles.verifyBtn,
              (checking || !value.trim()) && styles.verifyBtnDisabled,
            ]}
          >
            {checking ? (
              <ActivityIndicator size="small" color={light.text} />
            ) : (
              <Text style={styles.verifyText}>{t("app.tiktok.verify")}</Text>
            )}
          </Pressable>
        )}
      </View>

      {!error && infoMsg ? <Text style={styles.infoText}>{infoMsg}</Text> : null}

      {!error && verifiedProfile ? (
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
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  inputCol: { flex: 1 },
  verifyBtn: {
    marginTop: 24,
    height: 46,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: light.gold,
    backgroundColor: "#FAF6EF",
    alignItems: "center",
    justifyContent: "center",
  },
  verifyBtnDisabled: { opacity: 0.45 },
  verifyText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 13,
    color: light.text,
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
