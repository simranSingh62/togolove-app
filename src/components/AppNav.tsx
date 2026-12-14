import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

export type AppTab = "explore" | "profile" | "settings";

const TABS: {
  key: AppTab;
  href: "/matches" | "/status" | "/settings";
  labelKey: "nav.explore" | "nav.profile" | "nav.settings";
  icon: "compass-outline" | "person-outline" | "settings-outline";
}[] = [
  { key: "explore", href: "/matches", labelKey: "nav.explore", icon: "compass-outline" },
  { key: "profile", href: "/status", labelKey: "nav.profile", icon: "person-outline" },
  { key: "settings", href: "/settings", labelKey: "nav.settings", icon: "settings-outline" },
];

export default function AppNav({ active }: { active: AppTab }) {
  const router = useRouter();
  const t = useT();

  return (
    <View style={s.bar}>
      {TABS.map((item) => {
        const isActive = item.key === active;
        return (
          <Pressable
            key={item.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            onPress={() => {
              if (!isActive) router.replace(item.href);
            }}
            style={[s.tab, isActive && s.tabActive]}
          >
            <Ionicons
              name={item.icon}
              size={16}
              color={isActive ? light.onGold : light.pageGold}
            />
            <Text style={[s.label, isActive && s.labelActive]} numberOfLines={1}>
              {t(item.labelKey)}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  bar: {
    flexDirection: "row",
    gap: 8,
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
    gap: 6,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
  },
  tabActive: {
    backgroundColor: light.pageGold,
  },
  label: {
    fontFamily: fonts.sansSemiBold,
    color: light.pageGold,
    fontSize: 12,
  },
  labelActive: {
    fontFamily: fonts.sansBold,
    color: light.onGold,
  },
});
