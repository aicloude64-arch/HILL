import { DailyRewardSpec, DailyRewardState, SaveData } from './types';

export const DAILY_REWARDS: DailyRewardSpec[] = [
  {
    day: 1,
    title: 'Trail Coins',
    coins: 150,
    freeParts: 0,
  },
  {
    day: 2,
    title: 'Tread Kit',
    coins: 100,
    freeParts: 1,
    partLabel: '1 Free Part',
  },
  {
    day: 3,
    title: 'Fuel Reserve',
    coins: 250,
    freeParts: 0,
  },
  {
    day: 4,
    title: 'Shock Tuners',
    coins: 150,
    freeParts: 1,
    partLabel: '1 Free Part',
  },
  {
    day: 5,
    title: 'Ridge Purse',
    coins: 400,
    freeParts: 0,
  },
  {
    day: 6,
    title: 'Pit Box',
    coins: 200,
    freeParts: 2,
    partLabel: '2 Free Parts',
  },
  {
    day: 7,
    title: 'Summit Crate',
    coins: 750,
    freeParts: 2,
    partLabel: '2 Free Parts',
  },
];

export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getDayDiff(fromKey: string, toKey: string): number {
  const [fy, fm, fd] = fromKey.split('-').map(Number);
  const [ty, tm, td] = toKey.split('-').map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 999;
  const fromUtc = Date.UTC(fy, fm - 1, fd);
  const toUtc = Date.UTC(ty, tm - 1, td);
  return Math.round((toUtc - fromUtc) / 86_400_000);
}

export interface DailyRewardStatus {
  canClaimToday: boolean;
  activeDay: number;
  completedDays: number;
  todayReward: DailyRewardSpec;
  streakBroken: boolean;
}

export function getDailyRewardStatus(
  daily: DailyRewardState,
  todayKey: string = getLocalDateKey()
): DailyRewardStatus {
  if (!daily.lastClaimDate) {
    return {
      canClaimToday: true,
      activeDay: 1,
      completedDays: 0,
      todayReward: DAILY_REWARDS[0],
      streakBroken: false,
    };
  }

  const diff = getDayDiff(daily.lastClaimDate, todayKey);
  const clampedStreak = Math.max(0, Math.min(7, daily.streak));

  if (diff <= 0) {
    // Already claimed today (or device clock shifted backwards)
    const nextDay = clampedStreak >= 7 ? 1 : clampedStreak + 1;
    return {
      canClaimToday: false,
      activeDay: nextDay,
      completedDays: clampedStreak,
      todayReward: DAILY_REWARDS[nextDay - 1],
      streakBroken: false,
    };
  }

  if (diff === 1) {
    const completed = clampedStreak >= 7 ? 0 : clampedStreak;
    const activeDay = completed + 1;
    return {
      canClaimToday: true,
      activeDay,
      completedDays: completed,
      todayReward: DAILY_REWARDS[activeDay - 1],
      streakBroken: false,
    };
  }

  // Missed one or more calendar days: restart streak cleanly at Day 1
  return {
    canClaimToday: true,
    activeDay: 1,
    completedDays: 0,
    todayReward: DAILY_REWARDS[0],
    streakBroken: clampedStreak > 0,
  };
}

export function applyDailyRewardClaim(
  save: SaveData,
  todayKey: string = getLocalDateKey()
): { nextSave: SaveData; claimed: DailyRewardSpec } | null {
  const status = getDailyRewardStatus(save.dailyReward, todayKey);
  if (!status.canClaimToday) return null;

  const reward = status.todayReward;
  const nextSave: SaveData = {
    ...save,
    coins: save.coins + reward.coins,
    freeParts: save.freeParts + reward.freeParts,
    dailyReward: {
      streak: status.activeDay,
      lastClaimDate: todayKey,
      totalClaims: save.dailyReward.totalClaims + 1,
    },
  };

  return { nextSave, claimed: reward };
}
