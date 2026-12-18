import { useState } from "react";
import { Image, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { fonts, light } from "../config/theme";

export type PhotoThumbItem = {
  key: string | number;
  uri: string;
  label?: string;
};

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
}) {
  const {
    photos,
    mobileCols = 3,
    desktopCols = 5,
    gap = 8,
    radius = 10,
    marginTop = 8,
  } = props;

  const { width: windowWidth } = useWindowDimensions();
  const cols = windowWidth < 540 ? mobileCols : desktopCols;
  const fallbackWidth = Math.max(220, Math.min(windowWidth - 68, 600));
  const [boxWidth, setBoxWidth] = useState(0);
  const effectiveWidth = boxWidth > 0 ? boxWidth : fallbackWidth;
  const tileW = Math.max(64, Math.floor((effectiveWidth - gap * (cols - 1)) / cols));
  const tileH = Math.round((tileW * 4) / 3);

  return (
    <View
      style={[styles.grid, { gap, marginTop }]}
      onLayout={(e) => {
        const w = Math.floor(e.nativeEvent.layout.width);
        if (w > 0 && Math.abs(w - boxWidth) > 2) {
          setBoxWidth(w);
        }
      }}
    >
      {photos.map((item) => (
        <View
          key={item.key}
          style={[
            styles.tile,
            { width: tileW, height: tileH, borderRadius: radius },
          ]}
        >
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
        </View>
      ))}
    </View>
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
});
