import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { type ComponentRef, useCallback, useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { apiRequest, asApiError } from "../../api/client";
import { PrimaryButton } from "../../components/ui";
import { fonts, light } from "../../config/theme";
import { useT } from "../../i18n";
import type { MatchChatMessage, MatchChatThread } from "../../types/matches";

export default function MatchChatScreen() {
  const router = useRouter();
  const t = useT();
  const { id } = useLocalSearchParams<{ id?: string }>();
  const matchId = Number(id);

  const [thread, setThread] = useState<MatchChatThread | null>(null);
  const [messages, setMessages] = useState<MatchChatMessage[]>([]);
  const [phoneUnlocked, setPhoneUnlocked] = useState(false);
  const [partnerPhone, setPartnerPhone] = useState<string | null>(null);
  const [phoneRevealed, setPhoneRevealed] = useState(false);
  const [revealingPhone, setRevealingPhone] = useState(false);
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView> | null>(null);

  const load = useCallback(async () => {
    if (!Number.isFinite(matchId) || matchId <= 0) {
      setError(t("match.notFound"));
      setLoading(false);
      return;
    }
    try {
      const res = await apiRequest<{ data: MatchChatThread }>(
        "GET",
        `/me/matches/${matchId}/messages`,
      );
      setThread(res.data);
      setMessages(res.data.messages ?? []);
      setPhoneUnlocked(Boolean(res.data.phone_unlocked));
      if (res.data.partner_phone) {
        setPartnerPhone(res.data.partner_phone);
      }
      setError(null);
    } catch (err) {
      setError(asApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [matchId, t]);

  useFocusEffect(
    useCallback(() => {
      load();
      const timer = setInterval(load, 4000);
      return () => clearInterval(timer);
    }, [load]),
  );

  async function onSend() {
    const trimmed = body.trim();
    if (!trimmed || sending || !Number.isFinite(matchId)) return;
    setSending(true);
    setError(null);
    try {
      const res = await apiRequest<{ data: MatchChatMessage }>(
        "POST",
        `/me/matches/${matchId}/messages`,
        { body: trimmed },
      );
      setMessages((prev) => [...prev, res.data]);
      setBody("");
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (err) {
      setError(asApiError(err).message);
    } finally {
      setSending(false);
    }
  }

  async function onRevealPhone() {
    if (!phoneUnlocked || revealingPhone) return;
    setRevealingPhone(true);
    try {
      const res = await apiRequest<{
        data: { phone_unlocked: boolean; phone: string | null };
      }>("POST", `/me/matches/${matchId}/exchange-phone`);
      if (res.data.phone_unlocked) {
        setPartnerPhone(res.data.phone);
        setPhoneRevealed(true);
      }
    } catch {
      if (partnerPhone) setPhoneRevealed(true);
    } finally {
      setRevealingPhone(false);
    }
  }

  const partnerName = thread?.partner_name || "";

  return (
    <SafeAreaView style={styles.root} edges={["top", "left", "right", "bottom"]}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        keyboardVerticalOffset={Platform.OS === "ios" ? 6 : 0}
      >
        <View style={styles.topBar}>
          <Pressable
            onPress={() => router.back()}
            style={styles.backBtn}
            accessibilityRole="button"
          >
            <Ionicons name="arrow-back" size={18} color={light.pageGold} />
            <Text style={styles.backText}>{t("common.back")}</Text>
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {partnerName ? `${t("match.chatTitle")} · ${partnerName}` : t("match.chatTitle")}
            </Text>
          </View>
          <Pressable
            onPress={() => router.push("/report")}
            accessibilityRole="button"
          >
            <Text style={styles.reportLink}>{t("match.reportChat")}</Text>
          </Pressable>
        </View>

        <View style={styles.sheet}>
          <View style={styles.phoneBanner}>
            {!phoneUnlocked ? (
              <View style={styles.lockRow}>
                <Ionicons name="lock-closed-outline" size={16} color={light.goldDark} />
                <Text style={styles.lockText}>{t("match.phoneLockedNote")}</Text>
              </View>
            ) : phoneRevealed && partnerPhone ? (
              <Pressable
                style={styles.revealedRow}
                onPress={() => Linking.openURL(`tel:${partnerPhone}`)}
              >
                <Text style={styles.revealedLabel}>{t("app.f.phone")}:</Text>
                <Text style={styles.revealedPhone}>{partnerPhone}</Text>
              </Pressable>
            ) : (
              <View style={styles.unlockBox}>
                <Text style={styles.unlockText}>{t("match.phoneUnlockedNote")}</Text>
                <View style={styles.unlockBtnWrap}>
                  <PrimaryButton
                    title={t("match.exchangePhoneBtn")}
                    onPress={onRevealPhone}
                    disabled={revealingPhone}
                  />
                </View>
              </View>
            )}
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
              <Text style={styles.empty}>{t("match.chatEmpty")}</Text>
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
                        mine ? styles.bubbleMine : styles.bubblePartner,
                      ]}
                    >
                      <Text
                        style={[
                          styles.bubbleText,
                          mine ? styles.bubbleTextMine : styles.bubbleTextPartner,
                        ]}
                      >
                        {m.body}
                      </Text>
                    </View>
                    <Text style={styles.msgMeta}>
                      {m.sender_name} ·{" "}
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

          {error && <Text style={styles.errorText}>{error}</Text>}

          <View style={styles.composer}>
            <TextInput
              style={styles.input}
              value={body}
              onChangeText={setBody}
              placeholder={t("match.chatPlaceholder")}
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
  reportLink: { fontFamily: fonts.sans, color: light.pageMuted, fontSize: 12 },
  sheet: {
    flex: 1,
    backgroundColor: light.background,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: "hidden",
  },
  phoneBanner: {
    backgroundColor: light.card,
    borderBottomWidth: 1,
    borderBottomColor: light.border,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  lockRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  lockText: {
    flex: 1,
    fontFamily: fonts.sans,
    fontSize: 12,
    lineHeight: 17,
    color: light.textMuted,
  },
  revealedRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  revealedLabel: { fontFamily: fonts.sans, color: light.textMuted, fontSize: 13 },
  revealedPhone: {
    fontFamily: fonts.sansBold,
    color: light.goldDark,
    fontSize: 15,
    textDecorationLine: "underline",
  },
  unlockBox: { gap: 8 },
  unlockText: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 12,
    lineHeight: 17,
  },
  unlockBtnWrap: { alignSelf: "flex-start" },
  list: { flex: 1 },
  listContent: { padding: 16, gap: 10, flexGrow: 1 },
  empty: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 14,
    textAlign: "center",
    marginTop: 36,
  },
  msgWrap: { maxWidth: "82%" },
  msgRight: { alignSelf: "flex-end", alignItems: "flex-end" },
  msgLeft: { alignSelf: "flex-start", alignItems: "flex-start" },
  bubble: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleMine: { backgroundColor: light.pageBg, borderBottomRightRadius: 4 },
  bubblePartner: {
    backgroundColor: light.card,
    borderWidth: 1,
    borderColor: light.border,
    borderBottomLeftRadius: 4,
  },
  bubbleText: { fontFamily: fonts.sans, fontSize: 14, lineHeight: 20 },
  bubbleTextMine: { color: light.white },
  bubbleTextPartner: { color: light.text },
  msgMeta: {
    fontFamily: fonts.sans,
    fontSize: 11,
    color: light.textMuted,
    marginTop: 3,
    paddingHorizontal: 4,
  },
  errorText: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    textAlign: "center",
    paddingHorizontal: 16,
    paddingBottom: 6,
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
