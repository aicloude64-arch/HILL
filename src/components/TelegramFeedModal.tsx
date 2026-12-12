import React, { useState } from 'react';
import { Copy, ExternalLink, Ghost, Send, Trophy, User, X } from 'lucide-react';
import { STAGE_ORDER, STAGES, VEHICLES } from '../game/catalog';
import { loadGhost } from '../game/ghost';
import { sanitizeDriverName } from '../game/storage';
import {
  buildTelegramShareUrl,
  copyScoreSummary,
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
  const cleanDriver = sanitizeDriverName(draftName, driverName);
  const sharePayload = {
    driverName: cleanDriver,
    stageId,
    vehicleId: stageGhost?.vehicleId ?? selectedVehicle,
    distance: localBest,
    flips: 0,
    maxCombo: 1,
    isNewRecord: true,
  };
  const telegramShareUrl = buildTelegramShareUrl(sharePayload, relayStatus.channelUrl);

  const commitName = (val: string) => {
    const clean = sanitizeDriverName(val, driverName);
    setDraftName(clean);
    if (clean !== driverName) {
      onChangeDriverName(clean);
    }
  };

  const handlePostBest = async (targetStage: StageId) => {
    const clean = sanitizeDriverName(draftName, driverName);
    commitName(clean);
    setPostingStage(targetStage);
    setPostFeedback(null);
    const res = await onPostBestScore(targetStage);
    setPostFeedback(res);
    setPostingStage(null);
  };

  const handleCopyCard = async () => {
    commitName(draftName);
    const copied = await copyScoreSummary(sharePayload, relayStatus.channelUrl);
    setPostFeedback({
      ok: copied,
      message: copied
        ? 'Score card copied to clipboard!'
        : 'Tap Share via Telegram to send your score.',
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-2 sm:p-4 short:p-1.5"
      style={{
        paddingLeft: 'max(0.5rem, var(--safe-left))',
        paddingRight: 'max(0.5rem, var(--safe-right))',
        paddingTop: 'max(0.5rem, var(--safe-top))',
        paddingBottom: 'max(0.5rem, var(--safe-bottom))',
      }}
      role="dialog"
      aria-modal="true"
      aria-label="Public Telegram score channel and driver records"
    >
      <div className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Pinned Slim Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-3.5 py-2 sm:px-5 sm:py-2.5 short:py-1.5">
          <div className="flex items-center gap-2 min-w-0">
            <Send className="h-4 w-4 sm:h-5 sm:w-5 text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="font-display text-lg sm:text-2xl short:text-lg font-extrabold tracking-wide text-white whitespace-nowrap truncate">
              Public Score Channel
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close score channel"
            className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Unified Scrollable Body — compact & non-duplicated for Tablet and Phone Landscape */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 py-2 sm:px-5 sm:py-3 short:py-1.5 space-y-2 short:space-y-1.5">
          {/* Row 1: Driver Name + Ghost Replay side-by-side from 520px+ (including phone landscape) */}
          <div className="grid grid-cols-1 gap-2 short:gap-1.5 min-[520px]:grid-cols-[1.2fr_1fr] min-[520px]:items-stretch">
            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 sm:px-3 sm:py-2 short:py-1">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <User className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <label
                    htmlFor="driver-callsign-input"
                    className="block text-[10px] sm:text-[11px] font-semibold text-slate-400 leading-none"
                  >
                    Driver Name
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
                    className="mt-1 short:mt-0.5 w-full rounded-md border border-slate-700 bg-slate-900 px-2 py-1 short:py-0.5 text-xs sm:text-sm short:text-xs font-bold text-white placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                  />
                </div>
              </div>

              {relayStatus.relayEndpointAvailable && (
                <button
                  type="button"
                  onClick={onToggleAutoPost}
                  className={`shrink-0 whitespace-nowrap rounded-lg border px-2 py-1 text-[11px] sm:text-xs font-bold transition-colors ${
                    telegramAutoPost
                      ? 'border-emerald-400 bg-emerald-950/70 text-emerald-200 hover:bg-emerald-900'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
                  }`}
                >
                  {telegramAutoPost ? 'Auto-Post On' : 'Auto-Post Off'}
                </button>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/75 px-2.5 py-1.5 sm:px-3 sm:py-2 short:py-1">
              <div className="flex items-center gap-2 min-w-0">
                <Ghost
                  className={`h-4 w-4 shrink-0 ${ghostEnabled ? 'text-sky-400' : 'text-slate-500'}`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm short:text-xs font-bold text-white whitespace-nowrap leading-tight">
                    Ghost Replay
                  </div>
                  <div className="truncate font-mono text-[11px] short:text-[10px] text-slate-400 tabular-nums">
                    {stageGhost
                      ? `Best ${stageGhost.distance}m (${VEHICLES[stageGhost.vehicleId].name})`
                      : `Drive ${STAGES[stageId].name} to record`}
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={onToggleGhost}
                className={`shrink-0 whitespace-nowrap rounded-lg border px-2.5 py-1 text-[11px] sm:text-xs font-bold transition-colors ${
                  ghostEnabled
                    ? 'border-sky-400 bg-sky-950/70 text-sky-200 hover:bg-sky-900'
                    : 'border-slate-700 bg-slate-900 text-slate-400 hover:bg-slate-800'
                }`}
              >
                {ghostEnabled ? 'Ghost On' : 'Ghost Off'}
              </button>
            </div>
          </div>

          {/* Row 2: Telegram Channel Status & Direct Link */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-950/30 px-3 py-1.5 sm:px-4 sm:py-2 short:py-1">
            <div className="min-w-0 flex-1">
              <div className="text-xs sm:text-sm short:text-xs font-bold text-sky-200">
                Public Telegram Score Channel
              </div>
              <div className="text-[11px] short:text-[10px] text-slate-300 leading-snug">
                {relayStatus.relayEndpointAvailable && relayStatus.configured
                  ? 'Live bot relay active — new best distances automatically post to the channel.'
                  : 'APK bot relay is offline — share your score via Telegram or open the channel below.'}
              </div>
            </div>

            {relayStatus.channelUrl && (
              <a
                href={relayStatus.channelUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-500 px-3 py-1.5 short:py-1 text-xs font-extrabold text-slate-950 transition-colors hover:bg-sky-400"
              >
                <span>Open Telegram Channel</span>
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
            )}
          </div>

          {postFeedback && (
            <div
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                postFeedback.ok
                  ? 'border-emerald-500/50 bg-emerald-950/40 text-emerald-200'
                  : 'border-amber-500/40 bg-amber-950/30 text-amber-200'
              }`}
            >
              {postFeedback.message}
            </div>
          )}

          {/* Row 3: Selected Stage Personal Best & Post / Telegram Share */}
          <div className="rounded-xl border border-amber-500/40 bg-slate-950/75 px-3 py-2 sm:px-4 sm:py-2.5 short:py-1.5 flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="flex h-8 w-8 sm:h-10 sm:w-10 short:h-7 short:w-7 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
                <Trophy className="h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] sm:text-xs short:text-[10px] font-semibold text-slate-400">
                  {STAGES[stageId].name} · Personal Best
                </div>
                <div className="font-display text-xl sm:text-2xl short:text-lg font-extrabold text-white tabular-nums leading-tight">
                  {localBest > 0 ? `${localBest.toLocaleString()}m` : 'No distance recorded yet'}
                </div>
              </div>
            </div>

            {relayStatus.relayEndpointAvailable ? (
              <button
                type="button"
                disabled={localBest < 10 || postingStage === stageId}
                onClick={() => void handlePostBest(stageId)}
                className="flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-sky-400/60 bg-sky-950/70 px-3 py-1.5 sm:py-2 short:py-1 text-xs font-bold text-sky-200 transition-colors hover:bg-sky-900 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Send className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{postingStage === stageId ? 'Posting...' : 'Post Best to Channel'}</span>
              </button>
            ) : (
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                {localBest >= 10 ? (
                  <a
                    href={telegramShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => {
                      void copyScoreSummary(sharePayload, relayStatus.channelUrl);
                    }}
                    className="flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-sky-500 px-3 py-1.5 short:py-1 text-xs font-extrabold text-slate-950 transition-colors hover:bg-sky-400"
                  >
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Share via Telegram</span>
                  </a>
                ) : (
                  <span className="text-[11px] font-medium text-slate-400">
                    Drive 10m+ to share
                  </span>
                )}
                {localBest >= 10 && (
                  <button
                    type="button"
                    onClick={() => void handleCopyCard()}
                    aria-label="Copy score card"
                    className="flex items-center gap-1 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 short:py-1 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                  >
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Copy</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Row 4: Single Unified Stage Selector & Records Grid (no duplicate chip bar!) */}
          <div className="grid grid-cols-2 min-[520px]:grid-cols-3 gap-1.5 sm:gap-2">
            {STAGE_ORDER.map((sid) => {
              const best = localBestDistances[sid] ?? 0;
              const ghost = loadGhost(sid);
              const isSelected = sid === stageId;
              return (
                <button
                  key={sid}
                  type="button"
                  onClick={() => {
                    setStageId(sid);
                    setPostFeedback(null);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 sm:px-3 sm:py-2 short:py-1 text-left transition-colors ${
                    isSelected
                      ? 'border-amber-400 bg-amber-500/15'
                      : 'border-slate-800 bg-slate-950/60 hover:border-slate-600'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`truncate text-xs sm:text-sm short:text-xs font-bold ${
                        isSelected ? 'text-amber-300' : 'text-white'
                      }`}
                    >
                      {STAGES[sid].name}
                    </div>
                    <div className="truncate text-[10px] sm:text-[11px] short:hidden text-slate-400">
                      {ghost
                        ? `Ghost: ${VEHICLES[ghost.vehicleId].name}`
                        : `Active: ${VEHICLES[selectedVehicle].name}`}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs sm:text-sm short:text-xs font-extrabold text-amber-300 tabular-nums">
                      {best.toLocaleString()}m
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pinned Slim Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 px-3.5 py-2 sm:px-5 sm:py-2.5 short:py-1.5">
          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap rounded-lg border border-slate-700 px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
          >
            Back
          </button>
          <button
            type="button"
            onClick={() => onStartDrive(stageId)}
            className="whitespace-nowrap rounded-lg bg-amber-500 px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400"
          >
            Race {STAGES[stageId].name}
          </button>
        </div>
      </div>
    </div>
  );
};
