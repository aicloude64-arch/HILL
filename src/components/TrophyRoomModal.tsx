import React, { useState } from 'react';
import { Award, Check, Lock, Trophy, Wrench, X } from 'lucide-react';
import { getTotalUpgradesInstalled, HydratedAchievement } from '../game/achievements';
import { AchievementCategory, AchievementSpec, AchievementTier, SaveData } from '../game/types';

type TrophyFilter = 'All' | AchievementCategory;

interface TrophyRoomModalProps {
  save: SaveData;
  achievements: HydratedAchievement[];
  justClaimed: AchievementSpec | null;
  onClaim: (achievementId: string) => void;
  onOpenGarage: () => void;
  onStartDrive: () => void;
  onClose: () => void;
}

const FILTER_OPTIONS: TrophyFilter[] = ['All', 'Distance', 'Flips', 'Upgrades'];

function tierIconStyles(tier: AchievementTier, active: boolean): string {
  if (!active) {
    return 'border-slate-700 bg-slate-900 text-slate-500';
  }
  switch (tier) {
    case 'Gold':
      return 'border-amber-400/70 bg-amber-500/15 text-amber-300';
    case 'Silver':
      return 'border-slate-300/60 bg-slate-300/15 text-slate-200';
    case 'Bronze':
      return 'border-orange-400/60 bg-orange-500/15 text-orange-300';
  }
}

