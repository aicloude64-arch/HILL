import React, { useState } from 'react';
import { Check, Lock, Paintbrush, RotateCcw, Wrench, X } from 'lucide-react';
import {
  DECAL_CATALOG,
  DECAL_TRIM_SWATCHES,
  DEFAULT_CUSTOMIZATIONS,
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  PAINT_SWATCHES,
  STAGE_ORDER,
  STAGES,
  UPGRADE_META,
  VEHICLE_ORDER,
  VEHICLES,
} from '../game/catalog';
import {
  SaveData,
  StageId,
  UpgradeKey,
  VehicleCustomization,
  VehicleDecalId,
  VehicleId,
} from '../game/types';
import { VehiclePreview } from './VehiclePreview';

interface GarageModalProps {
  save: SaveData;
  onClose: () => void;
  onSelectVehicle: (id: VehicleId) => void;
  onUnlockVehicle: (id: VehicleId) => void;
  onSelectStage: (id: StageId) => void;
  onUnlockStage: (id: StageId) => void;
  onUpgrade: (key: UpgradeKey) => void;
  onUpgradeWithFreePart: (key: UpgradeKey) => void;
  onUpdateCustomization: (vehicleId: VehicleId, patch: Partial<VehicleCustomization>) => void;
  onResetCustomization: (vehicleId: VehicleId) => void;
  onStartDrive: () => void;
}

const UPGRADE_KEYS: UpgradeKey[] = ['engine', 'suspension', 'tires', 'fuel'];

const SHORT_VEHICLE_LABEL: Record<VehicleId, string> = {
  jeep: 'Jeep',
  cycle: 'Cycle',
  moto: 'Moto',
  thar: 'Thar',
  buggy: 'Buggy',
  bus: 'Bus',
  monster: 'Monster',
  bugatti: 'Bugatti',
  tank: 'Tank',
  f1: 'F1',
};

