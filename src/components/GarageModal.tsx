import React, { useState } from 'react';
import { Check, Lock, Wrench, X } from 'lucide-react';
import {
  getUpgradeCost,
  MAX_UPGRADE_LEVEL,
  STAGE_ORDER,
  STAGES,
  UPGRADE_META,
  VEHICLE_ORDER,
  VEHICLES,
} from '../game/catalog';
import { SaveData, StageId, UpgradeKey, VehicleId } from '../game/types';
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
  onStartDrive: () => void;
}

const UPGRADE_KEYS: UpgradeKey[] = ['engine', 'suspension', 'tires', 'fuel'];

export const GarageModal: React.FC<GarageModalProps> = ({
  save,
  onClose,
  onSelectVehicle,
  onUnlockVehicle,
  onSelectStage,
  onUnlockStage,
  onUpgrade,
  onUpgradeWithFreePart,
  onStartDrive,
}) => {
  const [tab, setTab] = useState<'vehicles' | 'stages'>('vehicles');
  const activeVehicle = VEHICLES[save.selectedVehicle];
  const activeUpgrades = save.upgrades[save.selectedVehicle];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-2.5 sm:p-4"
      style={{
        paddingLeft: 'max(0.625rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.625rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.625rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.625rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Garage and stages"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-2.5 sm:px-6 sm:py-3.5">
          <div className="flex items-center gap-3 sm:gap-6">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
              Garage & Stages
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setTab('vehicles')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  tab === 'vehicles'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Vehicles & Tuning
              </button>
              <button
                type="button"
                onClick={() => setTab('stages')}
                className={`whitespace-nowrap shrink-0 rounded-md px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  tab === 'stages'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                Stages
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            {save.freeParts > 0 && (
              <div
                className="flex items-center gap-1 font-mono text-sm sm:text-base font-bold text-emerald-300 tabular-nums whitespace-nowrap"
                title="Free vehicle parts ready to install"
              >
                <Wrench className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{save.freeParts} free</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 font-mono text-base font-bold text-amber-300 tabular-nums">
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
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-4 py-3.5 sm:px-6 sm:py-4">
          {tab === 'vehicles' ? (
            <div className="space-y-6">
              {/* Vehicle Selector Strip */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {VEHICLE_ORDER.map((vid) => {
                  const spec = VEHICLES[vid];
                  const unlocked = save.unlockedVehicles.includes(vid);
                  const selected = save.selectedVehicle === vid;
                  const canAfford = save.coins >= spec.unlockCost;

                  return (
                    <button
                      key={vid}
                      type="button"
                      onClick={() => {
                        if (unlocked) onSelectVehicle(vid);
                        else if (canAfford) onUnlockVehicle(vid);
                      }}
                      disabled={!unlocked && !canAfford}
                      className={`flex flex-col items-start gap-2 rounded-xl border p-4 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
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
                        <span className="font-bold text-white">{spec.name}</span>
                        {selected ? (
                          <Check className="h-4 w-4 text-amber-400" />
                        ) : !unlocked ? (
                          <Lock className="h-4 w-4 text-slate-400" />
                        ) : null}
                      </div>

                      <div className="flex w-full justify-center py-1">
                        <VehiclePreview vehicleId={vid} className="h-16 w-28" />
                      </div>

                      <p className="text-xs leading-relaxed text-slate-400">{spec.tagline}</p>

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
              <div className="border-t border-slate-800 pt-5">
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
                          {/* Level pips */}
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
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              {STAGE_ORDER.map((sid) => {
                const st = STAGES[sid];
                const unlocked = save.unlockedStages.includes(sid);
                const selected = save.selectedStage === sid;
                const canAfford = save.coins >= st.unlockCost;
                const best = save.bestDistances[sid] ?? 0;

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
                    {/* Mini stage sky & hill swatch */}
                    <div
                      className="relative h-24 w-full"
                      style={{
                        background: `linear-gradient(180deg, ${st.skyTop} 0%, ${st.skyMid} 65%, ${st.skyBottom} 100%)`,
                      }}
                    >
                      <svg viewBox="0 0 240 60" className="absolute bottom-0 left-0 h-12 w-full" preserveAspectRatio="none">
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

                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-white">{st.name}</span>
                        {selected ? (
                          <Check className="h-4 w-4 shrink-0 text-amber-400" />
                        ) : !unlocked ? (
                          <Lock className="h-4 w-4 shrink-0 text-slate-400" />
                        ) : null}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-400">{st.subtitle}</p>
                      <div className="mt-auto flex items-center justify-between pt-2 text-xs text-slate-300">
                        <span className="font-mono tabular-nums">
                          {unlocked ? `Best ${best}m` : `Unlock · ${st.unlockCost} coins`}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {sid === 'moon' ? '0.4g' : '1.0g'}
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
        <div className="flex items-center justify-between gap-3 border-t border-slate-800 px-4 py-2.5 sm:px-6 sm:py-3.5">
          <div className="text-xs text-slate-400 truncate">
            <span>{VEHICLES[save.selectedVehicle].name}</span>
            <span className="mx-2" aria-hidden="true">·</span>
            <span>{STAGES[save.selectedStage].name}</span>
          </div>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Back
            </button>
            <button
              type="button"
              onClick={onStartDrive}
              className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              Drive Now
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
