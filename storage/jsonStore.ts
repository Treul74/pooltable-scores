import AsyncStorage from '@react-native-async-storage/async-storage';
import type { StorageKey } from './keys';

type ValidateFn<T> = (v: unknown) => v is T;

export async function setJSON(key: StorageKey, value: unknown): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.error('[storage] setJSON error', key, e);
  }
}

export async function removeKey(key: StorageKey): Promise<void> {
  try {
    await AsyncStorage.removeItem(key);
  } catch (e) {
    console.error('[storage] removeKey error', key, e);
  }
}

export async function getJSON<T>(
  key: StorageKey,
  opts?: { validate?: ValidateFn<T>; clearOnFail?: boolean },
): Promise<T | null> {
  try {
    const raw = await AsyncStorage.getItem(key);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (opts?.validate && !opts.validate(parsed)) {
      if (opts.clearOnFail) await removeKey(key);
      return null;
    }
    return parsed as T;
  } catch (e) {
    console.error('[storage] getJSON error', key, e);
    if (opts?.clearOnFail) await removeKey(key);
    return null;
  }
}



