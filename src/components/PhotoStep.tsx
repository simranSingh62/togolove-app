import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { deletePhoto, uploadPhoto } from "../api/photos";
import { fonts, light } from "../config/theme";
import { useT } from "../i18n";
import { compressImage } from "../utils/compressImage";
import { ButtonRow, PrimaryButton, SecondaryButton } from "./ui";

const MIN_SIDE = 600;
const SLOTS = [1, 2, 3, 4, 5];

type SlotState = { uri: string | null; busy: boolean };

function buildInitialSlots(
  initialPhotos?: { slot: number; url: string }[],
): Record<number, SlotState> {
  const slots: Record<number, SlotState> = {
    1: { uri: null, busy: false },
    2: { uri: null, busy: false },
    3: { uri: null, busy: false },
    4: { uri: null, busy: false },
    5: { uri: null, busy: false },
  };
  for (const ph of initialPhotos ?? []) {
    if (slots[ph.slot]) {
      slots[ph.slot] = { uri: ph.url, busy: false };
    }
  }
  return slots;
}

export default function PhotoStep(props: {
  onBack: () => void;
  onNext: (uris: string[]) => void;
  initialPhotos?: { slot: number; url: string }[];
}) {
  const t = useT();
  const { width } = useWindowDimensions();
  const twoCols = width < 480;
  const [slots, setSlots] = useState<Record<number, SlotState>>(() =>
    buildInitialSlots(props.initialPhotos),
  );
  const [error, setError] = useState<string | null>(null);
  const [detail, setDetail] = useState<string | null>(null);

  const count = SLOTS.filter((n) => slots[n].uri).length;

  function patch(slot: number, value: Partial<SlotState>) {
    setSlots((prev) => ({ ...prev, [slot]: { ...prev[slot], ...value } }));
  }

  async function pick(slot: number) {
    setError(null);
    setDetail(null);
    try {
      if (Platform.OS !== "web") {
        const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!perm.granted) {
          setError(t("photos.permDenied"));
          return;
        }
      }

      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 1,
      });
      if (res.canceled || !res.assets?.length) return;

      const asset = res.assets[0];
      patch(slot, { busy: true });
      const out = await compressImage(
        asset.uri,
        asset.width ?? 0,
        asset.height ?? 0,
      );
      if (Math.min(out.width, out.height) < MIN_SIDE) {
        patch(slot, { busy: false });
        setError(t("photos.tooSmall"));
        return;
      }
      await uploadPhoto(slot, out.uri);
      patch(slot, { uri: out.uri, busy: false });
    } catch (e) {
      patch(slot, { busy: false });
      setError(t("photos.fail"));
      setDetail(e instanceof Error ? e.message : String(e));
    }
  }

  async function remove(slot: number) {
    patch(slot, { busy: true });
    try {
      await deletePhoto(slot);
      patch(slot, { uri: null, busy: false });
    } catch {
      patch(slot, { busy: false });
      setError(t("photos.removeFail"));
    }
  }

  return (
    <View>
      <Text style={styles.heading}>{t("photos.title")}</Text>
      <Text style={styles.sub}>{t("photos.sub")}</Text>
      <Text style={styles.count}>
        {t("photos.count").replace("{n}", String(count))}
      </Text>

      <View style={styles.grid}>
        {SLOTS.map((slot) => {
          const s = slots[slot];
          return (
            <Pressable
              key={slot}
              style={[styles.slot, twoCols && styles.slotTwoCols]}
              onPress={() => !s.busy && !s.uri && pick(slot)}
            >
              {s.uri ? (
                <>
                  <Image source={{ uri: s.uri }} style={styles.img} />
                  <Pressable style={styles.x} onPress={() => remove(slot)}>
                    <Text style={styles.xText}>×</Text>
                  </Pressable>
                </>
              ) : s.busy ? (
                <ActivityIndicator color={light.gold} />
              ) : (
                <>
                  <Text style={styles.plus}>+</Text>
                  <Text style={styles.add}>{t("photos.add")}</Text>
                </>
              )}
              {s.busy && s.uri && (
                <View style={styles.overlay}>
                  <ActivityIndicator color={light.white} />
                </View>
              )}
              <View style={styles.pill}>
                <Text style={styles.pillText}>
                  {t("photos.label").replace("{n}", String(slot))}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {error && <Text style={styles.error}>{error}</Text>}
      {detail ? (
        <Text style={styles.detail}>
          {t("photos.tech")} {detail}
        </Text>
      ) : null}

      <ButtonRow>
        <SecondaryButton title={t("common.backBtn")} onPress={props.onBack} />
        <PrimaryButton
          title={t("common.continue")}
          disabled={count < 5}
          onPress={() => props.onNext(SLOTS.map((n) => slots[n].uri as string))}
        />
      </ButtonRow>
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontFamily: fonts.serif, fontSize: 22, color: light.text },
  sub: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 13,
    marginTop: 6,
    lineHeight: 19,
  },
  count: {
    fontFamily: fonts.sansSemiBold,
    color: light.goldDark,
    fontSize: 13,
    marginTop: 8,
  },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginTop: 16 },
  slot: {
    width: "31%",
    aspectRatio: 3 / 4,
    borderRadius: 12,
    borderWidth: 1.5,
    borderStyle: "dashed",
    borderColor: light.gold,
    backgroundColor: light.background,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  slotTwoCols: {
    width: "48%",
  },
  img: { width: "100%", height: "100%" },
  plus: { color: light.gold, fontSize: 30, lineHeight: 32 },
  add: {
    fontFamily: fonts.sans,
    color: light.goldDark,
    fontSize: 12,
    marginTop: 2,
  },
  pill: {
    position: "absolute",
    left: 6,
    bottom: 6,
    backgroundColor: light.text,
    borderRadius: 8,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  pillText: {
    fontFamily: fonts.sansSemiBold,
    color: light.white,
    fontSize: 10,
  },
  x: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: light.text,
    alignItems: "center",
    justifyContent: "center",
  },
  xText: {
    fontFamily: fonts.sansBold,
    color: light.white,
    fontSize: 16,
    lineHeight: 18,
  },
  overlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(0,0,0,0.4)",
    alignItems: "center",
    justifyContent: "center",
  },
  error: {
    fontFamily: fonts.sans,
    color: light.error,
    fontSize: 12,
    marginTop: 10,
  },
  detail: {
    fontFamily: fonts.sans,
    color: light.textMuted,
    fontSize: 11,
    marginTop: 4,
  },
});
