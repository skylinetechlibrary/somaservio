/**
 * Offline anthem storage.
 * Audio is stored inside the browser Cache Storage so anthems can be
 * played without a network connection — nothing is written to the
 * user's device file system / downloads folder.
 */

const CACHE_NAME = "soma-anthems-offline";
const INDEX_KEY = "soma.anthems.offline.v1";

export interface OfflineAnthemMeta {
  id: string;
  title: string;
  category: string;
  region: string | null;
  tribe_or_kingdom: string | null;
  cover_url: string | null;
  audio_url: string;
  savedAt: number;
}

const readIndex = (): OfflineAnthemMeta[] => {
  try {
    return JSON.parse(localStorage.getItem(INDEX_KEY) || "[]");
  } catch {
    return [];
  }
};

const writeIndex = (list: OfflineAnthemMeta[]) => {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch {
    /* storage full / restricted */
  }
};

export const listOfflineAnthems = (): OfflineAnthemMeta[] =>
  readIndex().sort((a, b) => b.savedAt - a.savedAt);

export const offlineAnthemIds = (): Set<string> => new Set(readIndex().map((m) => m.id));

export const isAnthemOffline = (id: string) => readIndex().some((m) => m.id === id);

export async function saveAnthemOffline(meta: Omit<OfflineAnthemMeta, "savedAt">) {
  if (!("caches" in window)) throw new Error("Offline storage is not supported on this device");
  const cache = await caches.open(CACHE_NAME);
  const res = await fetch(meta.audio_url, { mode: "cors" });
  if (!res.ok) throw new Error("Could not fetch audio");
  await cache.put(meta.audio_url, res.clone());
  const list = readIndex().filter((m) => m.id !== meta.id);
  list.push({ ...meta, savedAt: Date.now() });
  writeIndex(list);
}

export async function removeAnthemOffline(id: string) {
  const list = readIndex();
  const found = list.find((m) => m.id === id);
  if (found && "caches" in window) {
    const cache = await caches.open(CACHE_NAME);
    await cache.delete(found.audio_url);
  }
  writeIndex(list.filter((m) => m.id !== id));
}

/** Returns a playable object URL when the track is cached, otherwise null. */
export async function offlineAudioUrl(audioUrl: string): Promise<string | null> {
  if (!("caches" in window)) return null;
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(audioUrl);
    if (!hit) return null;
    const blob = await hit.blob();
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}
