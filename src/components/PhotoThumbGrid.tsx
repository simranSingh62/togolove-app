import { Ionicons } from "@expo/vector-icons";
import { useState } from "react";
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { fonts, light } from "../config/theme";

export type PhotoThumbItem = {
  key: string | number;
  uri: string;
  label?: string;
};

/** Full-screen lightbox modal that closes when tapping the photo, backdrop, or close button. */
export function PhotoPreviewModal(props: {
  uri: string | null;
  caption?: string;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const topOffset = Math.max(insets.top + 10, 48);

  return (
    <Modal
      visible={!!props.uri}
      transparent
      animationType="fade"
      onRequestClose={props.onClose}
    >
      <Pressable
        style={styles.modalBackdrop}
        onPress={props.onClose}
        accessibilityRole="button"
        accessibilityLabel="Close full screen photo"
      >
        <Pressable
          style={[styles.modalClose, { top: topOffset }]}
          onPress={props.onClose}
          hitSlop={12}
          accessibilityRole="button"
          accessibilityLabel="Close"
        >
          <Ionicons name="close" size={26} color={light.white} />
        </Pressable>

        {props.uri ? (
          <Image
            source={{ uri: props.uri }}
            style={styles.modalImage}
            resizeMode="contain"
          />
        ) : null}

        {props.caption ? (
          <View
            style={[
              styles.modalCaptionWrap,
              { bottom: Math.max(insets.bottom + 18, 28) },
            ]}
          >
            <Text style={styles.modalCaption}>{props.caption}</Text>
          </View>
        ) : null}
      </Pressable>
    </Modal>
  );
}

/**
 * Renders portrait 3:4 photo thumbnails using explicit pixel sizes so React
 * Native iOS/Android Yoga layouts never collapse flex-wrapped images to zero height.
 */
export function PhotoThumbGrid(props: {
  photos: PhotoThumbItem[];
  mobileCols?: number;
  desktopCols?: number;
  gap?: number;
  radius?: number;
  marginTop?: number;
  expandable?: boolean;
}) {
  const {
    photos,
    mobileCols = 3,
    desktopCols = 5,
    gap = 8,
    radius = 10,
    marginTop = 8,
    expandable = false,
  } = props;

  const { width: windowWidth } = useWindowDimensions();
  const cols = windowWidth < 540 ? mobileCols : desktopCols;
  const fallbackWidth = Math.max(220, Math.min(windowWidth - 68, 600));
  const [boxWidth, setBoxWidth] = useState(0);
  const [activePhoto, setActivePhoto] = useState<PhotoThumbItem | null>(null);
  const effectiveWidth = boxWidth > 0 ? boxWidth : fallbackWidth;
  const tileW = Math.max(64, Math.floor((effectiveWidth - gap * (cols - 1)) / cols));
  const tileH = Math.round((tileW * 4) / 3);

  return (
    <>
      <View
        style={[styles.grid, { gap, marginTop }]}
        onLayout={(e) => {
          const w = Math.floor(e.nativeEvent.layout.width);
          if (w > 0 && Math.abs(w - boxWidth) > 2) {
            setBoxWidth(w);
          }
        }}
      >
        {photos.map((item) => {
          const content = (
            <>
              <Image
                source={{ uri: item.uri }}
                style={styles.img}
                resizeMode="cover"
              />
              {item.label ? (
                <View style={styles.pill}>
                  <Text style={styles.pillText}>{item.label}</Text>
                </View>
              ) : null}
            </>
          );

          if (expandable) {
            return (
              <Pressable
                key={item.key}
                accessibilityRole="button"
                accessibilityLabel={item.label ?? "View photo"}
                onPress={() => setActivePhoto(item)}
                style={[
                  styles.tile,
                  { width: tileW, height: tileH, borderRadius: radius },
                ]}
              >
                {content}
              </Pressable>
            );
          }

          return (
            <View
              key={item.key}
              style={[
                styles.tile,
                { width: tileW, height: tileH, borderRadius: radius },
              ]}
            >
              {content}
            </View>
          );
        })}
      </View>

      {expandable && (
        <PhotoPreviewModal
          uri={activePhoto?.uri ?? null}
          caption={activePhoto?.label}
          onClose={() => setActivePhoto(null)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  tile: {
    overflow: "hidden",
    backgroundColor: light.background,
    borderWidth: 1,
    borderColor: light.border,
  },
  img: {
    width: "100%",
    height: "100%",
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
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(12, 6, 9, 0.94)",
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  modalClose: {
    position: "absolute",
    right: 20,
    zIndex: 10,
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: "rgba(0, 0, 0, 0.65)",
    alignItems: "center",
    justifyContent: "center",
  },
  modalImage: {
    width: "100%",
    height: "82%",
  },
  modalCaptionWrap: {
    position: "absolute",
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 12,
  },
  modalCaption: {
    fontFamily: fonts.sansSemiBold,
    color: light.white,
    fontSize: 12,
  },
});
