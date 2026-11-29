import { SaveData, StageId, UpgradeLevels, VehicleId } from './types';

const STORAGE_KEY = 'crestline_climb_save_v1';

const DEFAULT_UPGRADES: UpgradeLevels = {
  engine: 1,
  suspension: 1,
  tires: 1,
  fuel: 1,
};

export function createDefaultSave(): SaveData {
  return {
    coins: 200,
    selectedStage: 'countryside',
    selectedVehicle: 'jeep',
    unlockedStages: ['countryside'],
    unlockedVehicles: ['jeep'],
    upgrades: {
      jeep: { ...DEFAULT_UPGRADES },
      moto: { ...DEFAULT_UPGRADES },
      buggy: { ...DEFAULT_UPGRADES },
    },
    bestDistances: {
      countryside: 0,
      canyon: 0,
      moon: 0,
    },
    muted: false,
  };
}

export function loadSave(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const validStage = (s: unknown): s is StageId =>
      s === 'countryside' || s === 'canyon' || s === 'moon';
    const validVehicle = (v: unknown): v is VehicleId =>
      v === 'jeep' || v === 'moto' || v === 'buggy';

    return {
      coins: typeof parsed.coins === 'number' && Number.isFinite(parsed.coins) ? Math.max(0, Math.floor(parsed.coins)) : fallback.coins,
      selectedStage: validStage(parsed.selectedStage) ? parsed.selectedStage : fallback.selectedStage,
      selectedVehicle: validVehicle(parsed.selectedVehicle) ? parsed.selectedVehicle : fallback.selectedVehicle,
      unlockedStages: Array.isArray(parsed.unlockedStages)
        ? (parsed.unlockedStages.filter(validStage) as StageId[])
        : fallback.unlockedStages,
      unlockedVehicles: Array.isArray(parsed.unlockedVehicles)
        ? (parsed.unlockedVehicles.filter(validVehicle) as VehicleId[])
        : fallback.unlockedVehicles,
      upgrades: {
        jeep: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.jeep ?? {}) },
        moto: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.moto ?? {}) },
        buggy: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.buggy ?? {}) },
      },
      bestDistances: {
        countryside: parsed.bestDistances?.countryside ?? 0,
        canyon: parsed.bestDistances?.canyon ?? 0,
        moon: parsed.bestDistances?.moon ?? 0,
      },
      muted: Boolean(parsed.muted),
    };
  } catch {
    return fallback;
  }
}

export function writeSave(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}
