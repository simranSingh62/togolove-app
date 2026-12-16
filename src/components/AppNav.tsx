import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fetchSupportChat } from "../api/supportChat";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

export type AppTab = "explore" | "profile" | "support" | "settings";

const TABS: {
  key: AppTab;
  href: "/matches" | "/status" | "/support-chat" | "/settings";
  labelKey: "nav.explore" | "nav.profile" | "nav.support" | "nav.settings";
  icon: "compass-outline" | "person-outline" | "chatbubble-ellipses-outline" | "settings-outline";
}[] = [
  { key: "explore", href: "/matches", labelKey: "nav.explore", icon: "compass-outline" },
  { key: "profile", href: "/status", labelKey: "nav.profile", icon: "person-outline" },
  { key: "support", href: "/support-chat", labelKey: "nav.support", icon: "chatbubble-ellipses-outline" },
  { key: "settings", href: "/settings", labelKey: "nav.settings", icon: "settings-outline" },
];

export default function AppNav({ active }: { active: AppTab }) {
  const router = useRouter();
  const t = useT();
  const [unreadSupport, setUnreadSupport] = useState(0);

  useFocusEffect(
    useCallback(() => {
      let alive = true;
      fetchSupportChat(true)
        .then((res) => {
          if (alive) setUnreadSupport(res.thread.unread_count ?? 0);
        })
        .catch(() => {});
      return () => {
        alive = false;
      };
    }, []),
  );

  return (
    <View style={s.bar}>
      {TABS.map((item) => {
        const isActive = item.key === active;
        const badge = item.key === "support" ? unreadSupport : 0;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (item.key === "support") {
                router.push(item.href);
              } else if (!isActive) {
                router.replace(item.href);
              }
            }}
            style={[s.tab, isActive && s.tabActive]}
          >
            <Ionicons
              name={item.icon}
              size={15}
              color={isActive ? light.onGold : light.pageGold}
            />
            <Text style={[s.label, isActive && s.labelActive]} numberOfLines={1}>
              {t(item.labelKey)}
            </Text>
            {badge > 0 && (
              <View style={s.badge}>
                <Text style={s.badgeText}>{badge > 9 ? "9+" : badge}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: "row",
    gap: 5,
    marginTop: 12,
    marginBottom: 4,
    padding: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: light.pageLine,
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  tab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    paddingVertical: 10,
    paddingHorizontal: 5,
    borderRadius: 12,
  },
  tabActive: {
    backgroundColor: light.pageGold,
  },
  label: {
    fontFamily: fonts.sansSemiBold,
    color: light.pageGold,
    fontSize: 11,
  },
  labelActive: {
    fontFamily: fonts.sansBold,
    color: light.onGold,
  },
  badge: {
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    paddingHorizontal: 4,
    backgroundColor: "#D21034",
    alignItems: "center",
    justifyContent: "center",
  },
  badgeText: {
    fontFamily: fonts.sansBold,
    color: "#FFFFFF",
    fontSize: 9,
  },
});
