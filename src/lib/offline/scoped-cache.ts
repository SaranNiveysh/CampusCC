/**
 * Carefully scoped offline read cache for non-sensitive academic summaries.
 *
 * Security rules:
 * - Never caches VTOP credentials, session tokens, Supabase JWTs, or API keys.
 * - Read-only fallback when offline; never performs unverified offline writes.
 * - Marks cached data as stale after STALE_AFTER_MS so users see honest freshness.
 */

export const OFFLINE_CACHE_PREFIX = "campuscc:offline-read:v1:";
export const STALE_AFTER_MS = 15 * 60 * 1000; // 15 minutes

export interface ScopedOfflineSnapshot {
  version: 1;
  cachedAtIso: string;
  configVersion: string;
  courseCount: number;
  openAssignmentCount: number;
  weeklyClassHours: number;
}

export function getOfflineCacheKey(userId: string): string {
  return `${OFFLINE_CACHE_PREFIX}${userId}`;
}

export function writeScopedOfflineSnapshot(
  userId: string,
  snapshot: Omit<ScopedOfflineSnapshot, "version" | "cachedAtIso">,
  storage: Pick<Storage, "setItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): ScopedOfflineSnapshot | null {
  if (!storage || !userId) return null;
  const record: ScopedOfflineSnapshot = {
    version: 1,
    cachedAtIso: new Date().toISOString(),
    configVersion: snapshot.configVersion,
    courseCount: snapshot.courseCount,
    openAssignmentCount: snapshot.openAssignmentCount,
    weeklyClassHours: snapshot.weeklyClassHours,
  };
  storage.setItem(getOfflineCacheKey(userId), JSON.stringify(record));
  return record;
}

export function readScopedOfflineSnapshot(
  userId: string,
  nowMs: number = Date.now(),
  storage: Pick<Storage, "getItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): { snapshot: ScopedOfflineSnapshot; isStale: boolean } | null {
  if (!storage || !userId) return null;
  const raw = storage.getItem(getOfflineCacheKey(userId));
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as ScopedOfflineSnapshot;
    if (parsed.version !== 1 || !parsed.cachedAtIso) return null;
    const ageMs = nowMs - new Date(parsed.cachedAtIso).getTime();
    return {
      snapshot: parsed,
      isStale: Number.isNaN(ageMs) || ageMs > STALE_AFTER_MS,
    };
  } catch {
    return null;
  }
}

export function clearScopedOfflineSnapshot(
  userId: string,
  storage: Pick<Storage, "removeItem"> | null = typeof window !== "undefined"
    ? window.localStorage
    : null
): void {
  if (!storage || !userId) return;
  storage.removeItem(getOfflineCacheKey(userId));
}

/**
 * Clears all CampusCC offline read snapshots across all user keys
 * (used on sign-out to guarantee zero cross-account residue on shared devices).
 */
export function clearAllScopedOfflineSnapshots(
  storage: Pick<Storage, "length" | "key" | "removeItem"> | null = typeof window !==
  "undefined"
    ? window.localStorage
    : null
): void {
  if (!storage) return;
  const keysToDelete: string[] = [];
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (key && key.startsWith(OFFLINE_CACHE_PREFIX)) {
      keysToDelete.push(key);
    }
  }
  for (const key of keysToDelete) {
    storage.removeItem(key);
  }
}
