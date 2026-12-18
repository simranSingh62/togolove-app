import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import * as ScreenCapture from "expo-screen-capture";
import * as WebBrowser from "expo-web-browser";
import { type ComponentRef, useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Modal,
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
import {
  blockMatchPartner,
  type ChatMediaAttachment,
  sendMatchChatMessage,
} from "../../api/matches";
import { PrimaryButton } from "../../components/ui";
import { fonts, light } from "../../config/theme";
import { useT } from "../../i18n";
import type { MatchChatMessage, MatchChatThread } from "../../types/matches";
import { compressImage } from "../../utils/compressImage";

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
  const [pendingMedia, setPendingMedia] = useState<ChatMediaAttachment | null>(
    null,
  );
  const [pickingMedia, setPickingMedia] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blockReason, setBlockReason] = useState("");
  const [blocking, setBlocking] = useState(false);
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

  useEffect(() => {
    if (Platform.OS === "web") return;
    if (Platform.OS === "android") {
      ScreenCapture.preventScreenCaptureAsync().catch(() => {});
    }
    const sub = ScreenCapture.addScreenshotListener(() => {
      Alert.alert(t("match.screenshotWarnTitle"), t("match.screenshotWarnText"));
    });
    return () => {
      sub.remove();
      if (Platform.OS === "android") {
        ScreenCapture.allowScreenCaptureAsync().catch(() => {});
      }
    };
  }, [t]);

  async function onPickMedia() {
    if (pickingMedia || sending) return;
    setError(null);
    setPickingMedia(true);
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError(t("match.permDenied"));
          return;
        }
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images", "videos"],
        quality: 0.9,
      });
      if (res.canceled || !res.assets?.length) return;

      const asset = res.assets[0];
      const isVideo =
        asset.type === "video" || Boolean(asset.mimeType?.startsWith("video/"));

      if (isVideo) {
        if (asset.fileSize && asset.fileSize > 20 * 1024 * 1024) {
          setError(t("match.fileTooLarge"));
          return;
        }
        setPendingMedia({
          uri: asset.uri,
          kind: "video",
          mimeType: asset.mimeType || "video/mp4",
          fileName: asset.fileName || "video.mp4",
        });
      } else {
        const compressed = await compressImage(
          asset.uri,
          asset.width ?? 0,
          asset.height ?? 0,
        );
        setPendingMedia({
          uri: compressed.uri,
          kind: "image",
          mimeType: "image/jpeg",
          fileName: asset.fileName || "photo.jpg",
        });
      }
    } catch (err) {
      setError(asApiError(err).message);
    } finally {
      setPickingMedia(false);
    }
  }

  async function onSend() {
    const trimmed = body.trim();
    if ((!trimmed && !pendingMedia) || sending || !Number.isFinite(matchId)) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      const msg = await sendMatchChatMessage({
        matchId,
        body: trimmed,
        media: pendingMedia,
      });
      setMessages((prev) => [...prev, msg]);
      setBody("");
      setPendingMedia(null);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    } catch (err) {
      setError(asApiError(err).message);
    } finally {
      setSending(false);
    }
  }

  async function onConfirmBlock() {
    if (blocking || !Number.isFinite(matchId)) return;
    setBlocking(true);
    setError(null);
    try {
      await blockMatchPartner(matchId, blockReason);
      setBlockOpen(false);
      router.replace("/matches");
    } catch (err) {
      setError(asApiError(err).message || t("match.blockErr"));
    } finally {
      setBlocking(false);
    }
  }

  async function openVideo(url: string) {
    if (Platform.OS === "web") {
      Linking.openURL(url);
      return;
    }
    try {
      await WebBrowser.openBrowserAsync(url);
    } catch {
      Linking.openURL(url);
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
          <View style={styles.headerActions}>
            <Pressable
              onPress={() =>
                router.push({
                  pathname: "/report",
                  params: { matchId: String(matchId), partnerName },
                } as never)
              }
              accessibilityRole="button"
            >
              <Text style={styles.reportLink}>{t("match.reportChat")}</Text>
            </Pressable>
            <Pressable
              onPress={() => setBlockOpen((prev) => !prev)}
              style={styles.blockBtn}
              accessibilityRole="button"
            >
              <Text style={styles.blockBtnText}>{t("match.blockBtn")}</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.sheet}>
          {blockOpen && (
            <View style={styles.blockCard}>
              <Text style={styles.blockTitle}>{t("match.blockTitle")}</Text>
              <Text style={styles.blockDesc}>{t("match.blockConfirmText")}</Text>
              <TextInput
                style={styles.blockReasonInput}
                value={blockReason}
                onChangeText={setBlockReason}
                placeholder={t("match.blockReasonPlaceholder")}
                placeholderTextColor={light.textMuted}
                maxLength={500}
              />
              <View style={styles.blockActions}>
                <Pressable
                  onPress={() => setBlockOpen(false)}
                  style={styles.blockCancelBtn}
                  disabled={blocking}
                >
                  <Text style={styles.blockCancelText}>{t("common.cancel")}</Text>
                </Pressable>
                <Pressable
                  onPress={onConfirmBlock}
                  style={[styles.blockConfirmBtn, blocking && styles.sendBtnDisabled]}
                  disabled={blocking}
                >
                  <Text style={styles.blockConfirmText}>
                    {t("match.blockConfirmBtn")}
                  </Text>
                </Pressable>
              </View>
            </View>
          )}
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
            <Text style={styles.confidentialSub}>{t("match.confidentialNote")}</Text>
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
                      {m.media_type === "image" && m.media_url ? (
                        <Pressable
                          onPress={() => setPreviewImage(m.media_url ?? null)}
                          style={styles.mediaWrap}
                          accessibilityRole="button"
                        >
                          <Image
                            source={{ uri: m.media_url }}
                            style={styles.mediaImg}
                            resizeMode="cover"
                          />
                        </Pressable>
                      ) : null}

                      {m.media_type === "video" && m.media_url ? (
                        <Pressable
                          onPress={() => openVideo(m.media_url!)}
                          style={[
                            styles.videoCard,
                            mine ? styles.videoCardMine : styles.videoCardPartner,
                          ]}
                          accessibilityRole="button"
                        >
                          <Ionicons
                            name="play-circle"
                            size={26}
                            color={mine ? light.pageGold : light.goldDark}
                          />
                          <View style={styles.videoMeta}>
                            <Text
                              style={[
                                styles.videoTitle,
                                mine
                                  ? styles.bubbleTextMine
                                  : styles.bubbleTextPartner,
                              ]}
                            >
                              {t("match.videoAttachment")}
                            </Text>
                            <Text
                              style={[
                                styles.videoSub,
                                mine
                                  ? styles.videoSubMine
                                  : styles.videoSubPartner,
                              ]}
                            >
                              {t("match.openVideo")}
                            </Text>
                          </View>
                        </Pressable>
                      ) : null}

                      {m.body && m.body.trim().length > 0 ? (
                        <Text
                          style={[
                            styles.bubbleText,
                            mine ? styles.bubbleTextMine : styles.bubbleTextPartner,
                          ]}
                        >
                          {m.body}
                        </Text>
                      ) : null}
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

          {pendingMedia && (
            <View style={styles.pendingBar}>
              {pendingMedia.kind === "image" ? (
                <Image
                  source={{ uri: pendingMedia.uri }}
                  style={styles.pendingThumb}
                />
              ) : (
                <View style={styles.pendingVideoIcon}>
                  <Ionicons
                    name="videocam"
                    size={20}
                    color={light.goldDark}
                  />
                </View>
              )}
              <Text style={styles.pendingLabel} numberOfLines={1}>
                {pendingMedia.fileName || t("match.mediaReady")}
              </Text>
              <Pressable
                onPress={() => setPendingMedia(null)}
                style={styles.pendingRemoveBtn}
                accessibilityRole="button"
              >
                <Text style={styles.pendingRemoveText}>
                  {t("match.removeMedia")}
                </Text>
              </Pressable>
            </View>
          )}

          <View style={styles.composer}>
            <Pressable
              onPress={onPickMedia}
              disabled={sending || pickingMedia}
              style={[
                styles.attachBtn,
                (sending || pickingMedia) && styles.sendBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("match.attachMedia")}
            >
              <Ionicons
                name="image-outline"
                size={21}
                color={light.goldDark}
              />
            </Pressable>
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
              disabled={sending || (body.trim().length === 0 && !pendingMedia)}
              style={[
                styles.sendBtn,
                (sending || (body.trim().length === 0 && !pendingMedia)) &&
                  styles.sendBtnDisabled,
              ]}
              accessibilityRole="button"
              accessibilityLabel={t("match.chatSend")}
            >
              <Ionicons name="send" size={18} color={light.onGold} />
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>

      <Modal
        visible={!!previewImage}
        transparent
        animationType="fade"
        onRequestClose={() => setPreviewImage(null)}
      >
        <View style={styles.modalBackdrop}>
          <Pressable
            style={styles.modalClose}
            onPress={() => setPreviewImage(null)}
            accessibilityRole="button"
          >
            <Ionicons name="close" size={26} color={light.white} />
          </Pressable>
          {previewImage ? (
            <Image
              source={{ uri: previewImage }}
              style={styles.modalImage}
              resizeMode="contain"
            />
          ) : null}
        </View>
      </Modal>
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
  headerTitle: { fontFamily: fonts.serif, color: light.pageText, fontSize: 16 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8 },
  reportLink: { fontFamily: fonts.sans, color: light.pageMuted, fontSize: 12 },
  blockBtn: {
    borderWidth: 1,
    borderColor: light.error,
    backgroundColor: light.errorBg,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  blockBtnText: {
    fontFamily: fonts.sansSemiBold,
    color: light.error,
    fontSize: 11,
  },
  blockCard: {
    backgroundColor: light.errorBg,
    borderBottomWidth: 1,
    borderBottomColor: light.error,
    padding: 14,
    gap: 8,
  },
  blockTitle: {
    fontFamily: fonts.sansBold,
    color: light.error,
    fontSize: 14,
  },
  blockDesc: {
    fontFamily: fonts.sans,
    color: light.text,
    fontSize: 12,
    lineHeight: 17,
  },
  blockReasonInput: {
    backgroundColor: light.white,
    borderWidth: 1,
    borderColor: light.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontFamily: fonts.sans,
    fontSize: 13,
    color: light.text,
  },
  blockActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 10,
    marginTop: 2,
  },
  blockCancelBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: light.border,
    backgroundColor: light.white,
  },
  blockCancelText: {
    fontFamily: fonts.sansSemiBold,
    color: light.text,
    fontSize: 12,
  },
  blockConfirmBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: light.error,
  },
  blockConfirmText: {
    fontFamily: fonts.sansSemiBold,
    color: light.white,
    fontSize: 12,
  },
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
  confidentialSub: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 11,
    lineHeight: 15,
    marginTop: 6,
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
  mediaWrap: {
    borderRadius: 12,
    overflow: "hidden",
    marginBottom: 6,
  },
  mediaImg: {
    width: 220,
    height: 220,
    borderRadius: 12,
    backgroundColor: light.background,
  },
  videoCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    padding: 10,
    borderRadius: 12,
    marginBottom: 6,
    borderWidth: 1,
  },
  videoCardMine: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderColor: "rgba(255,255,255,0.22)",
  },
  videoCardPartner: {
    backgroundColor: light.background,
    borderColor: light.border,
  },
  videoMeta: { flex: 1 },
  videoTitle: { fontFamily: fonts.sansSemiBold, fontSize: 13 },
  videoSub: { fontFamily: fonts.sans, fontSize: 11, marginTop: 1 },
  videoSubMine: { color: light.pageMuted },
  videoSubPartner: { color: light.textMuted },
  pendingBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: light.goldSoft,
    borderTopWidth: 1,
    borderTopColor: light.border,
  },
  pendingThumb: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: light.card,
  },
  pendingVideoIcon: {
    width: 38,
    height: 38,
    borderRadius: 8,
    backgroundColor: light.card,
    alignItems: "center",
    justifyContent: "center",
  },
  pendingLabel: {
    flex: 1,
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: light.text,
  },
  pendingRemoveBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  pendingRemoveText: {
    fontFamily: fonts.sansSemiBold,
    fontSize: 12,
    color: light.error,
  },
  attachBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: light.goldSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalClose: {
    position: "absolute",
    top: 48,
    right: 20,
    zIndex: 10,
    padding: 8,
  },
  modalImage: {
    width: "100%",
    height: "80%",
  },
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
