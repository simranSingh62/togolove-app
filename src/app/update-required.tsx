import { useEffect, useState } from "react";
import {
    Image,
    Linking,
    Platform,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
} from "react-native";
import { apiRequest } from "../api/client";
import { useT } from "../i18n";

const BG = "#4A0E21";
const GOLD = "#D4AF6A";
const CREAM = "#F5EDE0";

type ConfigResponse = {
  data: { app: { android_store_url: string; ios_store_url: string } };
};

// Contract §12B: blocking "Update required" screen with the store link.
// There is no way out of this screen except updating the app.
export default function UpdateRequired() {
  const t = useT();
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    apiRequest<ConfigResponse>("GET", "/config")
      .then((res) =>
        setUrl(
          Platform.OS === "ios"
            ? res.data.app.ios_store_url
            : res.data.app.android_store_url,
        ),
      )
      .catch(() => {});
  }, []);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Image
        source={require("../../assets/logo.png")}
        style={styles.logo}
        resizeMode="contain"
        accessibilityLabel="TOGOLOVE VIP Matchmaking"
      />

      <Text style={styles.title}>{t("update.title")}</Text>
      <Text style={styles.text}>{t("update.text")}</Text>

      {url ? (
        <Pressable style={styles.btn} onPress={() => Linking.openURL(url)}>
          <Text style={styles.btnText}>{t("update.button")}</Text>
        </Pressable>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: BG },
  content: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  logo: { width: 240, height: 240 },
  title: {
    fontSize: 26,
    color: GOLD,
    textAlign: "center",
    marginTop: 12,
    fontWeight: "600",
  },
  text: {
    color: CREAM,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
    marginTop: 14,
    maxWidth: 420,
  },
  btn: {
    backgroundColor: GOLD,
    paddingVertical: 16,
    paddingHorizontal: 36,
    borderRadius: 14,
    marginTop: 28,
  },
  btnText: { color: BG, fontSize: 16, fontWeight: "700" },
});
