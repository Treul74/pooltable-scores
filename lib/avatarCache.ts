import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';

/**
 * Offline copy of the signed-in user's profile picture, kept in AsyncStorage
 * under its own key so the picture shows without internet.
 *
 * Photos are resized to AVATAR_SIZE px and saved as JPEG, which keeps the
 * base64 data well under AsyncStorage's per-entry limits (~30–100 KB).
 */
export const AVATAR_CACHE_KEY = 'AVATAR_CACHE';
const AVATAR_SIZE = 512;
const AVATAR_JPEG_QUALITY = 0.8;
/** Never cache anything bigger than this (e.g. an old full-size upload). */
const MAX_CACHED_DATA_URI_LENGTH = 1_500_000;

export type AvatarCache = {
  userId: string;
  /** `data:image/jpeg;base64,...` shown in the UI; null = no picture. */
  dataUri: string | null;
  /** Server change still to sync: a picture picked offline, or a removal made offline. */
  pending: 'upload' | 'delete' | null;
  updatedAt: number;
};

export async function readAvatarCache(userId: string): Promise<AvatarCache | null> {
  try {
    const raw = await AsyncStorage.getItem(AVATAR_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AvatarCache;
    if (!parsed || parsed.userId !== userId) return null; // other account's picture
    return parsed;
  } catch {
    return null;
  }
}

export async function writeAvatarCache(cache: AvatarCache): Promise<void> {
  try {
    await AsyncStorage.setItem(AVATAR_CACHE_KEY, JSON.stringify(cache));
  } catch (e) {
    console.warn('[avatarCache] write failed', e);
  }
}

export async function clearAvatarCache(): Promise<void> {
  await AsyncStorage.removeItem(AVATAR_CACHE_KEY).catch(() => { });
}

/**
 * Resize a picked photo (file://, content://, blob: or data: URI) to a square-ish
 * 512px JPEG and return it as a data URI. Returns null if the image can't be read.
 */
export async function compressAvatar(uri: string): Promise<string | null> {
  try {
    const context = ImageManipulator.manipulate(uri);
    context.resize({ width: AVATAR_SIZE });
    const image = await context.renderAsync();
    const result = await image.saveAsync({
      format: SaveFormat.JPEG,
      compress: AVATAR_JPEG_QUALITY,
      base64: true,
    });
    if (!result.base64) return null;
    return `data:image/jpeg;base64,${result.base64}`;
  } catch (e) {
    console.warn('[avatarCache] compressAvatar failed', e);
    // Already-small data URIs can still be used as-is.
    return uri.startsWith('data:') && uri.length <= MAX_CACHED_DATA_URI_LENGTH ? uri : null;
  }
}

/** Download an image URL into a data URI for offline display. Null on failure. */
export async function downloadAsDataUri(url: string): Promise<string | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const dataUri = await new Promise<string | null>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : null);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
    if (!dataUri || dataUri.length > MAX_CACHED_DATA_URI_LENGTH) return null;
    // Some platforms report a generic type for Storage downloads; images render either way.
    return dataUri.replace(/^data:(application\/octet-stream|binary\/octet-stream)?;/, 'data:image/jpeg;');
  } catch (e) {
    console.warn('[avatarCache] download failed', e);
    return null;
  }
}
