import React, { useEffect, useState } from 'react';
import { Check, Gift, Lock, Target, Wrench, X } from 'lucide-react';
import { DAILY_REWARDS, DailyRewardStatus } from '../game/dailyRewards';
import { HydratedDailyQuest } from '../game/quests';
import { DailyQuestSpec, DailyRewardSpec, SaveData } from '../game/types';

export type DailyModalTab = 'quests' | 'login';

interface DailyRewardModalProps {
  initialTab: DailyModalTab;
  save: SaveData;
  loginStatus: DailyRewardStatus;
  quests: HydratedDailyQuest[];
  justClaimedLogin: DailyRewardSpec | null;
  justClaimedQuest: DailyQuestSpec | null;
  onClaimLogin: () => void;
  onClaimQuest: (questId: string) => void;
  onClose: () => void;
  onOpenGarage: () => void;
  onStartDrive: () => void;
}

export const DailyRewardModal: React.FC<DailyRewardModalProps> = ({
  initialTab,
  save,
  loginStatus,
  quests,
  justClaimedLogin,
  justClaimedQuest,
  onClaimLogin,
  onClaimQuest,
  onClose,
  onOpenGarage,
  onStartDrive,
}) => {
  const [tab, setTab] = useState<DailyModalTab>(initialTab);

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const readyQuestsCount = quests.filter((q) => q.completed && !q.claimed).length;
  const completedQuestsCount = quests.filter((q) => q.completed).length;
  const displayDay = loginStatus.canClaimToday ? loginStatus.activeDay : loginStatus.completedDays;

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
      aria-label="Daily quests and login rewards"
    >
      <div className="flex max-h-[96dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 sm:gap-3 border-b border-slate-800 px-3.5 py-1.5 sm:px-5 sm:py-2.5 short:py-1.5">
          <div className="flex items-center gap-2 sm:gap-4 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl short:text-lg font-extrabold tracking-wide text-white whitespace-nowrap">
              {tab === 'quests' ? 'Daily Quests' : 'Daily Rewards'}
            </h2>
            <div className="flex items-center gap-1 rounded-lg bg-slate-950 p-1">
              <button
                type="button"
                onClick={() => setTab('quests')}
                className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                  tab === 'quests'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Target className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Quests{readyQuestsCount > 0 ? ` (${readyQuestsCount})` : ''}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setTab('login')}
                className={`flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-2.5 sm:px-3 py-1 sm:py-1.5 text-xs sm:text-sm font-semibold transition-colors ${
                  tab === 'login'
                    ? 'bg-amber-500 text-slate-950'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                <Gift className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Login{loginStatus.canClaimToday ? ' · Ready' : ''}
                </span>
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {save.freeParts > 0 && (
              <div className="hidden min-[540px]:flex items-center gap-1 font-mono text-xs sm:text-sm font-bold text-emerald-300 tabular-nums whitespace-nowrap">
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
              aria-label="Close daily modal"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-1.5 sm:px-5 sm:py-3">
          {tab === 'quests' ? (
            <div className="space-y-1.5 sm:space-y-2">
              {quests.map((q) => {
                const canClaim = q.completed && !q.claimed;
                return (
                  <div
                    key={q.spec.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-1.5 sm:px-4 sm:py-2.5 ${
                      canClaim
                        ? 'border-emerald-400/70 bg-emerald-950/30'
                        : q.claimed
                        ? 'border-slate-800 bg-slate-950/45 opacity-80'
                        : 'border-slate-800 bg-slate-950/65'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                        <span className="text-xs sm:text-sm font-bold text-white">{q.spec.title}</span>
                        <span className="text-[11px] text-slate-400">
                          {q.spec.category}
                        </span>
                        <span aria-hidden="true" className="text-xs text-slate-600">·</span>
                        <span className="font-mono text-xs font-semibold text-amber-300 tabular-nums">
                          {q.progress}{q.spec.unit} / {q.spec.target}{q.spec.unit}
                        </span>
                      </div>
                      <p className="text-[11px] sm:text-xs text-slate-400 truncate leading-snug">
                        {q.spec.description}
                      </p>
                      <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full transition-all duration-200 ${
                            q.completed ? 'bg-emerald-400' : 'bg-amber-400'
                          }`}
                          style={{ width: `${Math.round(q.ratio * 100)}%` }}
                        />
                      </div>
                    </div>

                    {q.claimed ? (
                      <div className="flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg border border-emerald-500/30 bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-300">
                        <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>Claimed</span>
                      </div>
                    ) : canClaim ? (
                      <button
                        type="button"
                        onClick={() => onClaimQuest(q.spec.id)}
                        className="whitespace-nowrap shrink-0 rounded-lg bg-emerald-500 px-3.5 py-1.5 sm:py-2 font-mono text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300"
                      >
                        Claim +{q.spec.rewardCoins}
                      </button>
                    ) : (
                      <div className="whitespace-nowrap shrink-0 rounded-lg border border-slate-800 bg-slate-900 px-3 py-1.5 font-mono text-xs font-bold text-amber-300 tabular-nums">
                        +{q.spec.rewardCoins} coins
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 min-[420px]:grid-cols-4 sm:grid-cols-7 gap-2">
              {DAILY_REWARDS.map((reward) => {
                const isClaimed = loginStatus.canClaimToday
                  ? reward.day < loginStatus.activeDay
                  : reward.day <= loginStatus.completedDays;
                const isToday = loginStatus.canClaimToday && reward.day === loginStatus.activeDay;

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
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-t border-slate-800 px-3.5 py-1.5 sm:px-5 sm:py-2.5 short:py-1.5">
          {tab === 'quests' ? (
            <>
              <div className="min-w-0 flex-1 text-xs sm:text-sm">
                {justClaimedQuest ? (
                  <p className="font-semibold text-emerald-300">
                    Quest reward claimed: +{justClaimedQuest.rewardCoins} bonus coins for {justClaimedQuest.title}.
                  </p>
                ) : (
                  <p className="text-slate-400">
                    {completedQuestsCount}/3 completed today · Resets daily at midnight.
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
                <button
                  type="button"
                  onClick={onStartDrive}
                  className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                >
                  Drive Now
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1 text-xs sm:text-sm">
                {justClaimedLogin ? (
                  <p className="font-semibold text-emerald-300">
                    Claimed Day {justClaimedLogin.day}: +{justClaimedLogin.coins} coins
                    {justClaimedLogin.freeParts > 0
                      ? ` and +${justClaimedLogin.freeParts} free vehicle ${justClaimedLogin.freeParts === 1 ? 'part' : 'parts'}`
                      : ''}
                    .
                  </p>
                ) : loginStatus.canClaimToday ? (
                  <p className="text-slate-300">
                    {loginStatus.streakBroken
                      ? 'Streak reset after a missed day — Day 1 reward is ready.'
                      : `Day ${displayDay} ready: +${loginStatus.todayReward.coins} coins${
                          loginStatus.todayReward.freeParts > 0
                            ? ` and +${loginStatus.todayReward.freeParts} free ${
                                loginStatus.todayReward.freeParts === 1 ? 'part' : 'parts'
                              }`
                            : ''
                        }.`}
                  </p>
                ) : (
                  <p className="text-slate-400">
                    Day {displayDay} collected. Return tomorrow for Day {loginStatus.activeDay}.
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

                {loginStatus.canClaimToday ? (
                  <button
                    type="button"
                    onClick={onClaimLogin}
                    className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    Claim Day {loginStatus.activeDay}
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
            </>
          )}
        </div>
      </div>
    </div>
  );
};
