import { getLocalDateKey } from './dailyRewards';
import {
  DailyQuestProgress,
  DailyQuestSpec,
  DailyQuestsState,
  QuestMetric,
  RunSummary,
  SaveData,
} from './types';

export const QUEST_CATALOG: DailyQuestSpec[] = [
  // Airtime challenges
  {
    id: 'air_dist_45',
    category: 'Airtime',
    title: 'Skyline Glide',
    description: 'Cover 45m total distance in mid-air across runs',
    metric: 'airtime_distance',
    target: 45,
    unit: 'm',
    rewardCoins: 180,
  },
  {
    id: 'air_dist_90',
    category: 'Airtime',
    title: 'Ridge Soarer',
    description: 'Cover 90m total distance in mid-air across runs',
    metric: 'airtime_distance',
    target: 90,
    unit: 'm',
    rewardCoins: 280,
  },
  {
    id: 'air_sec_8',
    category: 'Airtime',
    title: 'Hangtime Ace',
    description: 'Stay airborne for 8s total across runs',
    metric: 'airtime_seconds',
    target: 8,
    unit: 's',
    rewardCoins: 175,
  },
  // Stunt / Backflip challenges
  {
    id: 'backflip_2',
    category: 'Stunts',
    title: 'Backflip Pro',
    description: 'Land 2 clean backflips today',
    metric: 'backflips',
    target: 2,
    unit: '',
    rewardCoins: 220,
  },
  {
    id: 'backflip_4',
    category: 'Stunts',
    title: 'Gravity Defier',
    description: 'Land 4 clean backflips today',
    metric: 'backflips',
    target: 4,
    unit: '',
    rewardCoins: 340,
  },
  {
    id: 'wheelie_3',
    category: 'Stunts',
    title: 'Wheelie Balance',
    description: 'Pull 3 wheelie combos on the trail',
    metric: 'wheelies',
    target: 3,
    unit: '',
    rewardCoins: 190,
  },
  // Climb / Distance / Pickup challenges
  {
    id: 'peak_dist_180',
    category: 'Climb',
    title: 'Summit Push',
    description: 'Reach 180m in a single run',
    metric: 'best_run_distance',
    target: 180,
    unit: 'm',
    rewardCoins: 200,
    isPeak: true,
  },
  {
    id: 'total_dist_450',
    category: 'Climb',
    title: 'Trail Endurance',
    description: 'Drive 450m cumulative distance today',
    metric: 'total_distance',
    target: 450,
    unit: 'm',
    rewardCoins: 240,
  },
  {
    id: 'coins_120',
    category: 'Climb',
    title: 'Coin Hunter',
    description: 'Pick up 120 coin value along the hills',
    metric: 'pickup_coins',
    target: 120,
    unit: '',
    rewardCoins: 195,
  },
  {
    id: 'fuel_2',
    category: 'Climb',
    title: 'Reserve Tanker',
    description: 'Grab 2 red fuel cans during runs',
    metric: 'fuel_cans',
    target: 2,
    unit: '',
    rewardCoins: 160,
  },
];

const QUEST_BY_ID: Record<string, DailyQuestSpec> = Object.fromEntries(
  QUEST_CATALOG.map((q) => [q.id, q])
);

const AIRTIME_POOL = QUEST_CATALOG.filter((q) => q.category === 'Airtime');
const STUNT_POOL = QUEST_CATALOG.filter((q) => q.category === 'Stunts');
const CLIMB_POOL = QUEST_CATALOG.filter((q) => q.category === 'Climb');

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getDailyQuestSpecs(dateKey: string = getLocalDateKey()): DailyQuestSpec[] {
  const seed = hashDateKey(dateKey);
  const air = AIRTIME_POOL[seed % AIRTIME_POOL.length];
  const stunt = STUNT_POOL[((seed >>> 5) + 1) % STUNT_POOL.length];
  const climb = CLIMB_POOL[(seed >>> 11) % CLIMB_POOL.length];
  return [air, stunt, climb];
}

export function ensureDailyQuestsForDate(
  state: DailyQuestsState,
  todayKey: string = getLocalDateKey()
): DailyQuestsState {
  const specs = getDailyQuestSpecs(todayKey);
  if (
    state.dateKey === todayKey &&
    state.quests.length === specs.length &&
    state.quests.every((q, idx) => q.id === specs[idx].id)
  ) {
    return state;
  }

  return {
    dateKey: todayKey,
    quests: specs.map((spec) => ({
      id: spec.id,
      progress: 0,
      claimed: false,
    })),
    totalCompleted: state.totalCompleted ?? 0,
  };
}

