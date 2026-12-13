import { DEFAULT_CUSTOMIZATIONS } from './catalog';
import {
  AchievementsState,
  AudioSettings,
  CareerStats,
  DailyQuestsState,
  DailyRewardState,
  SaveData,
  StageId,
  UpgradeLevels,
  VehicleCustomization,
  VehicleDecalId,
  VehicleId,
} from './types';

const STORAGE_KEY = 'crestline_climb_save_v1';

const DEFAULT_UPGRADES: UpgradeLevels = {
  engine: 1,
  suspension: 1,
  tires: 1,
  fuel: 1,
};

const DEFAULT_DAILY_REWARD: DailyRewardState = {
  streak: 0,
  lastClaimDate: null,
  totalClaims: 0,
};

const DEFAULT_DAILY_QUESTS: DailyQuestsState = {
  dateKey: null,
  quests: [],
  totalCompleted: 0,
};

const DEFAULT_CAREER_STATS: CareerStats = {
  totalDistance: 0,
  totalFlips: 0,
};

const DEFAULT_ACHIEVEMENTS: AchievementsState = {
  claimedIds: [],
};

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  engineVolume: 0.8,
  suspensionVolume: 0.8,
  coinVolume: 0.85,
  musicVolume: 0.55,
};

function clampUnit(value: unknown, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(1, Math.round(value * 100) / 100));
}

const VALID_DECALS = new Set<VehicleDecalId>([
  'none',
  'stripe',
  'flames',
  'lightning',
  'checkered',
  'camo',
]);

export function sanitizeDriverName(value: unknown, fallback = 'Trail Driver'): string {
  if (typeof value !== 'string') return fallback;
  const clean = value
    .replace(/[\r\n\t<>]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 24);
  return clean.length >= 2 ? clean : fallback;
}

function sanitizeHexColor(value: unknown, fallback: string): string {
  if (typeof value !== 'string') return fallback;
  return /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim().toUpperCase() : fallback;
}

export function sanitizeCustomization(
  raw: Partial<VehicleCustomization> | undefined,
  fallback: VehicleCustomization
): VehicleCustomization {
  return {
    primaryColor: sanitizeHexColor(raw?.primaryColor, fallback.primaryColor),
    accentColor: sanitizeHexColor(raw?.accentColor, fallback.accentColor),
    decal: raw?.decal && VALID_DECALS.has(raw.decal) ? raw.decal : fallback.decal,
    decalColor: sanitizeHexColor(raw?.decalColor, fallback.decalColor),
  };
}

export function isValidStageId(s: unknown): s is StageId {
  return (
    s === 'countryside' ||
    s === 'canyon' ||
    s === 'arctic' ||
    s === 'moon' ||
    s === 'jungle' ||
    s === 'volcano'
  );
}

export function isValidVehicleId(v: unknown): v is VehicleId {
  return (
    v === 'jeep' ||
    v === 'cycle' ||
    v === 'moto' ||
    v === 'thar' ||
    v === 'buggy' ||
    v === 'bus' ||
    v === 'monster' ||
    v === 'bugatti' ||
    v === 'tank' ||
    v === 'f1'
  );
}

