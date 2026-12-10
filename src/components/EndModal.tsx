import React from 'react';
import { STAGES, VEHICLES } from '../game/catalog';
import { GameState, RunSummary, StageId, VehicleId } from '../game/types';

interface EndModalProps {
  mode: Extract<GameState, 'PAUSED' | 'GAME_OVER'>;
  summary: RunSummary | null;
  stageId: StageId;
  vehicleId: VehicleId;
  isTouchDevice: boolean;
  onResume: () => void;
  onRestart: () => void;
  onOpenGarage: () => void;
  onBackToTitle: () => void;
}

export const EndModal: React.FC<EndModalProps> = ({
  mode,
  summary,
  stageId,
  vehicleId,
  isTouchDevice,
  onResume,
  onRestart,
  onOpenGarage,
  onBackToTitle,
}) => {
  const isGameOver = mode === 'GAME_OVER' && summary !== null;

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-950/75 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isGameOver ? 'Run summary' : 'Game paused'}
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100 shadow-2xl">
        {isGameOver ? (
          <>
            <div className="flex items-baseline justify-between gap-4">
              <div>
                <p className="text-xs font-semibold text-slate-400">
                  {STAGES[summary.stageId].name} · {VEHICLES[summary.vehicleId].name}
                </p>
                <h2 className="mt-1 font-display text-4xl font-extrabold tracking-wide text-white">
                  {summary.reason === 'NECK_FLIP' ? 'Driver Down' : 'Out of Fuel'}
                </h2>
              </div>
              {summary.isNewRecord && (
                <span className="font-mono text-xs font-bold text-amber-300">
                  NEW RECORD
                </span>
              )}
            </div>

            {/* Distance Hero Metric */}
            <div className="mt-5 flex items-baseline justify-between border-y border-slate-800 py-4">
              <div>
                <div className="text-xs font-medium text-slate-400">Distance Reached</div>
                <div className="font-display text-5xl font-extrabold text-white tabular-nums">
                  {summary.distance}m
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs font-medium text-slate-400">Stage Best</div>
                <div className="font-mono text-lg font-bold text-slate-200 tabular-nums">
                  {summary.bestDistance}m
                </div>
              </div>
            </div>

            {/* Earnings Breakdown */}
            <div className="mt-4 space-y-2 text-sm">
              <div className="flex items-center justify-between text-slate-300">
                <span>Coins Collected</span>
                <span className="font-mono tabular-nums">+{summary.pickupCoins.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Stunt Bonus ({summary.flips} Flips · {summary.maxAirSeconds}s Max Air)</span>
                <span className="font-mono tabular-nums">+{summary.stuntCoins.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between text-slate-300">
                <span>Distance Milestones</span>
                <span className="font-mono tabular-nums">+{summary.milestoneCoins.toLocaleString()}</span>
              </div>
              <div className="flex items-center justify-between border-t border-slate-800 pt-2.5 text-base font-bold text-amber-300">
                <span>Total Earned</span>
                <span className="font-mono tabular-nums">+{summary.totalEarned.toLocaleString()} coins</span>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onRestart}
                className="w-full whitespace-nowrap rounded-xl bg-amber-500 px-5 py-3 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Drive Again
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="whitespace-nowrap rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Garage
                </button>
                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="whitespace-nowrap rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Title Menu
                </button>
              </div>
            </div>
          </>
        ) : (
          <>
            <p className="text-xs font-semibold text-slate-400">
              {STAGES[stageId].name} · {VEHICLES[vehicleId].name}
            </p>
            <h2 className="mt-1 font-display text-4xl font-extrabold tracking-wide text-white">
              Paused
            </h2>
            <p className="mt-2 text-sm text-slate-400">
              {isTouchDevice
                ? 'Tap Resume to jump straight back behind the wheel.'
                : 'Press Esc or P to jump straight back behind the wheel.'}
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onResume}
                className="w-full whitespace-nowrap rounded-xl bg-amber-500 px-5 py-3 text-base font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
              >
                Resume
              </button>
              <button
                type="button"
                onClick={onRestart}
                className="w-full whitespace-nowrap rounded-xl border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                Restart Run
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={onOpenGarage}
                  className="whitespace-nowrap rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  Garage
                </button>
                <button
                  type="button"
                  onClick={onBackToTitle}
                  className="whitespace-nowrap rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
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