export interface HydratedDailyQuest {
  spec: DailyQuestSpec;
  progress: number;
  claimed: boolean;
  completed: boolean;
  ratio: number;
}

export function getHydratedDailyQuests(
  state: DailyQuestsState,
  todayKey: string = getLocalDateKey()
): HydratedDailyQuest[] {
  const synced = ensureDailyQuestsForDate(state, todayKey);
  const specs = getDailyQuestSpecs(todayKey);

  return specs.map((spec, idx) => {
    const entry: DailyQuestProgress = synced.quests[idx] ?? {
      id: spec.id,
      progress: 0,
      claimed: false,
    };
    const capped = Math.min(spec.target, Math.max(0, Math.floor(entry.progress)));
    const completed = capped >= spec.target;
    return {
      spec,
      progress: capped,
      claimed: entry.claimed,
      completed,
      ratio: spec.target > 0 ? Math.min(1, capped / spec.target) : 0,
    };
  });
}

export function getReadyQuestsCount(
  state: DailyQuestsState,
  todayKey: string = getLocalDateKey()
): number {
  return getHydratedDailyQuests(state, todayKey).filter((q) => q.completed && !q.claimed).length;
}

function extractMetricValue(metric: QuestMetric, summary: RunSummary): number {
  switch (metric) {
    case 'airtime_distance':
      return Math.max(0, Math.round(summary.airtimeDistance));
    case 'airtime_seconds':
      return Math.max(0, Math.round(summary.airtimeSeconds));
    case 'backflips':
      return Math.max(0, summary.backflips);
    case 'flips':
      return Math.max(0, summary.flips);
    case 'wheelies':
      return Math.max(0, summary.wheelies);
    case 'best_run_distance':
      return Math.max(0, summary.distance);
    case 'total_distance':
      return Math.max(0, summary.distance);
    case 'pickup_coins':
      return Math.max(0, summary.pickupCoins);
    case 'fuel_cans':
      return Math.max(0, summary.fuelCans);
  }
}

export function applyRunToDailyQuests(
  state: DailyQuestsState,
  summary: RunSummary,
  todayKey: string = getLocalDateKey()
): { nextState: DailyQuestsState; newlyCompleted: DailyQuestSpec[] } {
  const synced = ensureDailyQuestsForDate(state, todayKey);
  const newlyCompleted: DailyQuestSpec[] = [];

  const nextQuests = synced.quests.map((item) => {
    const spec = QUEST_BY_ID[item.id];
    if (!spec) return item;
    if (item.claimed) return item;

    const deltaOrPeak = extractMetricValue(spec.metric, summary);
    const prevVal = Math.min(spec.target, Math.max(0, item.progress));
    const nextRaw = spec.isPeak ? Math.max(prevVal, deltaOrPeak) : prevVal + deltaOrPeak;
    const nextVal = Math.min(spec.target, nextRaw);

    if (prevVal < spec.target && nextVal >= spec.target) {
      newlyCompleted.push(spec);
    }

    return {
      ...item,
      progress: nextVal,
    };
  });

  return {
    nextState: {
      ...synced,
      quests: nextQuests,
    },
    newlyCompleted,
  };
}

export function claimDailyQuestReward(
  save: SaveData,
  questId: string,
  todayKey: string = getLocalDateKey()
): { nextSave: SaveData; claimedSpec: DailyQuestSpec } | null {
  const synced = ensureDailyQuestsForDate(save.dailyQuests, todayKey);
  const spec = QUEST_BY_ID[questId];
  if (!spec) return null;

  const targetEntry = synced.quests.find((q) => q.id === questId);
  if (!targetEntry || targetEntry.claimed || targetEntry.progress < spec.target) {
    return null;
  }

  const nextQuests = synced.quests.map((q) =>
    q.id === questId ? { ...q, claimed: true } : q
  );

  return {
    nextSave: {
      ...save,
      coins: save.coins + spec.rewardCoins,
      dailyQuests: {
        ...synced,
        quests: nextQuests,
        totalCompleted: synced.totalCompleted + 1,
      },
    },
    claimedSpec: spec,
  };
}
