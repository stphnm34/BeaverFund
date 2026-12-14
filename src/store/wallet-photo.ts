import AsyncStorage from '@react-native-async-storage/async-storage';
import { ImageManipulator } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { useEffect, useSyncExternalStore } from 'react';

import { FOLD } from '@/constants/wallet';
import { toDataUri } from '@/lib/pictures';
import { useAuth } from '@/store/auth-store';

/** The picture in the wallets on Fund and My Fund. Saved on this device only, one per account. */
const keyFor = (userId: string) => `beaverfi:wallet-photo:${userId}`;

/** Width ÷ height of the wallet's picture window. */
export const PHOTO_ASPECT = FOLD.WINDOW.width / FOLD.WINDOW.height;
const SAVED_WIDTH = 560;

// Not in here = not read yet; null = no picture chosen.
const photos = new Map<string, string | null>();
const listeners = new Set<() => void>();

function set(userId: string, photo: string | null) {
  photos.set(userId, photo);
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Cuts out the middle in the window's shape and shrinks it, so it's small enough to keep on the device. */
async function fit(uri: string): Promise<string> {
  const { width, height } = await ImageManipulator.manipulate(uri).renderAsync();
  const w = Math.min(width, height * PHOTO_ASPECT);
  const h = w / PHOTO_ASPECT;
  const image = await ImageManipulator.manipulate(uri)
    .crop({
      originX: Math.floor((width - w) / 2),
      originY: Math.floor((height - h) / 2),
      width: Math.floor(w),
      height: Math.floor(h),
    })
    .resize({ width: SAVED_WIDTH })
    .renderAsync();
  return toDataUri(image, 0.82);
}

export function useWalletPhoto() {
  const { user } = useAuth();
  const userId = user?.id ?? '';
  const photo = useSyncExternalStore(
    subscribe,
    () => photos.get(userId) ?? null,
    () => null,
  );

  useEffect(() => {
    if (!userId || photos.has(userId)) return;
    AsyncStorage.getItem(keyFor(userId))
      .then((saved) => {
        if (!photos.has(userId)) set(userId, saved);
      })
      .catch(() => {});
  }, [userId]);

  return {
    photo,
    /** Opens the photo library. Returns an error message, or null when it worked or was cancelled. */
    choose: async (): Promise<string | null> => {
      try {
        const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
        if (picked.canceled) return null;
        const next = await fit(picked.assets[0].uri);
        await AsyncStorage.setItem(keyFor(userId), next);
        set(userId, next);
        return null;
      } catch (e) {
        console.warn('BeaverFund: could not use the picture', e);
        return 'That picture couldn’t be used. Try another one.';
      }
    },
    remove: () => {
      set(userId, null);
      AsyncStorage.removeItem(keyFor(userId)).catch(() => {});
    },
  };
}
