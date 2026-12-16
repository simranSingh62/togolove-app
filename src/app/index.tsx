import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { asApiError } from "../api/client";
import { bootstrap } from "../auth/bootstrap";
import LanguageSwitch from "../components/LanguageSwitch";
import TikTokButton from "../components/TikTokButton";
import { colors, fonts } from "../config/theme";
import { useT } from "../i18n";

// The check runs only once per app launch.
// Coming back to this screen later (← Home) never redirects again.
let gateDone = false;

type Phase = "checking" | "offline" | "ready";

export default function Welcome() {
  const router = useRouter();
  const t = useT();
  const { width, height } = useWindowDimensions();
  const [phase, setPhase] = useState<Phase>(gateDone ? "ready" : "checking");

  // Logo size follows the screen: never more than 240 px, 60% of the width
  // or 28% of the height, so the buttons always stay visible on a phone.
  const logoSize = Math.round(Math.min(240, width * 0.6, height * 0.28));

  async function run() {
    setPhase("checking");
    try {
      const result = await bootstrap();
      gateDone = true;
      if (result.kind === "update") router.replace("/update-required");
      else if (result.kind === "route") router.replace(result.href);
      else setPhase("ready");
    } catch (err) {
      // 401: the API client already cleared the token and opened Login
      if (asApiError(err).status === 401) {
        gateDone = true;
        return;
      }
      setPhase("offline");
    }
  }

  useEffect(() => {
    if (gateDone) return;
    let active = true;
    bootstrap()
      .then((result) => {
        if (!active) return;
        gateDone = true;
        if (result.kind === "update") router.replace("/update-required");
        else if (result.kind === "route") router.replace(result.href);
        else setPhase("ready");
      })
      .catch((err) => {
        if (!active) return;
        if (asApiError(err).status === 401) {
          gateDone = true;
          return;
        }
        setPhase("offline");
      });
    return () => {
      active = false;
    };
  }, [router]);

  // Splash while checking, or retry screen if we cannot reach the server
  if (phase !== "ready") {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" />
        <View style={styles.center}>
          <Image
            source={require("../../assets/logo.png")}
            style={{ width: logoSize, height: logoSize }}
            resizeMode="contain"
            accessibilityLabel="TOGOLOVE VIP Matchmaking"
          />

          {phase === "checking" && (
            <ActivityIndicator color={colors.gold} style={styles.spinner} />
          )}

          {phase === "offline" && (
            <View style={styles.offline}>
              <Text style={styles.offlineText}>{t("welcome.offline")}</Text>
              <Pressable style={styles.btnGold} onPress={run}>
                <Text style={styles.btnGoldText}>{t("welcome.retry")}</Text>
              </Pressable>
            </View>
          )}
        </View>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom", "left", "right"]}>
      <StatusBar barStyle="light-content" />

      <LanguageSwitch />

      <View style={styles.top}>
        <Image
          source={require("../../assets/logo.png")}
          style={{ width: logoSize, height: logoSize }}
          resizeMode="contain"
          accessibilityLabel="TOGOLOVE VIP Matchmaking"
        />
      </View>

      <View style={styles.bottom}>
        <Pressable
          style={styles.btnGold}
          onPress={() => router.push("/register")}
        >
          <Text style={styles.btnGoldText}>{t("welcome.create")}</Text>
        </Pressable>

        <Pressable
          style={styles.btnOutline}
          onPress={() => router.push("/login")}
        >
          <Text style={styles.btnOutlineText}>{t("welcome.login")}</Text>
        </Pressable>

        <TikTokButton variant="dark" />

        <Pressable
          style={styles.supportLink}
          onPress={() => router.push("/support-chat")}
        >
          <Text style={styles.supportLinkText}>{t("supportChat.openBtn")}</Text>
        </Pressable>

        <Text style={styles.note}>{t("welcome.note")}</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: 28,
    paddingVertical: 18,
  },
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  spinner: { marginTop: 24 },
  offline: { alignItems: "center", marginTop: 20, gap: 18, maxWidth: 420 },
  offlineText: {
    fontFamily: fonts.sans,
    color: colors.cream,
    fontSize: 15,
    lineHeight: 23,
    textAlign: "center",
  },
  top: { flex: 1, alignItems: "center", justifyContent: "center" },
  bottom: { gap: 14, width: "100%", maxWidth: 480, alignSelf: "center" },
  btnGold: {
    backgroundColor: colors.gold,
    paddingVertical: 16,
    paddingHorizontal: 36,
    borderRadius: 14,
    alignItems: "center",
  },
  btnGoldText: {
    fontFamily: fonts.sansBold,
    color: colors.background,
    fontSize: 16,
  },
  btnOutline: {
    borderWidth: 1.5,
    borderColor: colors.gold,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: "center",
  },
  btnOutlineText: {
    fontFamily: fonts.sansSemiBold,
    color: colors.gold,
    fontSize: 16,
  },
  supportLink: {
    alignItems: "center",
    paddingVertical: 6,
  },
  supportLinkText: {
    fontFamily: fonts.sansSemiBold,
    color: colors.gold,
    fontSize: 14,
    textDecorationLine: "underline",
  },
  note: {
    fontFamily: fonts.sans,
    color: colors.textMuted,
    fontSize: 12,
    textAlign: "center",
    marginTop: 6,
  },
});
