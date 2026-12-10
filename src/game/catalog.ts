import { StageId, StageSpec, UpgradeKey, VehicleId, VehicleSpec } from './types';

export const MAX_UPGRADE_LEVEL = 5;

export const UPGRADE_META: Record<
  UpgradeKey,
  { label: string; effect: string; baseCost: number; costMult: number }
> = {
  engine: {
    label: 'Engine',
    effect: 'Torque & top speed',
    baseCost: 90,
    costMult: 1.75,
  },
  suspension: {
    label: 'Suspension',
    effect: 'Shock absorption & stability',
    baseCost: 80,
    costMult: 1.7,
  },
  tires: {
    label: 'Tires',
    effect: 'Steep hill traction',
    baseCost: 85,
    costMult: 1.7,
  },
  fuel: {
    label: 'Fuel Tank',
    effect: 'Larger tank & efficiency',
    baseCost: 75,
    costMult: 1.65,
  },
};

export function getUpgradeCost(key: UpgradeKey, currentLevel: number): number {
  if (currentLevel >= MAX_UPGRADE_LEVEL) return 0;
  const meta = UPGRADE_META[key];
  return Math.round((meta.baseCost * Math.pow(meta.costMult, currentLevel - 1)) / 5) * 5;
}

export const VEHICLES: Record<VehicleId, VehicleSpec> = {
  jeep: {
    id: 'jeep',
    name: 'Trail Jeep 4x4',
    tagline: 'Balanced torque, tough roll-cage, forgiving suspension',
    unlockCost: 0,
    primaryColor: '#E13B2B',
    secondaryColor: '#F5EFE6',
    accentColor: '#F59E0B',
    wheelBase: 2.35,
    rearOffset: -1.16,
    frontOffset: 1.19,
    wheelRadius: 0.52,
    suspensionRest: 0.58,
    suspensionTravel: 0.42,
    springK: 88,
    damperC: 8.6,
    baseTorque: 27,
    maxSpeed: 24,
    airPitchTorque: 8.8,
    gripMultiplier: 1.04,
    fuelCapacity: 92,
    fuelDrainRate: 3.35,
    headOffsetX: -0.15,
    headOffsetY: 1.06,
    roofHeight: 1.18,
    chassisHalfWidth: 1.48,
    inertia: 1.15,
    awd: true,
  },
  moto: {
    id: 'moto',
    name: 'Scrambler Moto',
    tagline: 'Featherweight stunt bike built for wild backflips',
    unlockCost: 350,
    primaryColor: '#2563EB',
    secondaryColor: '#F8FAFC',
    accentColor: '#FACC15',
    wheelBase: 1.88,
    rearOffset: -0.94,
    frontOffset: 0.94,
    wheelRadius: 0.48,
    suspensionRest: 0.56,
    suspensionTravel: 0.44,
    springK: 96,
    damperC: 8.2,
    baseTorque: 30,
    maxSpeed: 27,
    airPitchTorque: 13.4,
    gripMultiplier: 0.96,
    fuelCapacity: 82,
    fuelDrainRate: 3.2,
    headOffsetX: -0.08,
    headOffsetY: 1.12,
    roofHeight: 1.14,
    chassisHalfWidth: 1.12,
    inertia: 0.84,
    awd: false,
  },
  buggy: {
    id: 'buggy',
    name: 'Apex Dune Buggy',
    tagline: 'Long-travel desert shocks and blistering crest speed',
    unlockCost: 800,
    primaryColor: '#EA580C',
    secondaryColor: '#1E293B',
    accentColor: '#38BDF8',
    wheelBase: 2.68,
    rearOffset: -1.34,
    frontOffset: 1.34,
    wheelRadius: 0.56,
    suspensionRest: 0.66,
    suspensionTravel: 0.5,
    springK: 82,
    damperC: 9.2,
    baseTorque: 33,
    maxSpeed: 30,
    airPitchTorque: 9.6,
    gripMultiplier: 1.12,
    fuelCapacity: 102,
    fuelDrainRate: 3.45,
    headOffsetX: -0.1,
    headOffsetY: 1.04,
    roofHeight: 1.24,
    chassisHalfWidth: 1.62,
    inertia: 1.28,
    awd: true,
  },
};

export const VEHICLE_ORDER: VehicleId[] = ['jeep', 'moto', 'buggy'];

export interface ColorSwatch {
  id: string;
  label: string;
  hex: string;
}

export const PAINT_SWATCHES: ColorSwatch[] = [
  { id: 'crimson', label: 'Trail Crimson', hex: '#E13B2B' },
  { id: 'cobalt', label: 'Cobalt Blue', hex: '#2563EB' },
  { id: 'blaze', label: 'Apex Orange', hex: '#EA580C' },
  { id: 'emerald', label: 'Summit Green', hex: '#10B981' },
  { id: 'solar', label: 'Solar Gold', hex: '#EAB308' },
  { id: 'glacier', label: 'Glacier White', hex: '#F1F5F9' },
  { id: 'slate', label: 'Stealth Slate', hex: '#334155' },
  { id: 'violet', label: 'Ridge Violet', hex: '#9333EA' },
];

export const DECAL_TRIM_SWATCHES: ColorSwatch[] = [
  { id: 'cream', label: 'Rally Cream', hex: '#F5EFE6' },
  { id: 'amber', label: 'Amber Gold', hex: '#FACC15' },
  { id: 'sky', label: 'Glacier Cyan', hex: '#38BDF8' },
  { id: 'carbon', label: 'Carbon Black', hex: '#0F172A' },
  { id: 'signal', label: 'Signal Red', hex: '#EF4444' },
  { id: 'lime', label: 'Acid Lime', hex: '#84CC16' },
];

