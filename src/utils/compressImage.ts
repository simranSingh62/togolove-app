import { ImageManipulator, SaveFormat } from "expo-image-manipulator";

const MAX_SIDE = 1600;

// Contract: longest side max 1600 px, JPEG quality ~80
export async function compressImage(
  uri: string,
  width: number,
  height: number,
): Promise<{ uri: string; width: number; height: number }> {
  let w = width;
  let h = height;

  if (!w || !h) {
    const probed = await ImageManipulator.manipulate(uri).renderAsync();
    w = probed.width;
    h = probed.height;
    if (Math.max(w, h) <= MAX_SIDE) {
      const saved = await probed.saveAsync({
        compress: 0.8,
        format: SaveFormat.JPEG,
      });
      return { uri: saved.uri, width: saved.width, height: saved.height };
    }
  }

  const ctx = ImageManipulator.manipulate(uri);
  if (Math.max(w, h) > MAX_SIDE) {
    ctx.resize(w >= h ? { width: MAX_SIDE } : { height: MAX_SIDE });
  }
  const ref = await ctx.renderAsync();
  const out = await ref.saveAsync({ compress: 0.8, format: SaveFormat.JPEG });
  return { uri: out.uri, width: out.width, height: out.height };
}
