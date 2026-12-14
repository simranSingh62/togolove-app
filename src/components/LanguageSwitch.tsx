import { Pressable, StyleSheet, Text, View } from "react-native";
import { apiRequest } from "../api/client";
import { getToken } from "../auth/session";
import { fonts, light } from "../config/theme";
import type { Locale } from "../i18n";
import { setLocale, useLocale } from "../i18n";

const LANGS: Locale[] = ["fr", "en"];

// Small FR | EN switch, shown at the top-right of every screen.
// When the user is logged in, the choice is also saved on the server
// (contract §9: PUT /me/locale).
export default function LanguageSwitch() {
  const locale = useLocale();

  async function choose(l: Locale) {
    if (l === locale) return;
    setLocale(l);
    if (await getToken()) {
      try {
        await apiRequest("PUT", "/me/locale", { locale: l });
      } catch {
        // the language is already changed on this phone
      }
    }
  }

  return (
    <View style={styles.row}>
      {LANGS.map((l) => {
        const on = locale === l;
        return (
          <Pressable
            key={l}
            accessibilityRole="button"
            accessibilityLabel={l === "fr" ? "Français" : "English"}
            accessibilityState={{ selected: on }}
            hitSlop={8}
            onPress={() => choose(l)}
            style={[styles.btn, on && styles.btnOn]}
          >
            <Text style={[styles.text, on && styles.textOn]}>
              {l.toUpperCase()}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 8,
    zIndex: 10,
    paddingTop: 4,
  },
  btn: {
    borderWidth: 1,
    borderColor: light.pageGold,
    borderRadius: 14,
    paddingVertical: 6,
    paddingHorizontal: 14,
  },
  btnOn: { backgroundColor: light.pageGold },
  text: { fontFamily: fonts.sansSemiBold, color: light.pageGold, fontSize: 12 },
  textOn: { color: light.pageBg },
});
