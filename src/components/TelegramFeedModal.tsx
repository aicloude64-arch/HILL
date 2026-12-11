import React, { useState } from 'react';
import { ExternalLink, Ghost, Send, Trophy, User, X } from 'lucide-react';
import { STAGE_ORDER, STAGES, VEHICLES } from '../game/catalog';
import { loadGhost } from '../game/ghost';
import { sanitizeDriverName } from '../game/storage';
import {
  ScoreSubmissionResult,
  TelegramRelayStatus,
} from '../game/telegramLeaderboard';
import { StageId, VehicleId } from '../game/types';

interface TelegramFeedModalProps {
  initialStageId: StageId;
  driverName: string;
  telegramAutoPost: boolean;
  ghostEnabled: boolean;
  selectedVehicle: VehicleId;
  localBestDistances: Record<StageId, number>;
  relayStatus: TelegramRelayStatus;
  onChangeDriverName: (name: string) => void;
  onToggleAutoPost: () => void;
  onToggleGhost: () => void;
  onPostBestScore: (stageId: StageId) => Promise<ScoreSubmissionResult>;
  onClose: () => void;
  onStartDrive: (stageId: StageId) => void;
}

export const TelegramFeedModal: React.FC<TelegramFeedModalProps> = ({
  initialStageId,
  driverName,
  telegramAutoPost,
  ghostEnabled,
  selectedVehicle,
  localBestDistances,
  relayStatus,
  onChangeDriverName,
  onToggleAutoPost,
  onToggleGhost,
  onPostBestScore,
  onClose,
  onStartDrive,
}) => {
  const [stageId, setStageId] = useState<StageId>(initialStageId);
  const [draftName, setDraftName] = useState<string>(driverName);
  const [postingStage, setPostingStage] = useState<StageId | null>(null);
  const [postFeedback, setPostFeedback] = useState<ScoreSubmissionResult | null>(null);

  const stageGhost = loadGhost(stageId);
  const localBest = localBestDistances[stageId] ?? 0;

  const commitName = (val: string) => {
    const clean = sanitizeDriverName(val, driverName);
    setDraftName(clean);
    if (clean !== driverName) {
      onChangeDriverName(clean);
    }
  };

  const handleShareStage = async (targetStage: StageId) => {
    commitName(draftName);
    setPostingStage(targetStage);
    setPostFeedback(null);
    const res = await onPostBestScore(targetStage);
    setPostFeedback(res);
    setPostingStage(null);
  };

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
      aria-label="Public Telegram score channel and driver records"
    >
      <div className="flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5 sm:px-5 sm:py-3">
          <div className="flex items-center gap-2 min-w-0">
            <Send className="h-5 w-5 text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-2xl font-extrabold tracking-wide text-white whitespace-nowrap">
              Public Score Channel
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close score channel"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Driver Name + Public Channel Bar */}
        <div className="grid grid-cols-1 gap-2 border-b border-slate-800 bg-slate-950/70 px-4 py-2.5 sm:grid-cols-[1.25fr_1fr] sm:items-center sm:px-5">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0 flex-1">
              <User className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <label
                  htmlFor="driver-callsign-input"
                  className="block text-[11px] font-semibold text-slate-400"
                >
                  Driver Name on Telegram
                </label>
                <input
                  id="driver-callsign-input"
                  type="text"
                  maxLength={24}
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onBlur={(e) => commitName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      commitName((e.target as HTMLInputElement).value);
                      (e.target as HTMLInputElement).blur();
                    }
                  }}
                  placeholder="Trail Driver"
                  className="mt-0.5 w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-xs sm:text-sm font-bold text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleAutoPost}
              className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-bold transition-colors ${
                telegramAutoPost
                  ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900'
                  : 'border-slate-700 bg-slate-950 text-slate-400 hover:bg-slate-800'
              }`}
            >
              {telegramAutoPost ? 'Auto-Post On' : 'Auto-Post Off'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900/90 px-3 py-2">
            <div className="flex items-center gap-2 min-w-0">
              <Ghost
                className={`h-4 w-4 shrink-0 ${ghostEnabled ? 'text-sky-400' : 'text-slate-500'}`}
                aria-hidden="true"
              />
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

        {/* Public Telegram Channel Link Banner */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-sky-950/30 px-4 py-2.5 sm:px-5">
          <div className="min-w-0 flex-1">
            <div className="text-xs sm:text-sm font-bold text-sky-200">
              Everyone shares scores in the Public Telegram Channel
            </div>
            <div className="text-[11px] text-slate-400">
              {relayStatus.configured
                ? 'Live Telegram relay active — new best distances automatically post for all players.'
                : 'Personal records always save locally; scores post live once Telegram relay is configured.'}
            </div>
          </div>

          {relayStatus.channelUrl && (
            <a
              href={relayStatus.channelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-sky-400"
            >
              <span>Open Telegram Channel</span>
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          )}
        </div>

        {/* Stage Selector Pills */}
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

        {/* Local Stage Records & Share Controls */}
        <div className="flex-1 overflow-y-auto px-4 py-3 sm:px-5">
          {postFeedback && (
            <div
              className={`mb-2.5 rounded-xl border px-3 py-2 text-xs font-semibold ${
                postFeedback.ok
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
              }`}
            >
              {postFeedback.message}
            </div>
          )}

          <div className="mb-3 rounded-xl border border-amber-500/40 bg-slate-950/70 p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
                <Trophy className="h-5 w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold text-slate-400">
                  {STAGES[stageId].name} · Personal Best
                </div>
                <div className="font-display text-2xl font-extrabold text-white tabular-nums leading-tight">
                  {localBest > 0 ? `${localBest.toLocaleString()}m` : 'No distance recorded yet'}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={localBest < 10 || postingStage === stageId}
              onClick={() => void handleShareStage(stageId)}
              className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-400/60 bg-sky-950/70 px-3 py-2 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-45"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {postingStage === stageId ? 'Posting...' : 'Post Best to Channel'}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {STAGE_ORDER.map((sid) => {
              const best = localBestDistances[sid] ?? 0;
              const ghost = loadGhost(sid);
              const isSelected = sid === stageId;
              return (
                <div
                  key={sid}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 ${
                    isSelected
                      ? 'border-sky-400/60 bg-sky-950/25'
                      : 'border-slate-800 bg-slate-950/50'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-bold text-white">
                      {STAGES[sid].name}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">
                      {ghost
                        ? `Ghost: ${VEHICLES[ghost.vehicleId].name}`
                        : `Active: ${VEHICLES[selectedVehicle].name}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-extrabold text-amber-300 tabular-nums">
                      {best.toLocaleString()}m
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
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
