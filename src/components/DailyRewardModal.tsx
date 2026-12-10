import React from 'react';
import { Check, Gift, Lock, Wrench, X } from 'lucide-react';
import { DAILY_REWARDS, DailyRewardStatus } from '../game/dailyRewards';
import { DailyRewardSpec, SaveData } from '../game/types';

interface DailyRewardModalProps {
  save: SaveData;
  status: DailyRewardStatus;
  justClaimed: DailyRewardSpec | null;
  onClaim: () => void;
  onClose: () => void;
  onOpenGarage: () => void;
  onStartDrive: () => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  save,
  status,
  justClaimed,
  onClaim,
  onClose,
  onOpenGarage,
  onStartDrive,
}) => {
  const displayDay = status.canClaimToday ? status.activeDay : status.completedDays;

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
      aria-label="Daily login rewards"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-800 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="min-w-0 flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
            <h2 className="font-display text-xl sm:text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
              Daily Rewards
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-400 whitespace-nowrap">
              <span className="tabular-nums">Day {displayDay} of 7</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums text-emerald-300 font-semibold">
                {save.freeParts} free {save.freeParts === 1 ? 'part' : 'parts'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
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
              aria-label="Close daily rewards"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* 7-Day Reward Strip */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5 sm:py-4">
          <div className="grid grid-cols-2 min-[420px]:grid-cols-4 sm:grid-cols-7 gap-2">
            {DAILY_REWARDS.map((reward) => {
              const isClaimed = status.canClaimToday
                ? reward.day < status.activeDay
                : reward.day <= status.completedDays;
              const isToday = status.canClaimToday && reward.day === status.activeDay;

              return (
                <div
                  key={reward.day}
                  className={`flex flex-col justify-between rounded-xl border p-2.5 transition-colors ${
                    isToday
                      ? 'border-amber-400 bg-slate-800 shadow-lg'
                      : isClaimed
                      ? 'border-emerald-500/40 bg-emerald-950/25'
                      : reward.day === 7
                      ? 'border-amber-500/35 bg-slate-950/75'
                      : 'border-slate-800 bg-slate-950/60 opacity-80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span
                      className={`text-xs font-bold whitespace-nowrap ${
                        isToday ? 'text-amber-300' : isClaimed ? 'text-emerald-300' : 'text-slate-300'
                      }`}
                    >
                      Day {reward.day}
                    </span>
                    {isClaimed ? (
                      <Check className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : isToday ? (
                      <Gift className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                    )}
                  </div>

                  {/* Reward Iconography */}
                  <div className="my-2 flex items-center justify-center gap-1.5">
                    <svg viewBox="0 0 24 24" className="h-7 w-7 shrink-0" aria-hidden="true">
                      <circle cx="12" cy="12" r="10" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
                      <circle cx="12" cy="12" r="5.5" fill="#FEF08A" />
                    </svg>
                    {reward.freeParts > 0 && (
                      <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-300">
                        <Wrench className="h-4 w-4" aria-hidden="true" />
                      </div>
                    )}
                  </div>

                  {/* Reward Amounts */}
                  <div className="text-center">
                    <div className="font-mono text-sm font-extrabold text-amber-300 tabular-nums leading-tight">
                      +{reward.coins}
                    </div>
                    {reward.freeParts > 0 ? (
                      <div className="mt-0.5 text-[11px] font-bold text-emerald-300 leading-tight whitespace-nowrap">
                        +{reward.freeParts} {reward.freeParts === 1 ? 'Part' : 'Parts'}
                      </div>
                    ) : (
                      <div className="mt-0.5 text-[11px] text-slate-400 leading-tight truncate">
                        {isClaimed ? 'Collected' : reward.title}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Footer */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="min-w-0 flex-1 text-xs sm:text-sm">
            {justClaimed ? (
              <p className="font-semibold text-emerald-300">
                Claimed Day {justClaimed.day}: +{justClaimed.coins} coins
                {justClaimed.freeParts > 0
                  ? ` and +${justClaimed.freeParts} free vehicle ${justClaimed.freeParts === 1 ? 'part' : 'parts'}`
                  : ''}
                .
              </p>
            ) : status.canClaimToday ? (
              <p className="text-slate-300">
                {status.streakBroken
                  ? 'Streak reset after a missed day — Day 1 reward is ready.'
                  : `Day ${status.activeDay} ready: +${status.todayReward.coins} coins${
                      status.todayReward.freeParts > 0
                        ? ` and +${status.todayReward.freeParts} free ${
                            status.todayReward.freeParts === 1 ? 'part' : 'parts'
                          }`
                        : ''
                    }.`}
              </p>
            ) : (
              <p className="text-slate-400">
                Today&apos;s reward is collected. Come back tomorrow for Day {status.activeDay}.
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3.5 py-2 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              Close
            </button>

            {status.canClaimToday ? (
              <button
                type="button"
                onClick={onClaim}
                className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Claim Day {status.activeDay}
              </button>
            ) : save.freeParts > 0 ? (
              <button
                type="button"
                onClick={onOpenGarage}
                className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
              >
                Fit Part in Garage
              </button>
            ) : (
              <button
                type="button"
                onClick={onStartDrive}
                className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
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