export function createDefaultSave(): SaveData {
  return {
    coins: 50,
    freeParts: 0,
    selectedStage: 'countryside',
    selectedVehicle: 'jeep',
    unlockedStages: ['countryside'],
    unlockedVehicles: ['jeep'],
    upgrades: {
      jeep: { ...DEFAULT_UPGRADES },
      cycle: { ...DEFAULT_UPGRADES },
      moto: { ...DEFAULT_UPGRADES },
      thar: { ...DEFAULT_UPGRADES },
      buggy: { ...DEFAULT_UPGRADES },
      bus: { ...DEFAULT_UPGRADES },
      monster: { ...DEFAULT_UPGRADES },
      bugatti: { ...DEFAULT_UPGRADES },
      tank: { ...DEFAULT_UPGRADES },
      f1: { ...DEFAULT_UPGRADES },
    },
    customizations: {
      jeep: { ...DEFAULT_CUSTOMIZATIONS.jeep },
      cycle: { ...DEFAULT_CUSTOMIZATIONS.cycle },
      moto: { ...DEFAULT_CUSTOMIZATIONS.moto },
      thar: { ...DEFAULT_CUSTOMIZATIONS.thar },
      buggy: { ...DEFAULT_CUSTOMIZATIONS.buggy },
      bus: { ...DEFAULT_CUSTOMIZATIONS.bus },
      monster: { ...DEFAULT_CUSTOMIZATIONS.monster },
      bugatti: { ...DEFAULT_CUSTOMIZATIONS.bugatti },
      tank: { ...DEFAULT_CUSTOMIZATIONS.tank },
      f1: { ...DEFAULT_CUSTOMIZATIONS.f1 },
    },
    bestDistances: {
      countryside: 0,
      canyon: 0,
      arctic: 0,
      moon: 0,
      jungle: 0,
      volcano: 0,
    },
    dailyReward: { ...DEFAULT_DAILY_REWARD },
    dailyQuests: { ...DEFAULT_DAILY_QUESTS },
    careerStats: { ...DEFAULT_CAREER_STATS },
    achievements: { claimedIds: [] },
    audioSettings: { ...DEFAULT_AUDIO_SETTINGS },
    muted: false,
    hapticsEnabled: true,
    ghostEnabled: true,
    driverName: 'Trail Driver',
    telegramAutoPost: true,
  };
}

