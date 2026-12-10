import React, { useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import { Cloud, Ghost, Globe, LogIn, LogOut, RefreshCw, Trophy, X } from 'lucide-react';
import { STAGE_ORDER, STAGES, VEHICLES } from '../game/catalog';
import { fetchStageLeaderboard, LeaderboardEntry } from '../game/cloudSync';
import { loadGhost } from '../game/ghost';
import { StageId } from '../game/types';

interface LeaderboardModalProps {
  initialStageId: StageId;
  user: User | null;
  authBusy: boolean;
  syncStatus: string | null;
  ghostEnabled: boolean;
  localBestDistances: Record<StageId, number>;
  onSignIn: () => void;
  onSignOut: () => void;
  onSyncNow: () => void;
  onToggleGhost: () => void;
  onClose: () => void;
  onStartDrive: (stageId: StageId) => void;
}

export const LeaderboardModal: React.FC<LeaderboardModalProps> = ({
  initialStageId,
  user,
  authBusy,
  syncStatus,
  ghostEnabled,
  localBestDistances,
  onSignIn,
  onSignOut,
  onSyncNow,
  onToggleGhost,
  onClose,
  onStartDrive,
}) => {
  const [stageId, setStageId] = useState<StageId>(initialStageId);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const stageGhost = loadGhost(stageId);
  const localBest = localBestDistances[stageId] ?? 0;

  const loadBoard = async (targetStage: StageId) => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const list = await fetchStageLeaderboard(targetStage, 25);
      setEntries(list);
    } catch {
      setErrorMsg('Could not load online rankings right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadBoard(stageId);
  }, [stageId]);

  const myIndex = user ? entries.findIndex((e) => e.uid === user.uid) : -1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-2 sm:p-4"
      style={{
        paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
        paddingTop: 'max(0.5rem, env(safe-area-inset-top))',
        paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Global leaderboard and cloud sync"
    >
      <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Globe className="h-5 w-5 text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
              Leaderboard & Cloud
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Cloud Save & Ghost Bar */}
        <div className="grid grid-cols-1 gap-2 border-b border-slate-800 bg-slate-950/70 px-4 py-2.5 sm:grid-cols-[1.2fr_1fr] sm:items-center sm:px-5">
          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Cloud
                className={`h-4 w-4 shrink-0 ${user ? 'text-emerald-400' : 'text-slate-400'}`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="truncate text-xs sm:text-sm font-bold text-white">
                  {user ? user.displayName || 'Trail Driver' : 'Cloud Save Offline'}
                </div>
                <div className="truncate text-[11px] text-slate-400">
                  {syncStatus
                    ? syncStatus
                    : user
                    ? 'Progress synced across devices'
                    : 'Sign in with Google to save & rank'}
                </div>
              </div>
            </div>

            {user ? (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onSyncNow}
                  disabled={authBusy}
                  aria-label="Sync cloud save"
                  className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${authBusy ? 'animate-spin' : ''}`} />
                  <span>Sync</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  disabled={authBusy}
                  aria-label="Sign out"
                  className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800 hover:text-white"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden min-[460px]:inline">Sign Out</span>
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignIn}
                disabled={authBusy}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 disabled:opacity-60"
              >
                <LogIn className="h-3.5 w-3.5" />
                <span>{authBusy ? 'Signing In...' : 'Google Sign In'}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Ghost className={`h-4 w-4 shrink-0 ${ghostEnabled ? 'text-sky-400' : 'text-slate-500'}`} />
              <div className="min-w-0">
                <div className="text-xs sm:text-sm font-bold text-white whitespace-nowrap">
                  Ghost Replay
                </div>
                <div className="truncate font-mono text-[11px] text-slate-400 tabular-nums">
                  {stageGhost
                    ? `Best ${stageGhost.distance}m (${VEHICLES[stageGhost.vehicleId].name})`
                    : `Drive ${STAGES[stageId].name} to record`}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleGhost}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                ghostEnabled
                  ? 'border-sky-400 bg-sky-950/70 text-sky-200 hover:bg-sky-900'
                  : 'border-slate-700 bg-slate-950 text-slate-400 hover:bg-slate-800'
              }`}
            >
              {ghostEnabled ? 'Ghost On' : 'Ghost Off'}
            </button>
          </div>
        </div>

        {/* Stage Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto border-b border-slate-800 bg-slate-950/40 px-4 py-2 sm:px-5">
          {STAGE_ORDER.map((sid) => {
            const active = stageId === sid;
            return (
              <button
                key={sid}
                type="button"
                onClick={() => setStageId(sid)}
                className={`whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                  active
                    ? 'border-amber-400 bg-amber-500 text-slate-950'
                    : 'border-slate-800 bg-slate-950 text-slate-300 hover:border-slate-600 hover:text-white'
                }`}
              >
                {STAGES[sid].name}
              </button>
            );
          })}
        </div>

        {/* Standings Table */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
            <span>
              Your Local Best:{' '}
              <strong className="font-mono text-white tabular-nums">{localBest}m</strong>
              {myIndex >= 0 && (
                <span className="ml-2 text-sky-300 tabular-nums">· World Rank #{myIndex + 1}</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => void loadBoard(stageId)}
              className="flex items-center gap-1 text-xs font-semibold text-slate-300 hover:text-white"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>

          {loading ? (
            <div className="py-10 text-center text-sm text-slate-400">Loading world records...</div>
          ) : errorMsg ? (
            <div className="rounded-xl border border-red-900/60 bg-red-950/30 p-4 text-center text-sm text-red-300">
              {errorMsg}
            </div>
          ) : entries.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/50 p-6 text-center text-sm text-slate-400">
              No online records yet for {STAGES[stageId].name}. Sign in and set the first world best!
            </div>
          ) : (
            <div className="space-y-1.5">
              {entries.map((row, idx) => {
                const isSelf = user && row.uid === user.uid;
                const rankColor =
                  idx === 0
                    ? 'text-amber-300'
                    : idx === 1
                    ? 'text-slate-200'
                    : idx === 2
                    ? 'text-orange-300'
                    : 'text-slate-400';

                return (
                  <div
                    key={row.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 ${
                      isSelf
                        ? 'border-sky-400/70 bg-sky-950/40'
                        : 'border-slate-800 bg-slate-950/60'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`flex w-7 items-center justify-center font-mono text-sm font-extrabold tabular-nums ${rankColor}`}
                      >
                        {idx < 3 ? <Trophy className="h-4 w-4" aria-hidden="true" /> : `#${idx + 1}`}
                      </span>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-bold text-white">
                          {row.displayName}
                          {isSelf && (
                            <span className="ml-1.5 text-xs font-semibold text-sky-300">(You)</span>
                          )}
                        </div>
                        <div className="text-xs text-slate-400">
                          {VEHICLES[row.vehicleId]?.name ?? row.vehicleId}
                        </div>
                      </div>
                    </div>

                    <div className="font-mono text-sm sm:text-base font-extrabold text-amber-300 tabular-nums shrink-0">
                      {row.distance.toLocaleString()}m
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 border-t border-slate-800 px-4 py-2.5 sm:px-5">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-lg border border-slate-700 px-4 py-2 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onStartDrive(stageId)}
            className="whitespace-nowrap rounded-lg bg-amber-500 px-4 py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            Race {STAGES[stageId].name}
          </button>
        </div>
      </div>
    </div>
  );
};
