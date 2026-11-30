import { Platform } from 'react-native';

const memoryStorage: Record<string, string> = {};

/**
 * Lightweight cross-platform key-value storage.
 * Uses localStorage on Web/Electron and in-memory fallback on native
 * without adding extra native Android dependencies.
 */
export const appStorage = {
  getItem(key: string): string | null {
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return memoryStorage[key] ?? null;
      }
    }
    return memoryStorage[key] ?? null;
  },

  setItem(key: string, value: string): void {
    memoryStorage[key] = value;
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    }
  },

  removeItem(key: string): void {
    delete memoryStorage[key];
    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore
      }
    }
  },
};
