export type GameState = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type StageId = 'countryside' | 'canyon' | 'arctic' | 'moon' | 'jungle' | 'volcano';

export type WeatherKind = 'breeze' | 'dust' | 'snow' | 'cosmic' | 'rain' | 'embers';

export type VehicleId =
  | 'jeep'
  | 'cycle'
  | 'moto'
  | 'thar'
  | 'buggy'
  | 'bus'
  | 'monster'
  | 'bugatti'
  | 'tank'
  | 'f1';

export type VehicleDecalId = 'none' | 'stripe' | 'flames' | 'lightning' | 'checkered' | 'camo';

export interface VehicleCustomization {
  primaryColor: string;
  accentColor: string;
  decal: VehicleDecalId;
  decalColor: string;
}

export type UpgradeKey = 'engine' | 'suspension' | 'tires' | 'fuel';

export type UpgradeLevels = Record<UpgradeKey, number>;

export interface DailyRewardState {
  streak: number;
  lastClaimDate: string | null;
  totalClaims: number;
}

export interface DailyRewardSpec {
  day: number;
  title: string;
  coins: number;
  freeParts: number;
  partLabel?: string;
}

export type QuestMetric =
  | 'airtime_distance'
  | 'airtime_seconds'
  | 'backflips'
  | 'flips'
  | 'wheelies'
  | 'best_run_distance'
  | 'total_distance'
  | 'pickup_coins'
  | 'fuel_cans';

export interface DailyQuestSpec {
  id: string;
  category: 'Airtime' | 'Stunts' | 'Climb';
  title: string;
  description: string;
  metric: QuestMetric;
  target: number;
  unit: string;
  rewardCoins: number;
  isPeak?: boolean;
}

export interface DailyQuestProgress {
  id: string;
  progress: number;
  claimed: boolean;
}

export interface DailyQuestsState {
  dateKey: string | null;
  quests: DailyQuestProgress[];
  totalCompleted: number;
}

export type AchievementCategory = 'Distance' | 'Flips' | 'Upgrades';

export type AchievementTier = 'Bronze' | 'Silver' | 'Gold';

export interface AchievementSpec {
  id: string;
  category: AchievementCategory;
  tier: AchievementTier;
  title: string;
  description: string;
  target: number;
  unit: string;
  rewardCoins: number;
  rewardFreeParts: number;
}

export interface CareerStats {
  totalDistance: number;
  totalFlips: number;
}

export interface AchievementsState {
  claimedIds: string[];
}

export interface AudioSettings {
  engineVolume: number;
  suspensionVolume: number;
  coinVolume: number;
  musicVolume: number;
}

export interface SaveData {
  coins: number;
  freeParts: number;
  selectedStage: StageId;
  selectedVehicle: VehicleId;
  unlockedStages: StageId[];
  unlockedVehicles: VehicleId[];
  upgrades: Record<VehicleId, UpgradeLevels>;
  customizations: Record<VehicleId, VehicleCustomization>;
  bestDistances: Record<StageId, number>;
  dailyReward: DailyRewardState;
  dailyQuests: DailyQuestsState;
  careerStats: CareerStats;
  achievements: AchievementsState;
  audioSettings: AudioSettings;
  muted: boolean;
  hapticsEnabled: boolean;
  ghostEnabled: boolean;
  driverName: string;
  telegramAutoPost: boolean;
}

export interface VehicleSpec {
  id: VehicleId;
  name: string;
  tagline: string;
  unlockCost: number;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
  wheelBase: number;
  rearOffset: number;
  frontOffset: number;
  wheelRadius: number;
  suspensionRest: number;
  suspensionTravel: number;
  springK: number;
  damperC: number;
  baseTorque: number;
  maxSpeed: number;
  airPitchTorque: number;
  gripMultiplier: number;
  mudResistance: number;
  fuelCapacity: number;
  fuelDrainRate: number;
  headOffsetX: number;
  headOffsetY: number;
  roofHeight: number;
  chassisHalfWidth: number;
  inertia: number;
  awd: boolean;
}

export interface StageSpec {
  id: StageId;
  name: string;
  subtitle: string;
  unlockCost: number;
  gravity: number;
  gripFactor: number;
  skyTop: string;
  skyMid: string;
  skyBottom: string;
  sunColor: string;
  sunGlow: string;
  ridgeFar: string;
  ridgeMid: string;
  ridgeNear: string;
  surfaceColor: string;
  surfaceHighlight: string;
  soilTop: string;
  soilDeep: string;
  accentPropColor: string;
  hasStars: boolean;
  weather: WeatherKind;
  hillAmpBase: number;
  hillAmpMax: number;
  roughness: number;
}

export interface GhostSample {
  x: number;
  y: number;
  a: number;
}

export interface GhostRecording {
  stageId: StageId;
  vehicleId: VehicleId;
  distance: number;
  recordedAt: number;
  sampleInterval: number;
  samples: GhostSample[];
}

export interface HudSnapshot {
  distance: number;
  bestDistance: number;
  speedKmh: number;
  fuelRatio: number;
  runCoins: number;
  totalCoins: number;
  stuntBonus: number;
  flipsCount: number;
  rpmRatio: number;
  airtimeActive: boolean;
  wheelieActive: boolean;
  lowFuel: boolean;
  gasHeld: boolean;
  brakeHeld: boolean;
  liftCharge: number;
  liftReady: boolean;
  liftHeld: boolean;
  nitroActive: boolean;
  nitroReady: boolean;
  nitroCharge: number;
  nitroBoostRatio: number;
  nitroCooldownSeconds: number;
  comboMultiplier: number;
  comboTimerRatio: number;
  magnetSeconds: number;
  hasShield: boolean;
  inMud: boolean;
  headlightsOn: boolean;
  timeOfDayLabel: string;
  ghostDeltaMeters: number | null;
}

export type CrashReason = 'NECK_FLIP' | 'OUT_OF_FUEL';

export interface RunSummary {
  stageId: StageId;
  vehicleId: VehicleId;
  distance: number;
  bestDistance: number;
  isNewRecord: boolean;
  pickupCoins: number;
  stuntCoins: number;
  milestoneCoins: number;
  totalEarned: number;
  flips: number;
  backflips: number;
  maxAirSeconds: number;
  airtimeSeconds: number;
  airtimeDistance: number;
  wheelies: number;
  fuelCans: number;
  maxCombo: number;
  reason: CrashReason;
}

export interface StuntCallout {
  id: number;
  text: string;
  subtext?: string;
  x: number;
  y: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
}