export const TrophyRoomModal: React.FC<TrophyRoomModalProps> = ({
  save,
  achievements,
  justClaimed,
  onClaim,
  onOpenGarage,
  onStartDrive,
  onClose,
}) => {
  const [filter, setFilter] = useState<TrophyFilter>('All');

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const readyCount = achievements.filter((a) => a.unlocked && !a.claimed).length;
  const totalUpgrades = getTotalUpgradesInstalled(save);

  const visible =
    filter === 'All'
      ? achievements
      : achievements.filter((a) => a.spec.category === filter);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-1.5 sm:p-4"
      style={{
        paddingLeft: 'max(0.5rem, var(--safe-left))',
        paddingRight: 'max(0.5rem, var(--safe-right))',
        paddingTop: 'max(0.5rem, var(--safe-top))',
        paddingBottom: 'max(0.5rem, var(--safe-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Achievements trophy room"
    >
      <div className="flex max-h-[96dvh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-1.5 sm:px-5 sm:py-2.5 short:py-1.5">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl short:text-lg font-extrabold tracking-wide text-white whitespace-nowrap">
              Trophy Room
            </h2>
            <span className="font-mono text-xs sm:text-sm font-bold text-amber-300 tabular-nums whitespace-nowrap">
              {unlockedCount}/{achievements.length}
            </span>
          </div>

          <div className="hidden min-[560px]:flex items-center gap-1 rounded-lg bg-slate-950 p-1">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => setFilter(opt)}
                className={`whitespace-nowrap shrink-0 rounded-md px-2 sm:px-2.5 py-1 text-xs font-semibold transition-colors ${
                  filter === opt
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {save.freeParts > 0 && (
              <div className="hidden lg:flex items-center gap-1 font-mono text-xs sm:text-sm font-bold text-emerald-300 tabular-nums whitespace-nowrap">
                <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>{save.freeParts} free</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 font-mono text-sm sm:text-base font-bold text-amber-300 tabular-nums">
              <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
                <circle cx="10" cy="10" r="4.5" fill="#FEF08A" />
              </svg>
              <span>{save.coins.toLocaleString()}</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close trophy room"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Portrait-only compact filter bar */}
        <div className="flex shrink-0 min-[560px]:hidden items-center gap-1 border-b border-slate-800/80 bg-slate-950/70 px-3 py-1.5 overflow-x-auto">
          {FILTER_OPTIONS.map((opt) => (
            <button
              key={opt}
              type="button"
              onClick={() => setFilter(opt)}
              className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-semibold transition-colors ${
                filter === opt
                  ? 'bg-amber-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {opt}
            </button>
          ))}
        </div>

        {/* Trophy Shelves & Career Totals Scroll Area */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2 sm:px-5 sm:py-3 space-y-2">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 rounded-xl border border-slate-800/80 bg-slate-950/60 px-3 py-1.5 text-[11px] sm:text-xs text-slate-300">
            <span className="font-semibold text-slate-400">Career Totals:</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {save.careerStats.totalDistance.toLocaleString()}m climbed
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {save.careerStats.totalFlips.toLocaleString()} flips
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="font-mono font-bold text-white tabular-nums">
              {totalUpgrades} vehicle upgrades
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 min-[560px]:grid-cols-2 min-[740px]:grid-cols-3">
            {visible.map((item) => {
              const { spec, progress, unlocked, claimed, ratio } = item;
              const canClaim = unlocked && !claimed;

              return (
                <div
                  key={spec.id}
                  className={`flex flex-col justify-between gap-2 rounded-xl border p-2.5 sm:p-3 transition-colors ${
                    canClaim
                      ? 'border-emerald-400/75 bg-emerald-950/25'
                      : claimed
                      ? 'border-amber-500/35 bg-slate-950/75'
                      : 'border-slate-800 bg-slate-950/60'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${tierIconStyles(
                        spec.tier,
                        unlocked
                      )}`}
                      aria-hidden="true"
                    >
                      {unlocked ? (
                        spec.tier === 'Gold' ? (
                          <Trophy className="h-4.5 w-4.5" />
                        ) : (
                          <Award className="h-4.5 w-4.5" />
                        )
                      ) : (
                        <Lock className="h-4 w-4" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-baseline justify-between gap-1.5">
                        <h3 className="truncate text-xs sm:text-sm font-bold text-white">
                          {spec.title}
                        </h3>
                        <span className="text-[11px] font-medium text-slate-400 shrink-0">
                          {spec.tier} · {spec.category}
                        </span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-slate-400 leading-snug">
                        {spec.description}
                      </p>
                    </div>
                  </div>

                  {/* Progress & Reward Action */}
                  <div>
                    <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                      <span className={unlocked ? 'text-emerald-300 font-bold' : 'text-slate-300'}>
                        {progress.toLocaleString()}{spec.unit} / {spec.target.toLocaleString()}{spec.unit}
                      </span>
                      <span className="text-amber-300 font-semibold">
                        +{spec.rewardCoins} coins
                        {spec.rewardFreeParts > 0 ? ` · +${spec.rewardFreeParts} Part` : ''}
                      </span>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full transition-all duration-200 ${
                          unlocked ? 'bg-emerald-400' : 'bg-amber-400'
                        }`}
                        style={{ width: `${Math.round(ratio * 100)}%` }}
                      />
                    </div>

                    <div className="mt-2 flex items-center justify-end">
                      {claimed ? (
                        <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-950/40 px-2.5 py-1 text-[11px] font-bold text-emerald-300 whitespace-nowrap">
                          <Check className="h-3 w-3" aria-hidden="true" />
                          <span>Trophy Claimed</span>
                        </span>
                      ) : canClaim ? (
                        <button
                          type="button"
                          onClick={() => onClaim(spec.id)}
                          className="w-full whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-1.5 font-mono text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                        >
                          Claim +{spec.rewardCoins}
                          {spec.rewardFreeParts > 0 ? ` + ${spec.rewardFreeParts} Part` : ''}
                        </button>
                      ) : (
                        <span className="text-[11px] font-medium text-slate-500 whitespace-nowrap">
                          Locked
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-slate-800 px-3.5 py-1.5 sm:px-5 sm:py-2.5 short:py-1.5">
          <div className="min-w-0 flex-1 text-xs sm:text-sm">
            {justClaimed ? (
              <p className="font-semibold text-emerald-300 truncate">
                Claimed {justClaimed.title}: +{justClaimed.rewardCoins} coins
                {justClaimed.rewardFreeParts > 0
                  ? ` + ${justClaimed.rewardFreeParts} free vehicle part`
                  : ''}
                .
              </p>
            ) : readyCount > 0 ? (
              <p className="font-semibold text-emerald-300">
                {readyCount} {readyCount === 1 ? 'trophy reward' : 'trophy rewards'} ready to claim.
              </p>
            ) : (
              <p className="text-slate-400">
                Climb hills, land flips, and tune vehicles to unlock every trophy.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Close
            </button>
            {save.freeParts > 0 ? (
              <button
                type="button"
                onClick={onOpenGarage}
                className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-500 px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                Fit Free Part
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartDrive}
                className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Drive Now
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