const DecalPatternIcon: React.FC<{ decal: VehicleDecalId; color: string; accent: string }> = ({
  decal,
  color,
  accent,
}) => (
  <svg viewBox="0 0 36 18" className="h-4 w-8 shrink-0" aria-hidden="true">
    <rect x="0" y="0" width="36" height="18" rx="3" fill="#1E293B" />
    {decal === 'none' && (
      <line x1="8" y1="9" x2="28" y2="9" stroke="#64748B" strokeWidth="1.5" strokeDasharray="3 2" />
    )}
    {decal === 'stripe' && (
      <>
        <rect x="2" y="5.5" width="32" height="4" fill={color} />
        <rect x="2" y="10.5" width="32" height="2" fill={accent} />
      </>
    )}
    {decal === 'flames' && (
      <>
        <path d="M34 3 Q20 1 8 6 Q16 9 6 12 Q18 14 10 16 Q24 16 34 14 Z" fill={color} />
        <path d="M34 6 Q23 5 16 9 Q23 12 34 11 Z" fill={accent} />
      </>
    )}
    {decal === 'lightning' && (
      <polygon points="5,13 17,3 18,8 31,4 19,15 18,10" fill={color} />
    )}
    {decal === 'checkered' &&
      Array.from({ length: 6 }).map((_, c) =>
        [0, 1].map((r) =>
          (c + r) % 2 === 0 ? (
            <rect key={`${c}-${r}`} x={3 + c * 5} y={4 + r * 5} width="5" height="5" fill={color} />
          ) : null
        )
      )}
    {decal === 'camo' && (
      <>
        <polygon points="3,3 14,2 16,9 6,11" fill={color} />
        <polygon points="18,4 30,2 32,10 21,12" fill={accent} />
        <polygon points="10,11 22,10 24,17 9,16" fill={color} fillOpacity="0.75" />
      </>
    )}
  </svg>
);

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  onClose,
  onSelectVehicle,
  onUnlockVehicle,
  onSelectStage,
  onUnlockStage,
  onUpgrade,
  onUpgradeWithFreePart,
  onUpdateCustomization,
  onResetCustomization,
  onStartDrive,
}) => {
  const [tab, setTab] = useState<'vehicles' | 'paint' | 'stages'>('vehicles');
  const activeVehicle = VEHICLES[save.selectedVehicle];
  const activeUpgrades = save.upgrades[save.selectedVehicle];
  const activePaint =
    save.customizations[save.selectedVehicle] ?? DEFAULT_CUSTOMIZATIONS[save.selectedVehicle];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4 short:p-1.5"
      style={{
        paddingLeft: 'max(0.5rem, var(--safe-left))',
        paddingRight: 'max(0.5rem, var(--safe-right))',
        paddingTop: 'max(0.5rem, var(--safe-top))',
        paddingBottom: 'max(0.5rem, var(--safe-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Garage and stages"
    >
      <div className="flex max-h-[92dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-slate-800 px-3.5 py-2 sm:px-6 sm:py-3 short:py-1.5">
          <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl short:text-lg font-extrabold tracking-wide text-white whitespace-nowrap">
              Garage & Stages
            </h2>
            <div className="hidden min-[700px]:flex items-center gap-1 rounded-lg bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setTab('vehicles')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm short:text-xs font-semibold transition-colors ${
                  tab === 'vehicles'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Vehicles & Tuning
              </button>
              <button
                type="button"
                onClick={() => setTab('paint')}
                className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm short:text-xs font-semibold transition-colors ${
                  tab === 'paint'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Paintbrush className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Paint & Decals</span>
              </button>
              <button
                type="button"
                onClick={() => setTab('stages')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm short:text-xs font-semibold transition-colors ${
                  tab === 'stages'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Stages
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3.5 shrink-0">
            {save.freeParts > 0 && (
              <div
                className="hidden min-[460px]:flex items-center gap-1 font-mono text-xs sm:text-base short:text-xs font-bold text-emerald-300 tabular-nums whitespace-nowrap"
                title="Free vehicle parts ready to install"
              >
                <Wrench className="h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0" aria-hidden="true" />
                <span>{save.freeParts} free</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 font-mono text-sm sm:text-base short:text-sm font-bold text-amber-300 tabular-nums">
              <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
                <circle cx="10" cy="10" r="4.5" fill="#FEF08A" />
              </svg>
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close garage"
              className="flex h-8 w-8 sm:h-10 sm:w-10 short:h-8 short:w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Narrow-width compact tabs bar */}
        <div className="flex shrink-0 min-[700px]:hidden items-center gap-1 border-b border-slate-800/80 bg-slate-950/70 px-3 py-1.5">
          <button
            type="button"
            onClick={() => setTab('vehicles')}
            className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              tab === 'vehicles' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Vehicles
          </button>
          <button
            type="button"
            onClick={() => setTab('paint')}
            className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              tab === 'paint' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Paint & Decals
          </button>
          <button
            type="button"
            onClick={() => setTab('stages')}
            className={`flex-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
              tab === 'stages' ? 'bg-amber-500 text-slate-950' : 'text-slate-300 hover:text-white'
            }`}
          >
            Stages
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-3 sm:px-6 sm:py-4 short:py-2.5">
          {tab === 'vehicles' ? (
            <div className="space-y-4 sm:space-y-5">
              {/* 10-Vehicle Selector Grid */}
              <div className="grid grid-cols-2 gap-2 sm:gap-2.5 min-[740px]:grid-cols-3 min-[960px]:grid-cols-5">
                {VEHICLE_ORDER.map((vid) => {
                  const spec = VEHICLES[vid];
                  const unlocked = save.unlockedVehicles.includes(vid);
                  const selected = save.selectedVehicle === vid;
                  const canAfford = save.coins >= spec.unlockCost;
                  const paint = save.customizations[vid] ?? DEFAULT_CUSTOMIZATIONS[vid];

                  return (
                    <button
                      key={vid}
                      type="button"
                      onClick={() => {
                        if (unlocked) onSelectVehicle(vid);
                        else if (canAfford) onUnlockVehicle(vid);
                      }}
                      disabled={!unlocked && !canAfford}
                      className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 sm:p-3.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        selected
                          ? 'border-amber-400 bg-slate-800'
                          : unlocked
                          ? 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                          : canAfford
                          ? 'border-slate-700 bg-slate-950/60 hover:border-amber-500/70'
                          : 'border-slate-800/70 bg-slate-950/40 opacity-60 cursor-not-allowed'
                      }`}
                    >
                      <div className="flex w-full items-center justify-between">
                        <span className="text-sm sm:text-base font-bold text-white">{spec.name}</span>
                        {selected ? (
                          <Check className="h-4 w-4 text-amber-400" />
                        ) : !unlocked ? (
                          <Lock className="h-4 w-4 text-slate-400" />
                        ) : null}
                      </div>

                      <div className="flex w-full justify-center py-0.5">
                        <VehiclePreview
                          vehicleId={vid}
                          customization={paint}
                          className="h-12 w-24 sm:h-14 sm:w-28"
                        />
                      </div>

                      <p className="text-xs leading-snug text-slate-400">{spec.tagline}</p>

                      {!unlocked && (
                        <div className="mt-auto pt-1 font-mono text-xs font-bold text-amber-300 tabular-nums">
                          Unlock · {spec.unlockCost.toLocaleString()} coins
                        </div>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Divider */}
              <div className="border-t border-slate-800 pt-4">
                <div className="mb-4 flex items-baseline justify-between gap-2">
                  <h3 className="text-base font-bold text-white">
                    {activeVehicle.name} Upgrades
                  </h3>
                  {save.freeParts > 0 ? (
                    <span className="text-xs font-semibold text-emerald-300">
                      {save.freeParts} free {save.freeParts === 1 ? 'part' : 'parts'} ready to install
                    </span>
                  ) : (
                    <span className="text-xs text-slate-400">
                      Levels 1 to {MAX_UPGRADE_LEVEL}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {UPGRADE_KEYS.map((key) => {
                    const meta = UPGRADE_META[key];
                    const level = activeUpgrades[key];
                    const isMax = level >= MAX_UPGRADE_LEVEL;
                    const cost = getUpgradeCost(key, level);
                    const useFreePart = !isMax && save.freeParts > 0;
                    const canAfford = useFreePart || save.coins >= cost;

                    return (
                      <div
                        key={key}
                        className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3.5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex items-baseline gap-2">
                            <span className="font-semibold text-white">{meta.label}</span>
                            <span className="font-mono text-xs text-slate-400 tabular-nums">
                              Lv {level}/{MAX_UPGRADE_LEVEL}
                            </span>
                          </div>
                          <p className="mt-0.5 text-xs text-slate-400">{meta.effect}</p>
                          <div className="mt-2 flex items-center gap-1.5">
                            {Array.from({ length: MAX_UPGRADE_LEVEL }).map((_, idx) => (
                              <span
                                key={idx}
                                className={`h-1.5 w-5 rounded-xs ${
                                  idx < level ? 'bg-amber-400' : 'bg-slate-800'
                                }`}
                              />
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isMax || !canAfford}
                          onClick={() => (useFreePart ? onUpgradeWithFreePart(key) : onUpgrade(key))}
                          className={`whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 font-mono text-xs font-bold tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            isMax
                              ? 'bg-slate-800 text-slate-400 cursor-default'
                              : useFreePart
                              ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                              : canAfford
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400'
                              : 'bg-slate-800 text-slate-500 cursor-not-allowed'
                          }`}
                        >
                          {isMax ? 'Maxed' : useFreePart ? 'Free Part' : `${cost}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : tab === 'paint' ? (
            <div className="grid grid-cols-1 gap-4 min-[620px]:grid-cols-[0.95fr_1.45fr] min-[620px]:items-start">
              {/* Left Column: Live Studio Preview Bay */}
              <div className="flex flex-col gap-2.5 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      {activeVehicle.name}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {DECAL_CATALOG.find((d) => d.id === activePaint.decal)?.label ?? 'Clean'} finish
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onResetCustomization(activeVehicle.id)}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Factory</span>
                  </button>
                </div>

                <div className="relative flex flex-col items-center justify-center rounded-xl border border-slate-800/80 bg-gradient-to-b from-slate-900 to-slate-950 py-2.5 px-2 overflow-hidden">
                  <VehiclePreview
                    vehicleId={activeVehicle.id}
                    customization={activePaint}
                    className="h-20 w-40 sm:h-24 sm:w-44 relative z-10 drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)]"
                  />
                  <div className="mt-1 h-1.5 w-36 rounded-full bg-slate-800/90" aria-hidden="true" />
                </div>

                {/* Quick unlocked vehicle switcher (clean 2/5-col grid for 10 vehicles) */}
                <div className="grid grid-cols-2 min-[420px]:grid-cols-5 min-[620px]:grid-cols-2 min-[820px]:grid-cols-5 gap-1.5">
                  {VEHICLE_ORDER.map((vid) => {
                    const unlocked = save.unlockedVehicles.includes(vid);
                    const selected = save.selectedVehicle === vid;
                    return (
                      <button
                        key={vid}
                        type="button"
                        disabled={!unlocked}
                        onClick={() => onSelectVehicle(vid)}
                        className={`flex items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-1.5 py-1.5 text-[11px] font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                          selected
                            ? 'border-amber-400 bg-slate-800 text-white'
                            : unlocked
                            ? 'border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-600 hover:text-white'
                            : 'border-slate-800/60 bg-slate-950 text-slate-500 cursor-not-allowed'
                        }`}
                      >
                        {!unlocked && <Lock className="h-3 w-3 shrink-0" aria-hidden="true" />}
                        <span className="truncate">{SHORT_VEHICLE_LABEL[vid]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right Column: Paint, Decal & Trim Controls */}
              <div className="space-y-3.5">
                <div>
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white">Body Paint</span>
                    <span className="font-mono text-xs text-slate-400 uppercase tabular-nums">
                      {activePaint.primaryColor}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {PAINT_SWATCHES.map((swatch) => {
                      const active = activePaint.primaryColor.toUpperCase() === swatch.hex.toUpperCase();
                      return (
                        <button
                          key={swatch.id}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization(activeVehicle.id, {
                              primaryColor: swatch.hex,
                            })
                          }
                          aria-label={`Body paint ${swatch.label}`}
                          title={swatch.label}
                          className={`flex h-9 w-9 items-center justify-center rounded-lg border-2 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active ? 'border-amber-400 scale-105' : 'border-slate-700'
                          }`}
                          style={{ backgroundColor: swatch.hex }}
                        >
                          {active && (
                            <Check
                              className={`h-4 w-4 ${
                                swatch.hex === '#F1F5F9' || swatch.hex === '#EAB308'
                                  ? 'text-slate-950'
                                  : 'text-white'
                              }`}
                            />
                          )}
                        </button>
                      );
                    })}
                    <label
                      className="flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500"
                      title="Pick custom body paint color"
                    >
                      <input
                        type="color"
                        value={activePaint.primaryColor}
                        onChange={(e) =>
                          onUpdateCustomization(activeVehicle.id, {
                            primaryColor: e.target.value.toUpperCase(),
                          })
                        }
                        aria-label="Custom body paint color"
                        className="h-5 w-5 cursor-pointer border-0 bg-transparent p-0"
                      />
                      <span>Custom</span>
                    </label>
                  </div>
                </div>

                <div className="border-t border-slate-800 pt-3">
                  <div className="mb-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-xs sm:text-sm font-bold text-white">Decal Pattern</span>
                    <span className="text-xs text-slate-400">
                      {DECAL_CATALOG.find((d) => d.id === activePaint.decal)?.label}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2 min-[480px]:grid-cols-3">
                    {DECAL_CATALOG.map((spec) => {
                      const active = activePaint.decal === spec.id;
                      return (
                        <button
                          key={spec.id}
                          type="button"
                          onClick={() =>
                            onUpdateCustomization(activeVehicle.id, {
                              decal: spec.id,
                            })
                          }
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                            active
                              ? 'border-amber-400 bg-slate-800 text-white'
                              : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-slate-600 hover:text-white'
                          }`}
                        >
                          <DecalPatternIcon
                            decal={spec.id}
                            color={activePaint.decalColor}
                            accent={activePaint.accentColor}
                          />
                          <span className="truncate">{spec.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 sm:grid-cols-2">
                  <div>
                    <span className="mb-1.5 block text-xs font-bold text-white">Decal Color</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {DECAL_TRIM_SWATCHES.map((swatch) => {
                        const active = activePaint.decalColor.toUpperCase() === swatch.hex.toUpperCase();
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() =>
                              onUpdateCustomization(activeVehicle.id, {
                                decalColor: swatch.hex,
                              })
                            }
                            aria-label={`Decal color ${swatch.label}`}
                            title={swatch.label}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              active ? 'border-amber-400 scale-105' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          >
                            {active && (
                              <Check
                                className={`h-3.5 w-3.5 ${
                                  swatch.hex === '#0F172A' ? 'text-white' : 'text-slate-950'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                      <input
                        type="color"
                        value={activePaint.decalColor}
                        onChange={(e) =>
                          onUpdateCustomization(activeVehicle.id, {
                            decalColor: e.target.value.toUpperCase(),
                          })
                        }
                        aria-label="Custom decal color"
                        title="Custom decal color"
                        className="h-8 w-8 cursor-pointer rounded-lg border border-slate-700 bg-slate-950 p-0.5"
                      />
                    </div>
                  </div>

                  <div>
                    <span className="mb-1.5 block text-xs font-bold text-white">Shocks & Trim</span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {DECAL_TRIM_SWATCHES.map((swatch) => {
                        const active = activePaint.accentColor.toUpperCase() === swatch.hex.toUpperCase();
                        return (
                          <button
                            key={swatch.id}
                            type="button"
                            onClick={() =>
                              onUpdateCustomization(activeVehicle.id, {
                                accentColor: swatch.hex,
                              })
                            }
                            aria-label={`Trim accent ${swatch.label}`}
                            title={swatch.label}
                            className={`flex h-8 w-8 items-center justify-center rounded-lg border-2 transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              active ? 'border-amber-400 scale-105' : 'border-slate-700'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          >
                            {active && (
                              <Check
                                className={`h-3.5 w-3.5 ${
                                  swatch.hex === '#0F172A' ? 'text-white' : 'text-slate-950'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                      <input
                        type="color"
                        value={activePaint.accentColor}
                        onChange={(e) =>
                          onUpdateCustomization(activeVehicle.id, {
                            accentColor: e.target.value.toUpperCase(),
                          })
                        }
                        aria-label="Custom shocks and trim color"
                        title="Custom trim color"
                        className="h-8 w-8 cursor-pointer rounded-lg border border-slate-700 bg-slate-950 p-0.5"
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 min-[520px]:grid-cols-2 min-[740px]:grid-cols-3">
              {STAGE_ORDER.map((sid) => {
                const st = STAGES[sid];
                const unlocked = save.unlockedStages.includes(sid);
                const selected = save.selectedStage === sid;
                const canAfford = save.coins >= st.unlockCost;
                const best = save.bestDistances[sid] ?? 0;
                const weatherSummary =
                  st.weather === 'snow'
                    ? 'Snowfall · 0.97g'
                    : st.weather === 'rain'
                    ? 'Monsoon · 1.02g'
                    : st.weather === 'embers'
                    ? 'Embers · 1.07g'
                    : st.weather === 'dust'
                    ? 'Dust · 1.05g'
                    : st.weather === 'cosmic'
                    ? '0.4g'
                    : '1.0g';

                return (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => {
                      if (unlocked) onSelectStage(sid);
                      else if (canAfford) onUnlockStage(sid);
                    }}
                    disabled={!unlocked && !canAfford}
                    className={`flex flex-col overflow-hidden rounded-xl border text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                      selected
                        ? 'border-amber-400 bg-slate-800'
                        : unlocked
                        ? 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                        : canAfford
                        ? 'border-slate-700 bg-slate-950/60 hover:border-amber-500/70'
                        : 'border-slate-800/70 bg-slate-950/40 opacity-60 cursor-not-allowed'
                    }`}
                  >
                    <div
                      className="relative h-20 w-full overflow-hidden"
                      style={{
                        background: `linear-gradient(180deg, ${st.skyTop} 0%, ${st.skyMid} 65%, ${st.skyBottom} 100%)`,
                      }}
                    >
                      {st.weather === 'snow' && (
                        <svg viewBox="0 0 240 80" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                          <circle cx="28" cy="18" r="2.2" fill="#F8FAFC" fillOpacity="0.85" />
                          <circle cx="96" cy="14" r="2.5" fill="#FFFFFF" fillOpacity="0.9" />
                          <circle cx="176" cy="16" r="2.1" fill="#FFFFFF" fillOpacity="0.85" />
                        </svg>
                      )}
                      {st.weather === 'rain' && (
                        <svg viewBox="0 0 240 80" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                          <line x1="42" y1="12" x2="36" y2="30" stroke="#BAE6FD" strokeOpacity="0.55" strokeWidth="1.4" />
                          <line x1="112" y1="18" x2="106" y2="36" stroke="#BAE6FD" strokeOpacity="0.55" strokeWidth="1.4" />
                          <line x1="184" y1="10" x2="178" y2="28" stroke="#BAE6FD" strokeOpacity="0.55" strokeWidth="1.4" />
                          <circle cx="74" cy="36" r="1.8" fill="#BEF264" fillOpacity="0.85" />
                          <circle cx="154" cy="24" r="1.6" fill="#BEF264" fillOpacity="0.85" />
                        </svg>
                      )}
                      {st.weather === 'embers' && (
                        <svg viewBox="0 0 240 80" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                          <circle cx="48" cy="34" r="2" fill="#FDE047" fillOpacity="0.85" />
                          <circle cx="118" cy="20" r="2.2" fill="#FB923C" fillOpacity="0.9" />
                          <circle cx="192" cy="32" r="1.9" fill="#FDE047" fillOpacity="0.85" />
                        </svg>
                      )}
                      {st.weather === 'dust' && (
                        <svg viewBox="0 0 240 80" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                          <line x1="18" y1="24" x2="62" y2="30" stroke="#FDE68A" strokeOpacity="0.45" strokeWidth="1.6" strokeLinecap="round" />
                          <line x1="154" y1="36" x2="218" y2="44" stroke="#FDE68A" strokeOpacity="0.5" strokeWidth="1.8" strokeLinecap="round" />
                        </svg>
                      )}
                      {st.weather === 'cosmic' && (
                        <svg viewBox="0 0 240 80" className="pointer-events-none absolute inset-0 h-full w-full" aria-hidden="true">
                          <circle cx="34" cy="18" r="1.2" fill="#E2E8F0" fillOpacity="0.75" />
                          <circle cx="146" cy="14" r="1.4" fill="#F8FAFC" fillOpacity="0.8" />
                          <circle cx="204" cy="28" r="1.1" fill="#E2E8F0" fillOpacity="0.7" />
                        </svg>
                      )}
                      <svg viewBox="0 0 240 60" className="absolute bottom-0 left-0 h-11 w-full" preserveAspectRatio="none">
                        <path
                          d="M0 40 Q45 18 95 36 T190 28 T240 38 L240 60 L0 60 Z"
                          fill={st.soilTop}
                        />
                        <path
                          d="M0 40 Q45 18 95 36 T190 28 T240 38"
                          fill="none"
                          stroke={st.surfaceColor}
                          strokeWidth="6"
                        />
                      </svg>
                    </div>

                    <div className="flex flex-1 flex-col gap-1.5 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{st.name}</span>
                        {selected ? (
                          <Check className="h-4 w-4 shrink-0 text-amber-400" />
                        ) : !unlocked ? (
                          <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : null}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-400">{st.subtitle}</p>
                      <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-slate-300">
                        <span className="font-mono tabular-nums whitespace-nowrap">
                          {unlocked ? `Best ${best}m` : `Unlock · ${st.unlockCost}`}
                        </span>
                        <span className="text-slate-400 tabular-nums whitespace-nowrap">
                          {weatherSummary}
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-t border-slate-800 px-4 py-2 sm:px-6 sm:py-3 short:py-1.5">
          <div className="text-xs text-slate-400 truncate">
            <span>{VEHICLES[save.selectedVehicle].name}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{STAGES[save.selectedStage].name}</span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3.5 py-2 short:py-1.5 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Back
            </button>
            <button
              type="button"
              onClick={onStartDrive}
              className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 short:py-1.5 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              Drive Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
