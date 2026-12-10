import {
  AchievementCategory,
  AchievementSpec,
  SaveData,
} from './types';

export const ACHIEVEMENT_CATALOG: AchievementSpec[] = [
  // Distance Climbed Milestones
  {
    id: 'dist_500',
    category: 'Distance',
    tier: 'Bronze',
    title: 'Trailblazer',
    description: 'Climb 500m total distance across runs',
    target: 500,
    unit: 'm',
    rewardCoins: 150,
    rewardFreeParts: 0,
  },
  {
    id: 'dist_2000',
    category: 'Distance',
    tier: 'Silver',
    title: 'Ridge Master',
    description: 'Climb 2,000m total distance across runs',
    target: 2000,
    unit: 'm',
    rewardCoins: 350,
    rewardFreeParts: 0,
  },
  {
    id: 'dist_5000',
    category: 'Distance',
    tier: 'Gold',
    title: 'Summit Legend',
    description: 'Climb 5,000m total distance across runs',
    target: 5000,
    unit: 'm',
    rewardCoins: 750,
    rewardFreeParts: 1,
  },

  // Flips Performed Milestones
  {
    id: 'flips_5',
    category: 'Flips',
    tier: 'Bronze',
    title: 'Air Acrobat',
    description: 'Land 5 clean flips across runs',
    target: 5,
    unit: '',
    rewardCoins: 160,
    rewardFreeParts: 0,
  },
  {
    id: 'flips_20',
    category: 'Flips',
    tier: 'Silver',
    title: 'Spin Doctor',
    description: 'Land 20 clean flips across runs',
    target: 20,
    unit: '',
    rewardCoins: 380,
    rewardFreeParts: 0,
  },
  {
    id: 'flips_50',
    category: 'Flips',
    tier: 'Gold',
    title: 'Sky Sovereign',
    description: 'Land 50 clean flips across runs',
    target: 50,
    unit: '',
    rewardCoins: 800,
    rewardFreeParts: 1,
  },

  // Vehicle Upgrade Milestones
  {
    id: 'upg_3',
    category: 'Upgrades',
    tier: 'Bronze',
    title: 'Pit Crew Rookie',
    description: 'Install 3 vehicle upgrades in the Garage',
    target: 3,
    unit: '',
    rewardCoins: 140,
    rewardFreeParts: 0,
  },
  {
    id: 'upg_10',
    category: 'Upgrades',
    tier: 'Silver',
    title: 'Master Mechanic',
    description: 'Install 10 vehicle upgrades in the Garage',
    target: 10,
    unit: '',
    rewardCoins: 360,
    rewardFreeParts: 0,
  },
  {
    id: 'upg_20',
    category: 'Upgrades',
    tier: 'Gold',
    title: 'Apex Tuned',
    description: 'Install 20 vehicle upgrades across your fleet',
    target: 20,
    unit: '',
    rewardCoins: 700,
    rewardFreeParts: 1,
  },
];

const ACHIEVEMENT_BY_ID: Record<string, AchievementSpec> = Object.fromEntries(
  ACHIEVEMENT_CATALOG.map((spec) => [spec.id, spec])
);

export function getTotalUpgradesInstalled(save: SaveData): number {
  return Object.values(save.upgrades).reduce(
    (sum, levels) =>
      sum +
      Math.max(0, levels.engine - 1) +
      Math.max(0, levels.suspension - 1) +
      Math.max(0, levels.tires - 1) +
      Math.max(0, levels.fuel - 1),
    0
  );
}

export function getCategoryProgressValue(save: SaveData, category: AchievementCategory): number {
  switch (category) {
    case 'Distance':
      return Math.max(0, Math.floor(save.careerStats.totalDistance));
    case 'Flips':
      return Math.max(0, Math.floor(save.careerStats.totalFlips));
    case 'Upgrades':
      return getTotalUpgradesInstalled(save);
  }
}

export interface HydratedAchievement {
  spec: AchievementSpec;
  progress: number;
  unlocked: boolean;
  claimed: boolean;
  ratio: number;
}

export function getHydratedAchievements(save: SaveData): HydratedAchievement[] {
  const claimedSet = new Set(save.achievements.claimedIds);
  return ACHIEVEMENT_CATALOG.map((spec) => {
    const raw = getCategoryProgressValue(save, spec.category);
    const capped = Math.min(spec.target, raw);
    const unlocked = raw >= spec.target;
    return {
      spec,
      progress: capped,
      unlocked,
      claimed: claimedSet.has(spec.id),
      ratio: spec.target > 0 ? Math.min(1, capped / spec.target) : 0,
    };
  });
}

export function getReadyAchievementsCount(save: SaveData): number {
  return getHydratedAchievements(save).filter((item) => item.unlocked && !item.claimed).length;
}

export function getUnlockedAchievementsCount(save: SaveData): number {
  return getHydratedAchievements(save).filter((item) => item.unlocked).length;
}

export function getNewlyUnlockedAchievements(
  prevSave: SaveData,
  nextSave: SaveData
): AchievementSpec[] {
  const prevHydrated = getHydratedAchievements(prevSave);
  const nextHydrated = getHydratedAchievements(nextSave);
  const unlocked: AchievementSpec[] = [];
  for (let i = 0; i < nextHydrated.length; i++) {
    if (!prevHydrated[i]?.unlocked && nextHydrated[i].unlocked) {
      unlocked.push(nextHydrated[i].spec);
    }
  }
  return unlocked;
}

export function claimAchievementReward(
  save: SaveData,
  achievementId: string
): { nextSave: SaveData; claimedSpec: AchievementSpec } | null {
  const spec = ACHIEVEMENT_BY_ID[achievementId];
  if (!spec) return null;
  if (save.achievements.claimedIds.includes(achievementId)) return null;
  const current = getCategoryProgressValue(save, spec.category);
  if (current < spec.target) return null;

  return {
    nextSave: {
      ...save,
      coins: save.coins + spec.rewardCoins,
      freeParts: save.freeParts + spec.rewardFreeParts,
      achievements: {
        claimedIds: [...save.achievements.claimedIds, achievementId],
      },
    },
    claimedSpec: spec,
  };
}
