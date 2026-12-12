import React from 'react';
import { Send, SlidersHorizontal, Trophy } from 'lucide-react';
import { STAGES, VEHICLES } from '../game/catalog';
import {
  buildTelegramShareUrl,
  copyScoreSummary,
  ScoreSubmissionResult,
} from '../game/telegramLeaderboard';
import {
  AchievementSpec,
  DailyQuestSpec,
  GameState,
  RunSummary,
  StageId,
  VehicleId,
} from '../game/types';

interface EndModalProps {
  mode: Extract<GameState, 'PAUSED' | 'GAME_OVER'>;
  summary: RunSummary | null;
  stageId: StageId;
  vehicleId: VehicleId;
  driverName: string;
  isTouchDevice: boolean;
  readyQuestsCount: number;
  completedQuests: DailyQuestSpec[];
  readyTrophiesCount: number;
  unlockedTrophies: AchievementSpec[];
  relayEndpointAvailable: boolean;
  channelUrl: string | null;
  onResume: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onOpenQuests: () => void;
  onOpenTrophies: () => void;
  onOpenChannel: () => void;
  onPostRunScore: () => void;
  postingScore: boolean;
  scorePostResult: ScoreSubmissionResult | null;
  onOpenAudio: () => void;
  onBackToTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  mode,
  summary,
  stageId,
  vehicleId,
  driverName,
  isTouchDevice,
  readyQuestsCount,
  completedQuests,
  readyTrophiesCount,
  unlockedTrophies,
  relayEndpointAvailable,
  channelUrl,
  onResume,
  onRestart,
  onOpenGarage,
  onOpenQuests,
  onOpenTrophies,
  onOpenChannel,
  onPostRunScore,
  postingScore,
  scorePostResult,
  onOpenAudio,
  onBackToTitle,
}) => {
  const isGameOver = mode === 'GAME_OVER' && summary !== null;
  const sharePayload = summary
    ? {
        driverName,
        stageId: summary.stageId,
        vehicleId: summary.vehicleId,
        distance: summary.distance,
        flips: summary.flips,
        maxCombo: summary.maxCombo,
        isNewRecord: summary.isNewRecord,
      }
    : null;
  const telegramShareUrl = sharePayload ? buildTelegramShareUrl(sharePayload, channelUrl) : '#';

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-2 sm:p-4 short:p-1.5"
      style={{
        paddingLeft: 'max(0.5rem, var(--safe-left))',
        paddingRight: 'max(0.5rem, var(--safe-right))',
        paddingTop: 'max(0.5rem, var(--safe-top))',
        paddingBottom: 'max(0.5rem, var(--safe-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label={isGameOver ? 'Run summary' : 'Game paused'}
    >
      <div
        className={`w-full max-h-[92dvh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-3.5 sm:p-5 short:p-3 text-slate-100 shadow-2xl ${
          isGameOver ? 'max-w-xl' : 'max-w-md'
        }`}
      >
        {isGameOver ? (
          <div className="grid grid-cols-1 gap-3.5 min-[540px]:grid-cols-[1.2fr_0.95fr] min-[540px]:items-center min-[540px]:gap-5 short:gap-3">
            <div>
              <div className="flex items-baseline justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {STAGES[summary.stageId].name} · {VEHICLES[summary.vehicleId].name}
                  </p>
                  <h2 className="mt-0.5 font-display text-2xl sm:text-3xl short:text-2xl font-extrabold tracking-wide text-white leading-none">
                    {summary.reason === 'NECK_FLIP' ? 'Driver Down' : 'Out of Fuel'}
                  </h2>
                </div>
                {summary.isNewRecord && (
                  <span className="font-mono text-xs font-bold text-amber-300 shrink-0">
                    NEW RECORD
                  </span>
                )}
              </div>

              <div className="mt-2.5 flex items-baseline justify-between border-y border-slate-800 py-2 short:mt-2 short:py-1.5">
                <div>
                  <div className="text-[11px] font-medium text-slate-400">Distance Reached</div>
                  <div className="font-display text-3xl sm:text-4xl short:text-3xl font-extrabold text-white leading-none tabular-nums">
                    {summary.distance}m
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[11px] font-medium text-slate-400">Stage Best</div>
                  <div className="font-mono text-sm sm:text-base font-bold text-slate-200 tabular-nums">
                    {summary.bestDistance}m
                  </div>
                </div>
              </div>

              <div className="mt-2 space-y-1 text-xs sm:text-sm short:text-xs">
                <div className="flex items-center justify-between text-slate-300">
                  <span>Coins Collected</span>
                  <span className="font-mono tabular-nums">+{summary.pickupCoins.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between gap-2 text-slate-300">
                  <span className="truncate">
                    Stunts ({summary.flips} Flips · {summary.airtimeDistance}m Air
                    {summary.maxCombo > 1 ? ` · Max ${summary.maxCombo}x` : ''})
                  </span>
                  <span className="font-mono tabular-nums shrink-0">+{summary.stuntCoins.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Distance Milestones</span>
                  <span className="font-mono tabular-nums">+{summary.milestoneCoins.toLocaleString()}</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-1.5 text-sm font-bold text-amber-300">
                  <span>Total Earned</span>
                  <span className="font-mono tabular-nums">+{summary.totalEarned.toLocaleString()} coins</span>
                </div>
                {completedQuests.length > 0 && (
                  <p className="text-xs font-semibold text-emerald-300 truncate">
                    Quest Complete: {completedQuests.map((q) => q.title).join(', ')}
                  </p>
                )}
                {unlockedTrophies.length > 0 && (
                  <p className="text-xs font-semibold text-amber-300 truncate">
                    Trophy Unlocked: {unlockedTrophies.map((t) => t.title).join(', ')}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-col gap-1.5 sm:gap-2 short:gap-1.5">
              <button
                type="button"
                onClick={onRestart}
                className="w-full whitespace-nowrap rounded-xl bg-amber-500 px-4 py-2 sm:py-2.5 short:py-1.5 text-sm sm:text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Drive Again
              </button>
              {readyQuestsCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenQuests}
                  className="w-full whitespace-nowrap rounded-xl border border-emerald-400 bg-emerald-950/70 px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-emerald-200 transition-colors hover:bg-emerald-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                >
                  Daily Quests · {readyQuestsCount} Ready
                </button>
              )}
              {readyTrophiesCount > 0 && (
                <button
                  type="button"
                  onClick={onOpenTrophies}
                  className="w-full whitespace-nowrap rounded-xl border border-amber-400 bg-amber-950/60 px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-bold text-amber-200 transition-colors hover:bg-amber-900/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Trophy Room · {readyTrophiesCount} Ready
                </button>
              )}
              {summary.distance >= 10 && (
                relayEndpointAvailable ? (
                  <button
                    type="button"
                    disabled={postingScore || Boolean(scorePostResult?.ok)}
                    onClick={onPostRunScore}
                    className={`flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 ${
                      scorePostResult?.ok
                        ? 'border-emerald-500/60 bg-emerald-950/50 text-emerald-200'
                        : 'border-sky-500/50 bg-sky-950/50 text-sky-200 hover:bg-sky-900/60 disabled:opacity-60'
                    }`}
                  >
                    <Send className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>
                      {postingScore
                        ? 'Posting to Channel...'
                        : scorePostResult?.ok
                        ? 'Posted to Channel!'
                        : 'Post Score to Channel'}
                    </span>
                  </button>
                ) : (
                  <a
                    href={telegramShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      if (sharePayload) void copyScoreSummary(sharePayload, channelUrl);
                    }}
                    className="flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-sky-500/50 bg-sky-950/50 px-3.5 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-sky-200 transition-colors hover:bg-sky-900/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
                  >
                    <Send className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                    <span>Share via Telegram</span>
                  </a>
                )
              )}
              {scorePostResult && !scorePostResult.ok && (
                <p className="text-center text-[11px] font-medium text-amber-300">
                  {scorePostResult.message}
                </p>
              )}
              <button
                type="button"
                onClick={onOpenChannel}
                className="w-full whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-1.5 sm:py-2 text-xs font-semibold text-sky-300 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                Public Channel & Records
              </button>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-1">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="w-full whitespace-nowrap rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Garage & Upgrades
                </button>
                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="w-full whitespace-nowrap rounded-xl border border-slate-700 px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Title Menu
                </button>
              </div>
            </div>
          </div>
        ) : (
          <>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-400">
                  {STAGES[stageId].name} · {VEHICLES[vehicleId].name}
                </p>
                <h2 className="mt-0.5 font-display text-3xl font-extrabold tracking-wide text-white leading-none">
                  Paused
                </h2>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onOpenTrophies}
                  aria-label="Trophy room"
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <Trophy className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>Trophies</span>
                </button>
                <button
                  type="button"
                  onClick={onOpenAudio}
                  aria-label="Audio settings"
                  className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <SlidersHorizontal className="h-4 w-4 text-amber-400" aria-hidden="true" />
                  <span>Audio</span>
                </button>
              </div>
            </div>
            <p className="mt-1.5 text-xs sm:text-sm text-slate-400">
              {isTouchDevice
                ? 'Tap Resume to jump straight back behind the wheel.'
                : 'Press Esc or P to jump straight back behind the wheel.'}
            </p>

            <div className="mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onResume}
                className="w-full whitespace-nowrap rounded-xl bg-amber-500 px-5 py-2.5 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full whitespace-nowrap rounded-xl border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                Restart Run
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="whitespace-nowrap rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Garage
                </button>
                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="whitespace-nowrap rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Title Menu
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
