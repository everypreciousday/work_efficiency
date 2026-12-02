import { load } from "@tauri-apps/plugin-store";
import { isTauriRuntime } from "./platform";

const SETTINGS_STORE_FILE = "settings.json";
const LOCAL_STORAGE_PREFIX = "work_efficiency_store:";

export type StoredColorScheme = "light" | "dark" | null;

export interface AppSettings {
  /** null means follow OS system preference */
  colorScheme: StoredColorScheme;
}

async function getStoreValue<T>(fileName: string, key: string): Promise<T | null> {
  if (isTauriRuntime()) {
    const store = await load(fileName, { autoSave: true, defaults: {} });
    const value = await store.get<T>(key);
    return value ?? null;
  }

  try {
    const raw = localStorage.getItem(`${LOCAL_STORAGE_PREFIX}${fileName}:${key}`);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

async function setStoreValue<T>(fileName: string, key: string, value: T): Promise<void> {
  if (isTauriRuntime()) {
    const store = await load(fileName, { autoSave: true, defaults: {} });
    await store.set(key, value);
    await store.save();
    return;
  }

  try {
    localStorage.setItem(`${LOCAL_STORAGE_PREFIX}${fileName}:${key}`, JSON.stringify(value));
  } catch {
    // Ignore storage quota / privacy errors in browser fallback
  }
}

export async function getPluginStoreData<T>(
  pluginId: string,
  defaultValue: T,
): Promise<T> {
  const data = await getStoreValue<T>(`plugin_${pluginId}.json`, "data");
  return data ?? defaultValue;
}

export async function savePluginStoreData<T>(pluginId: string, data: T): Promise<void> {
  await setStoreValue(`plugin_${pluginId}.json`, "data", data);
}

export async function getAppSettings(): Promise<AppSettings> {
  const settings = await getStoreValue<AppSettings>(SETTINGS_STORE_FILE, "app_settings");
  return settings ?? { colorScheme: null };
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await setStoreValue(SETTINGS_STORE_FILE, "app_settings", settings);
}