export interface DecalSpec {
  id: 'none' | 'stripe' | 'flames' | 'lightning' | 'checkered' | 'camo';
  label: string;
}

export const DECAL_CATALOG: DecalSpec[] = [
  { id: 'none', label: 'Clean' },
  { id: 'stripe', label: 'Twin Stripe' },
  { id: 'flames', label: 'Blaze Flames' },
  { id: 'lightning', label: 'Volt Bolt' },
  { id: 'checkered', label: 'Checkers' },
  { id: 'camo', label: 'Ridge Camo' },
];

export const DEFAULT_CUSTOMIZATIONS: Record<
  VehicleId,
  { primaryColor: string; accentColor: string; decal: DecalSpec['id']; decalColor: string }
> = {
  jeep: {
    primaryColor: VEHICLES.jeep.primaryColor,
    accentColor: VEHICLES.jeep.accentColor,
    decal: 'stripe',
    decalColor: VEHICLES.jeep.secondaryColor,
  },
  moto: {
    primaryColor: VEHICLES.moto.primaryColor,
    accentColor: VEHICLES.moto.accentColor,
    decal: 'lightning',
    decalColor: VEHICLES.moto.secondaryColor,
  },
  buggy: {
    primaryColor: VEHICLES.buggy.primaryColor,
    accentColor: VEHICLES.buggy.accentColor,
    decal: 'flames',
    decalColor: VEHICLES.buggy.secondaryColor,
  },
};

export const STAGES: Record<StageId, StageSpec> = {
  countryside: {
    id: 'countryside',
    name: 'Meadow Ridge',
    subtitle: 'Low-gravity steep ridges, sharp crests & rugged climbs',
    unlockCost: 0,
    gravity: 12.6,
    gripFactor: 0.92,
    skyTop: '#2D7DD2',
    skyMid: '#7CC6FE',
    skyBottom: '#FCE8B2',
    sunColor: '#FFF3B0',
    sunGlow: 'rgba(255, 232, 145, 0.35)',
    ridgeFar: '#6C98B8',
    ridgeMid: '#4C7F78',
    ridgeNear: '#2E604A',
    surfaceColor: '#4D9E39',
    surfaceHighlight: '#74C655',
    soilTop: '#7B4F2C',
    soilDeep: '#4B2E19',
    accentPropColor: '#2D6A2E',
    hasStars: false,
    weather: 'breeze',
    hillAmpBase: 3.8,
    hillAmpMax: 12.2,
    roughness: 0.58,
  },
  canyon: {
    id: 'canyon',
    name: 'Red Rock Desert',
    subtitle: 'Sweeping sand gusts, sandstone cliffs & massive drops',
    unlockCost: 250,
    gravity: 13.2,
    gripFactor: 0.82,
    skyTop: '#35224A',
    skyMid: '#B84A39',
    skyBottom: '#F6AE5B',
    sunColor: '#FFE08A',
    sunGlow: 'rgba(246, 174, 91, 0.36)',
    ridgeFar: '#8A4447',
    ridgeMid: '#6E322D',
    ridgeNear: '#4D221D',
    surfaceColor: '#D96B27',
    surfaceHighlight: '#F09143',
    soilTop: '#8C3B20',
    soilDeep: '#4E1D11',
    accentPropColor: '#3E6B48',
    hasStars: false,
    weather: 'dust',
    hillAmpBase: 4.5,
    hillAmpMax: 14.0,
    roughness: 0.72,
  },
  arctic: {
    id: 'arctic',
    name: 'Arctic Peaks',
    subtitle: 'Falling snow, icy glacier ridges & slick frosty climbs',
    unlockCost: 420,
    gravity: 12.2,
    gripFactor: 0.74,
    skyTop: '#0F294A',
    skyMid: '#3B82C4',
    skyBottom: '#DCEEFF',
    sunColor: '#F8FAFC',
    sunGlow: 'rgba(186, 230, 253, 0.42)',
    ridgeFar: '#6488AA',
    ridgeMid: '#4A6E91',
    ridgeNear: '#2E4C6D',
    surfaceColor: '#CBD5E1',
    surfaceHighlight: '#F8FAFC',
    soilTop: '#475569',
    soilDeep: '#1E293B',
    accentPropColor: '#1E5B53',
    hasStars: false,
    weather: 'snow',
    hillAmpBase: 4.4,
    hillAmpMax: 13.8,
    roughness: 0.66,
  },
  moon: {
    id: 'moon',
    name: 'Lunar Basin',
    subtitle: 'Ultra-low gravity craters & treacherous razor peaks',
    unlockCost: 600,
    gravity: 5.4,
    gripFactor: 0.76,
    skyTop: '#050814',
    skyMid: '#0D152B',
    skyBottom: '#1B2848',
    sunColor: '#E2E8F0',
    sunGlow: 'rgba(148, 163, 184, 0.25)',
    ridgeFar: '#27324B',
    ridgeMid: '#374461',
    ridgeNear: '#20293E',
    surfaceColor: '#94A3B8',
    surfaceHighlight: '#CBD5E1',
    soilTop: '#475569',
    soilDeep: '#1E293B',
    accentPropColor: '#64748B',
    hasStars: true,
    weather: 'cosmic',
    hillAmpBase: 4.8,
    hillAmpMax: 15.2,
    roughness: 0.8,
  },
};

export const STAGE_ORDER: StageId[] = ['countryside', 'canyon', 'arctic', 'moon'];