export function loadSave(): SaveData {
  const fallback = createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<SaveData>;

    const rawDaily = parsed.dailyReward;
    const rawQuests = parsed.dailyQuests;
    const validDateKey = (v: unknown): v is string =>
      typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v);

    const rawCareer = parsed.careerStats;
    const rawAchievements = parsed.achievements;
    const bestDistances: Record<StageId, number> = {
      countryside: parsed.bestDistances?.countryside ?? 0,
      canyon: parsed.bestDistances?.canyon ?? 0,
      arctic: parsed.bestDistances?.arctic ?? 0,
      moon: parsed.bestDistances?.moon ?? 0,
      jungle: parsed.bestDistances?.jungle ?? 0,
      volcano: parsed.bestDistances?.volcano ?? 0,
    };
    const fallbackCareerDist =
      bestDistances.countryside +
      bestDistances.canyon +
      bestDistances.arctic +
      bestDistances.moon +
      bestDistances.jungle +
      bestDistances.volcano;

    return {
      coins:
        typeof parsed.coins === 'number' && Number.isFinite(parsed.coins)
          ? Math.max(0, Math.floor(parsed.coins))
          : fallback.coins,
      freeParts:
        typeof parsed.freeParts === 'number' && Number.isFinite(parsed.freeParts)
          ? Math.max(0, Math.floor(parsed.freeParts))
          : fallback.freeParts,
      selectedStage: isValidStageId(parsed.selectedStage)
        ? parsed.selectedStage
        : fallback.selectedStage,
      selectedVehicle: isValidVehicleId(parsed.selectedVehicle)
        ? parsed.selectedVehicle
        : fallback.selectedVehicle,
      unlockedStages: Array.isArray(parsed.unlockedStages)
        ? Array.from(new Set(['countryside' as StageId, ...parsed.unlockedStages.filter(isValidStageId)]))
        : fallback.unlockedStages,
      unlockedVehicles: Array.isArray(parsed.unlockedVehicles)
        ? Array.from(new Set(['jeep' as VehicleId, ...parsed.unlockedVehicles.filter(isValidVehicleId)]))
        : fallback.unlockedVehicles,
      upgrades: {
        jeep: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.jeep ?? {}) },
        cycle: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.cycle ?? {}) },
        moto: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.moto ?? {}) },
        thar: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.thar ?? {}) },
        buggy: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.buggy ?? {}) },
        bus: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.bus ?? {}) },
        monster: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.monster ?? {}) },
        bugatti: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.bugatti ?? {}) },
        tank: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.tank ?? {}) },
        f1: { ...DEFAULT_UPGRADES, ...(parsed.upgrades?.f1 ?? {}) },
      },
      customizations: {
        jeep: sanitizeCustomization(parsed.customizations?.jeep, DEFAULT_CUSTOMIZATIONS.jeep),
        cycle: sanitizeCustomization(parsed.customizations?.cycle, DEFAULT_CUSTOMIZATIONS.cycle),
        moto: sanitizeCustomization(parsed.customizations?.moto, DEFAULT_CUSTOMIZATIONS.moto),
        thar: sanitizeCustomization(parsed.customizations?.thar, DEFAULT_CUSTOMIZATIONS.thar),
        buggy: sanitizeCustomization(parsed.customizations?.buggy, DEFAULT_CUSTOMIZATIONS.buggy),
        bus: sanitizeCustomization(parsed.customizations?.bus, DEFAULT_CUSTOMIZATIONS.bus),
        monster: sanitizeCustomization(parsed.customizations?.monster, DEFAULT_CUSTOMIZATIONS.monster),
        bugatti: sanitizeCustomization(parsed.customizations?.bugatti, DEFAULT_CUSTOMIZATIONS.bugatti),
        tank: sanitizeCustomization(parsed.customizations?.tank, DEFAULT_CUSTOMIZATIONS.tank),
        f1: sanitizeCustomization(parsed.customizations?.f1, DEFAULT_CUSTOMIZATIONS.f1),
      },
      bestDistances,
      dailyReward: {
        streak:
          typeof rawDaily?.streak === 'number' && Number.isFinite(rawDaily.streak)
            ? Math.max(0, Math.min(7, Math.floor(rawDaily.streak)))
            : fallback.dailyReward.streak,
        lastClaimDate: validDateKey(rawDaily?.lastClaimDate) ? rawDaily.lastClaimDate : null,
        totalClaims:
          typeof rawDaily?.totalClaims === 'number' && Number.isFinite(rawDaily.totalClaims)
            ? Math.max(0, Math.floor(rawDaily.totalClaims))
            : fallback.dailyReward.totalClaims,
      },
      dailyQuests: {
        dateKey: validDateKey(rawQuests?.dateKey) ? rawQuests.dateKey : null,
        quests: Array.isArray(rawQuests?.quests)
          ? rawQuests.quests
              .filter(
                (q): q is { id: string; progress: number; claimed: boolean } =>
                  Boolean(q && typeof q.id === 'string')
              )
              .map((q) => ({
                id: q.id,
                progress:
                  typeof q.progress === 'number' && Number.isFinite(q.progress)
                    ? Math.max(0, Math.floor(q.progress))
                    : 0,
                claimed: Boolean(q.claimed),
              }))
          : [],
        totalCompleted:
          typeof rawQuests?.totalCompleted === 'number' && Number.isFinite(rawQuests.totalCompleted)
            ? Math.max(0, Math.floor(rawQuests.totalCompleted))
            : 0,
      },
      careerStats: {
        totalDistance:
          typeof rawCareer?.totalDistance === 'number' && Number.isFinite(rawCareer.totalDistance)
            ? Math.max(fallbackCareerDist, Math.floor(rawCareer.totalDistance))
            : fallbackCareerDist,
        totalFlips:
          typeof rawCareer?.totalFlips === 'number' && Number.isFinite(rawCareer.totalFlips)
            ? Math.max(0, Math.floor(rawCareer.totalFlips))
            : 0,
      },
      achievements: {
        claimedIds: Array.isArray(rawAchievements?.claimedIds)
          ? rawAchievements.claimedIds.filter((id): id is string => typeof id === 'string')
          : [...DEFAULT_ACHIEVEMENTS.claimedIds],
      },
      audioSettings: {
        engineVolume: clampUnit(parsed.audioSettings?.engineVolume, fallback.audioSettings.engineVolume),
        suspensionVolume: clampUnit(parsed.audioSettings?.suspensionVolume, fallback.audioSettings.suspensionVolume),
        coinVolume: clampUnit(parsed.audioSettings?.coinVolume, fallback.audioSettings.coinVolume),
        musicVolume: clampUnit(parsed.audioSettings?.musicVolume, fallback.audioSettings.musicVolume),
      },
      muted: Boolean(parsed.muted),
      hapticsEnabled: parsed.hapticsEnabled === undefined ? true : Boolean(parsed.hapticsEnabled),
      ghostEnabled: parsed.ghostEnabled === undefined ? true : Boolean(parsed.ghostEnabled),
      driverName: sanitizeDriverName(parsed.driverName, fallback.driverName),
      telegramAutoPost:
        parsed.telegramAutoPost === undefined ? true : Boolean(parsed.telegramAutoPost),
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
