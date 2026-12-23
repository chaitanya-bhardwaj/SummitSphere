import type { Trek } from '../types';

const STORAGE_KEY = 'summitsphere:offline-treks:v1';

export interface OfflineTrekRecord {
  savedAt: string;
  trek: Trek;
}

function readStore(): Record<string, OfflineTrekRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeStore(store: Record<string, OfflineTrekRecord>): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    return true;
  } catch {
    return false;
  }
}

export function saveTrekOffline(trek: Trek): boolean {
  const store = readStore();
  store[trek._id] = {
    savedAt: new Date().toISOString(),
    trek,
  };
  let ok = writeStore(store);
  if (!ok) {
    // Retry without heavy map lines if localStorage quota exceeded
    const slim = { ...trek, lines: undefined };
    store[trek._id] = { savedAt: new Date().toISOString(), trek: slim };
    ok = writeStore(store);
  }
  // Warm Cache API with trek images so offline viewing includes photos too
  if (ok && typeof caches !== 'undefined') {
    const urls = [trek.imageUrl, trek.thumb, ...(trek.gallery || []).map((g) => g.src)]
      .filter((u): u is string => Boolean(u && u.startsWith('/')));
    caches.open('summitsphere-offline-v1')
      .then((cache) => Promise.allSettled(urls.map((u) => cache.add(u))))
      .catch(() => {});
  }
  return ok;
}

export function removeTrekOffline(trekId: string): void {
  const store = readStore();
  delete store[trekId];
  writeStore(store);
}

export function isTrekOffline(trekId?: string): boolean {
  if (!trekId) return false;
  return Boolean(readStore()[trekId]);
}

export function getOfflineTrek(idOrSlug: string): OfflineTrekRecord | null {
  const store = readStore();
  if (store[idOrSlug]) return store[idOrSlug];
  const match = Object.values(store).find((rec) => rec.trek.slug === idOrSlug);
  return match || null;
}

export function listOfflineTreks(): OfflineTrekRecord[] {
  return Object.values(readStore()).sort((a, b) => b.savedAt.localeCompare(a.savedAt));
}
