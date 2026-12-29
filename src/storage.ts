import type { SaveData } from './types';

const STORAGE_KEY = 'pulse_vector_progress_v1';

let memoryFallback: SaveData | null = null;

function createDefaultSave(firstLevelId: string): SaveData {
  return {
    completedLevels: [],
    currentLevelId: firstLevelId,
    bestProgress: {},
    bestLivesLeft: {},
    attempts: {},
    muted: false,
  };
}

function getBrowserStorage(): Storage | null {
  try {
    const store = window.localStorage;
    const probeKey = '__pv_probe__';
    store.setItem(probeKey, '1');
    store.removeItem(probeKey);
    return store;
  } catch {
    return null;
  }
}

export function loadSaveData(firstLevelId: string, validLevelIds: string[]): SaveData {
  const fallback = createDefaultSave(firstLevelId);
  const store = getBrowserStorage();

  let raw: string | null = null;
  if (store) {
    try {
      raw = store.getItem(STORAGE_KEY);
    } catch {
      raw = null;
    }
  } else if (memoryFallback) {
    return { ...memoryFallback };
  }

  if (!raw) {
    memoryFallback = fallback;
    return fallback;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const validSet = new Set(validLevelIds);
    const completedLevels = Array.isArray(parsed.completedLevels)
      ? parsed.completedLevels.filter((id): id is string => typeof id === 'string' && validSet.has(id))
      : [];

    const currentLevelId =
      typeof parsed.currentLevelId === 'string' && validSet.has(parsed.currentLevelId)
        ? parsed.currentLevelId
        : firstLevelId;

    const merged: SaveData = {
      completedLevels: Array.from(new Set(completedLevels)),
      currentLevelId,
      bestProgress:
        parsed.bestProgress && typeof parsed.bestProgress === 'object' ? { ...parsed.bestProgress } : {},
      bestLivesLeft:
        parsed.bestLivesLeft && typeof parsed.bestLivesLeft === 'object' ? { ...parsed.bestLivesLeft } : {},
      attempts: parsed.attempts && typeof parsed.attempts === 'object' ? { ...parsed.attempts } : {},
      muted: Boolean(parsed.muted),
    };

    memoryFallback = merged;
    return merged;
  } catch {
    memoryFallback = fallback;
    return fallback;
  }
}

export function persistSaveData(data: SaveData): void {
  memoryFallback = {
    ...data,
    completedLevels: [...data.completedLevels],
    bestProgress: { ...data.bestProgress },
    bestLivesLeft: { ...data.bestLivesLeft },
    attempts: { ...data.attempts },
  };

  const store = getBrowserStorage();
  if (!store) return;

  try {
    store.setItem(STORAGE_KEY, JSON.stringify(memoryFallback));
  } catch {
    // Gracefully stay in memory if quota or sandbox denies writes
  }
}
