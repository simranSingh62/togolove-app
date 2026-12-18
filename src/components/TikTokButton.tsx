import { Ionicons } from "@expo/vector-icons";
import { useEffect, useState } from "react";
import { Linking, Pressable, StyleSheet, Text } from "react-native";
import { apiRequest } from "../api/client";
import { colors, fonts, light } from "../config/theme";
import { useT } from "../i18n";

type ConfigResponse = { data: { tiktok_page_url: string } };

const DEFAULT_TIKTOK_URL =
  "https://www.tiktok.com/@togolove6?_r=1&_t=ZT-9CIVn7CzHKw";

// The TikTok page URL comes from GET /config (contract: tiktok_page_url)
let cachedUrl: string | null = null;

async function loadTikTokUrl() {
  if (cachedUrl) return cachedUrl;
  const res = await apiRequest<ConfigResponse>("GET", "/config");
  cachedUrl = res.data.tiktok_page_url || DEFAULT_TIKTOK_URL;
  return cachedUrl;
}

export default function TikTokButton(props: {
  variant?: "dark" | "light";
  title?: string;
}) {
  const t = useT();
  const [url, setUrl] = useState<string>(cachedUrl ?? DEFAULT_TIKTOK_URL);

  useEffect(() => {
    loadTikTokUrl()
      .then((u) => {
        if (u) setUrl(u);
      })
      .catch(() => {});
  }, []);

  if (!url) return null;

  const dark = props.variant === "dark";
  const title = props.title ?? t("tiktok.follow");
  const color = dark ? colors.gold : light.text;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={title}
      style={[styles.btn, dark ? styles.btnDark : styles.btnLight]}
      onPress={() => Linking.openURL(url)}
    >
      <Ionicons name="logo-tiktok" size={18} color={color} />
      <Text style={[styles.text, { color }]}>{title}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  btnDark: {
    borderWidth: 1.5,
    borderColor: colors.gold,
  },
  btnLight: {
    backgroundColor: light.goldSoft,
    alignSelf: "flex-start",
  },
  text: { fontFamily: fonts.sansSemiBold, fontSize: 14 },
});
