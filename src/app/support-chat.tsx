import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { type ComponentRef, useCallback, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { asApiError } from "../api/client";
import {
  fetchSupportChat,
  postSupportChatMessage,
  type SupportChatMessage,
} from "../api/supportChat";
import { isStrictEmail } from "../config/profileOptions";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";

export default function SupportChatScreen() {
  const router = useRouter();
  const t = useT();

  const [messages, setMessages] = useState<SupportChatMessage[]>([]);
  const [isGuest, setIsGuest] = useState(false);
  const [hasGuestToken, setHasGuestToken] = useState(false);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetchSupportChat(false);
      setIsGuest(res.isGuest);
      setHasGuestToken(res.hasGuestToken);
      setMessages(res.thread.messages ?? []);
      if (res.thread.guest_name) setGuestName(res.thread.guest_name);
      if (res.thread.guest_email) setGuestEmail(res.thread.guest_email);
      setError(null);
    } catch (err) {
      setError(asApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 4000);
      return () => clearInterval(timer);
    }, [load]),
  );

  function goBack() {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(isGuest ? "/" : "/matches");
    }
  }

  async function onSend() {
    const trimmed = body.trim();
    if (!trimmed || sending) return;

    if (isGuest && !hasGuestToken && (guestName.trim().length < 2 || !isStrictEmail(guestEmail))) {
      setError(t("supportChat.guestMissing"));
      return;
    }

    setSending(true);
    setError(null);
    try {
      const res = await postSupportChatMessage({
        body: trimmed,
        name: guestName.trim() || undefined,
        email: guestEmail.trim() || undefined,
      });
      setMessages((prev) => [...prev, res.message]);
      if (res.guestToken) setHasGuestToken(true);
      setBody("");
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (err) {
      const api = asApiError(err);
      setError(api.status === 422 ? t("supportChat.guestMissing") : api.message);
    } finally {
      setSending(false);
    }
  }

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 6 : 0}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={goBack}
            style={styles.backBtn}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={18} color={light.pageGold} />
            <Text style={styles.backText}>{t("common.backBtn")}</Text>
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {t("supportChat.title")}
            </Text>
          </View>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.sheet}>
          <View style={styles.subBanner}>
            <Ionicons name="chatbubbles-outline" size={16} color={light.goldDark} />
            <Text style={styles.subBannerText}>{t("supportChat.subtitle")}</Text>
          </View>

          <ScrollView
            ref={scrollRef}
            style={styles.list}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() =>
              scrollRef.current?.scrollToEnd({ animated: false })
            }
          >
            {loading ? (
              <Text style={styles.empty}>{t("common.loading")}</Text>
            ) : messages.length === 0 ? (
              <Text style={styles.empty}>{t("supportChat.empty")}</Text>
            ) : (
              messages.map((m) => {
                const mine = m.sender === "me";
                return (
                  <View
                    key={m.id}
                    style={[
                      styles.msgWrap,
                      mine ? styles.msgRight : styles.msgLeft,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        mine ? styles.bubbleMine : styles.bubbleSupport,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bubbleText,
                          mine ? styles.bubbleTextMine : styles.bubbleTextSupport,
                        ]}
                      >
                        {m.body}
                      </Text>
                    </View>
                    <Text style={styles.msgMeta}>
                      {mine ? t("supportChat.meSender") : t("supportChat.supportSender")} ·{" "}
                      {new Date(m.created_at).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </Text>
                  </View>
                );
              })
            )}
          </ScrollView>

          {isGuest && !hasGuestToken && (
            <View style={styles.guestBox}>
              <TextInput
                style={styles.guestInput}
                value={guestName}
                onChangeText={setGuestName}
                placeholder={t("supportChat.namePlaceholder")}
                placeholderTextColor={light.textMuted}
                maxLength={120}
              />
              <TextInput
                style={styles.guestInput}
                value={guestEmail}
                onChangeText={setGuestEmail}
                placeholder={t("supportChat.emailPlaceholder")}
                placeholderTextColor={light.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                maxLength={255}
              />
            </View>
          )}

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={body}
              onChangeText={setBody}
              placeholder={t("supportChat.placeholder")}
              placeholderTextColor={light.textMuted}
              multiline
              maxLength={2000}
            />
            <Pressable
              onPress={onSend}
              disabled={sending || body.trim().length === 0}
              style={[
                styles.sendBtn,
                (sending || body.trim().length === 0) && styles.sendBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("match.chatSend")}
            >
              <Ionicons name="send" size={18} color={light.onGold} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: light.pageBg },
  flex: { flex: 1 },
  topBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  backBtn: { flexDirection: "row", alignItems: "center", gap: 4 },
  backText: { fontFamily: fonts.sansSemiBold, color: light.pageGold, fontSize: 14 },
  headerCenter: { flex: 1, alignItems: "center" },
  headerTitle: { fontFamily: fonts.serif, color: light.pageText, fontSize: 17 },
  headerSpacer: { width: 52 },
  sheet: {
    flex: 1,
    backgroundColor: light.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  subBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: light.card,
    borderBottomWidth: 1,
    borderBottomColor: light.border,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  subBannerText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 12,
    color: light.textMuted,
  },
  list: { flex: 1 },
  listContent: { padding: 16, gap: 10, flexGrow: 1 },
  empty: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
    marginTop: 36,
    paddingHorizontal: 12,
  },
  msgWrap: { maxWidth: "82%" },
  msgRight: { alignSelf: "flex-end", alignItems: "flex-end" },
  msgLeft: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMine: { backgroundColor: light.pageBg, borderBottomRightRadius: 4 },
  bubbleSupport: {
    backgroundColor: light.card,
    borderWidth: 1,
    borderColor: light.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 },
  bubbleTextMine: { color: light.white },
  bubbleTextSupport: { color: light.text },
  msgMeta: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: light.textMuted,
    marginTop: 3,
    paddingHorizontal: 4,
  },
  guestBox: {
    flexDirection: "row",
    gap: 8,
    paddingHorizontal: 12,
    paddingTop: 10,
    backgroundColor: light.card,
    borderTopWidth: 1,
    borderTopColor: light.border,
  },
  guestInput: {
    flex: 1,
    backgroundColor: light.background,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 12,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: light.text,
  },
  errorText: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    textAlign: "center",
    paddingHorizontal: 16,
    paddingVertical: 6,
  },
  composer: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 8,
    backgroundColor: light.card,
    borderTopWidth: 1,
    borderTopColor: light.border,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  input: {
    flex: 1,
    maxHeight: 100,
    minHeight: 42,
    backgroundColor: light.background,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontFamily: fonts.sans,
    fontSize: 14,
    color: light.text,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: light.gold,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtnDisabled: { opacity: 0.45 },
});
