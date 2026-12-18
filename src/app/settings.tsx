import Constants from "expo-constants";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, Linking, Platform, Pressable, StyleSheet, Text, View } from "react-native";

import { apiRequest } from "../api/client";
import { clearToken } from "../auth/session";
import { unregisterPush } from "../push/notifications";

import { Card, PageTitle, Screen } from "../components/ui";
import { ENV } from "../config/env";
import { fonts, light } from "../config/theme";
import type { TranslationKey } from "../i18n";
import { useLocale, useT } from "../i18n";

const SITE = ENV.SITE_URL;

const LEGAL: { key: TranslationKey; url: string }[] = [
  { key: "settings.terms", url: `${SITE}/conditions` },
  { key: "settings.privacy", url: `${SITE}/confidentialite` },
  { key: "settings.refund", url: `${SITE}/remboursement` },
];

type ConfigResponse = {
  data: {
    support_email: string;
  };
};

function RowItem(props: {
  label: string;
  sub?: string;
  onPress: () => void;
  danger?: boolean;
  last?: boolean;
  right?: string;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={[styles.row, props.last && styles.rowLast]}
    >
      <View style={styles.rowLeft}>
        <Text style={[styles.rowText, props.danger && styles.rowDanger]}>
          {props.label}
        </Text>

        {props.sub ? <Text style={styles.rowSub}>{props.sub}</Text> : null}
      </View>

      <Text style={styles.chevron}>{props.right ?? "›"}</Text>
    </Pressable>
  );
}

export default function Settings() {
  const router = useRouter();
  const t = useT();
  const locale = useLocale();

  const [busy, setBusy] = useState(false);
  const [supportEmail, setSupportEmail] = useState<string | null>(null);

  const version = Constants.expoConfig?.version ?? "1.0.0";

  // Support email comes from GET /config
  useEffect(() => {
    apiRequest<ConfigResponse>("GET", "/config")
      .then((res) => setSupportEmail(res.data.support_email))
      .catch(() => {});
  }, []);

  // Logout function
  async function logout() {
    if (busy) return;

    setBusy(true);

    try {
      // STEP 1: Unregister push notification device FIRST
      try {
        await unregisterPush();
      } catch (error) {
        console.warn("Push unregister failed:", error);
      }

      // STEP 2: Logout from server
      try {
        await apiRequest("POST", "/auth/logout");
      } catch {
        // Continue logout if server is unavailable
      }

      // STEP 3: Clear local authentication token
      await clearToken();

      // STEP 4: Redirect to home
      router.replace("/");
    } catch (error) {
      console.error("Logout error:", error);
    } finally {
      setBusy(false);
    }
  }

  function confirmLogout() {
    if (busy) return;
    if (Platform.OS === "web") {
      if (window.confirm(t("settings.logoutConfirmText"))) {
        void logout();
      }
      return;
    }
    Alert.alert(
      t("settings.logoutConfirmTitle"),
      t("settings.logoutConfirmText"),
      [
        { text: t("common.cancel"), style: "cancel" },
        {
          text: t("settings.logout"),
          style: "destructive",
          onPress: () => {
            void logout();
          },
        },
      ],
    );
  }

  return (
    <Screen tab="settings">
      <PageTitle>{t("settings.title")}</PageTitle>

      <Card>
        <Text style={styles.section}>{t("settings.preferences")}</Text>

        <RowItem
          label={t("settings.editProfile")}
          sub={t("settings.editProfileSub")}
          onPress={() => router.push("/edit-profile")}
        />

        <RowItem
          label={t("settings.language")}
          right={`${locale === "fr" ? "Français" : "English"}  ›`}
          last
          onPress={() => router.push("/language")}
        />
      </Card>

      <Card>
        <Text style={styles.section}>{t("settings.legal")}</Text>

        {LEGAL.map((l, i) => (
          <RowItem
            key={l.url}
            label={t(l.key)}
            last={i === LEGAL.length - 1}
            onPress={() => Linking.openURL(l.url)}
          />
        ))}
      </Card>

      <Card>
        <Text style={styles.section}>{t("settings.assistance")}</Text>

        <RowItem
          label={t("settings.supportChat")}
          sub={t("settings.supportChatSub")}
          onPress={() => router.push("/support-chat")}
        />

        <RowItem
          label={t("settings.report")}
          last={!supportEmail}
          onPress={() => router.push("/report")}
        />

        {supportEmail ? (
          <RowItem
            label={t("settings.support")}
            sub={supportEmail}
            last
            onPress={() => Linking.openURL(`mailto:${supportEmail}`)}
          />
        ) : null}
      </Card>

      <Card>
        <Text style={styles.section}>{t("settings.account")}</Text>

        <RowItem
          label={busy ? t("settings.loggingOut") : t("settings.logout")}
          right=""
          onPress={confirmLogout}
        />

        <RowItem
          label={t("settings.delete")}
          danger
          last
          onPress={() => router.push("/delete-account")}
        />
      </Card>

      <View style={styles.footer}>
        <Text style={styles.version}>
          {t("settings.version")} {version}
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: {
    fontFamily: fonts.serif,
    fontSize: 18,
    color: light.text,
    marginBottom: 4,
  },

  row: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderBottomWidth: 1,
    borderBottomColor: light.border,
    paddingVertical: 6,
    gap: 10,
  },

  rowLast: {
    borderBottomWidth: 0,
  },

  rowLeft: {
    flexShrink: 1,
  },

  rowText: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: light.text,
  },

  rowSub: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: light.textMuted,
    marginTop: 2,
  },

  rowDanger: {
    fontFamily: fonts.sansSemiBold,
    color: "#B3261E",
  },

  chevron: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: light.textMuted,
  },

  footer: {
    alignItems: "center",
    marginTop: 24,
  },

  version: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: light.pageMuted,
  },
});
