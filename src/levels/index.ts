import type { LevelDefinition, SaveData } from '../types';
import { LEVEL_1 } from './level1';
import { LEVEL_2 } from './level2';
import { LEVEL_3 } from './level3';
import { LEVEL_4 } from './level4';
import { LEVEL_5 } from './level5';
import { LEVEL_6 } from './level6';
import { LEVEL_7 } from './level7';
import { LEVEL_8 } from './level8';
import { LEVEL_9 } from './level9';
import { LEVEL_10 } from './level10';
import { LEVEL_11 } from './level11';
import { LEVEL_12 } from './level12';
import { LEVEL_13 } from './level13';

/**
 * Multi-level registry.
 * Add future LevelDefinition objects here and the welcome screen,
 * unlock progression, and browser save system will support them automatically.
 */
export const LEVELS: LevelDefinition[] = [
  LEVEL_1,
  LEVEL_2,
  LEVEL_3,
  LEVEL_4,
  LEVEL_5,
  LEVEL_6,
  LEVEL_7,
  LEVEL_8,
  LEVEL_9,
  LEVEL_10,
  LEVEL_11,
  LEVEL_12,
  LEVEL_13,
];

export function getLevelById(id: string): LevelDefinition {
  return LEVELS.find((lvl) => lvl.id === id) ?? LEVELS[0];
}

export function getNextLevel(currentId: string): LevelDefinition | null {
  const idx = LEVELS.findIndex((lvl) => lvl.id === currentId);
  if (idx < 0 || idx + 1 >= LEVELS.length) return null;
  return LEVELS[idx + 1];
}

/**
 * Determines which levels are selectable on the welcome screen:
 * any level the player has already completed, plus the current (next uncompleted) level.
 */
export function getLevelAvailability(
  level: LevelDefinition,
  save: SaveData,
): 'completed' | 'current' | 'locked' {
  const completedSet = new Set(save.completedLevels);
  if (completedSet.has(level.id)) {
    return 'completed';
  }

  // The current level is the first uncompleted level in order
  const firstUncompleted = LEVELS.find((l) => !completedSet.has(l.id));
  if (firstUncompleted && firstUncompleted.id === level.id) {
    return 'current';
  }

  return 'locked';
}

export function getDefaultSelectedLevelId(save: SaveData): string {
  const completedSet = new Set(save.completedLevels);
  const firstUncompleted = LEVELS.find((l) => !completedSet.has(l.id));
  if (firstUncompleted) return firstUncompleted.id;
  // All defined levels completed — select the saved current or last level
  return getLevelById(save.currentLevelId).id;
}
