import { SaveFormat, type ImageRef } from 'expo-image-manipulator';

/** A picture as text ("data:image/jpeg;base64,…"), so it can be saved like any other value. */
export async function toDataUri(image: ImageRef, quality: number): Promise<string> {
  const { base64 } = await image.saveAsync({ base64: true, compress: quality, format: SaveFormat.JPEG });
  if (!base64) throw new Error('no picture data');
  return `data:image/jpeg;base64,${base64.replace(/^data:[^,]*,/, '')}`;
}
