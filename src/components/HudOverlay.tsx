import React from 'react';
import { Flame, Magnet, Pause, Shield, Sun, Moon, Volume2, VolumeX } from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface HudOverlayProps {
  hud: HudSnapshot;
  muted: boolean;
  isTouchDevice: boolean;
  onToggleMute: () => void;
  onPause: () => void;
  onGasChange: (held: boolean) => void;
  onBrakeChange: (held: boolean) => void;
  onLiftChange: (held: boolean) => void;
  onNitroChange: (held: boolean) => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  hud,
  muted,
  isTouchDevice,
  onToggleMute,
  onPause,
  onGasChange,
  onBrakeChange,
  onLiftChange,
  onNitroChange,
}) => {
  const fuelPct = Math.round(hud.fuelRatio * 100);
  const fuelBarColor =
    hud.fuelRatio > 0.45
      ? 'bg-emerald-500'
      : hud.fuelRatio > 0.22
      ? 'bg-amber-400'
      : 'bg-red-500';

  return (
    <div
      className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-3 sm:p-5 short:p-2"
      style={{
        paddingLeft: 'max(0.65rem, var(--safe-left))',
        paddingRight: 'max(0.65rem, var(--safe-right))',
        paddingTop: 'max(0.6rem, var(--safe-top))',
        paddingBottom: 'max(0.6rem, var(--safe-bottom))',
      }}
    >
      {/* Top Row: Telemetry left, Mute + Pause right */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        <div className="flex flex-col gap-1.5 short:gap-1">
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 sm:px-3.5 sm:py-2.5 short:px-2.5 short:py-1.5 shadow-lg">
            {/* Fuel Meter */}
            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 24 24" className="h-5 w-5 shrink-0 text-red-400" fill="none" stroke="currentColor" strokeWidth="2.2">
                <path d="M4 20V6a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v14H4Z" />
                <path d="M15 9h2a2 2 0 0 1 2 2v5a2 2 0 0 0 2 2v0" />
                <path d="M7 8h5v4H7z" fill="currentColor" />
              </svg>
              <div className="flex flex-col gap-1">
                <div className="flex items-center justify-between gap-3 text-[11px] font-bold tracking-wide text-slate-300">
                  <span>{hud.lowFuel ? 'LOW FUEL' : 'FUEL'}</span>
                  <span className={`font-mono tabular-nums ${hud.lowFuel ? 'text-red-400' : 'text-slate-100'}`}>
                    {fuelPct}%
                  </span>
                </div>
                <div className="h-2.5 w-28 sm:w-36 overflow-hidden rounded-sm bg-slate-800 border border-slate-700">
                  <div
                    className={`h-full transition-transform duration-100 origin-left ${fuelBarColor}`}
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.fuelRatio))})` }}
                  />
                </div>
              </div>
            </div>

            <div className="h-7 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

            {/* Distance & Best */}
            <div className="flex items-baseline gap-2">
              <span className="font-display text-2xl font-extrabold leading-none text-white tabular-nums">
                {hud.distance}m
              </span>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                / Best {Math.max(hud.bestDistance, hud.distance)}m
              </span>
            </div>

            <div className="h-7 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />

            {/* Coins */}
            <div className="flex items-center gap-1.5">
              <svg viewBox="0 0 20 20" className="h-4 w-4 shrink-0" aria-hidden="true">
                <circle cx="10" cy="10" r="8.5" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
                <circle cx="10" cy="10" r="4.5" fill="#FEF08A" />
              </svg>
              <span className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                {hud.totalCoins.toLocaleString()}
              </span>
            </div>

            {/* Active Combo Multiplier */}
            {hud.comboMultiplier > 1 && hud.comboTimerRatio > 0 && (
              <>
                <div className="h-7 w-px bg-slate-800 hidden sm:block" aria-hidden="true" />
                <div className="flex flex-col gap-0.5">
                  <span className="font-mono text-xs font-extrabold text-amber-300 tabular-nums">
                    {hud.comboMultiplier}x COMBO
                  </span>
                  <div className="h-1 w-14 overflow-hidden rounded-xs bg-slate-800">
                    <div
                      className="h-full origin-left bg-amber-400"
                      style={{ transform: `scaleX(${hud.comboTimerRatio})` }}
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Unboxed status line for speed, stunts, power-ups, lighting & ghost delta */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 px-1 text-xs font-semibold text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            <span className="font-mono tabular-nums">{hud.speedKmh} km/h</span>
            <span className="inline-flex items-center gap-1 text-slate-200">
              {hud.headlightsOn ? (
                <Moon className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              ) : (
                <Sun className="h-3.5 w-3.5 text-amber-300" aria-hidden="true" />
              )}
              <span>{hud.timeOfDayLabel}</span>
            </span>
            {hud.hasShield && (
              <span className="inline-flex items-center gap-1 text-emerald-300">
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Shield Armed</span>
              </span>
            )}
            {hud.magnetSeconds > 0 && (
              <span className="inline-flex items-center gap-1 text-sky-300 tabular-nums">
                <Magnet className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Magnet {hud.magnetSeconds.toFixed(1)}s</span>
              </span>
            )}
            {hud.inMud && <span className="text-amber-400 font-bold">Mud Drag</span>}
            {hud.ghostDeltaMeters !== null && (
              <span
                className={`font-mono tabular-nums ${
                  hud.ghostDeltaMeters >= 0 ? 'text-sky-300' : 'text-orange-300'
                }`}
              >
                Ghost {hud.ghostDeltaMeters >= 0 ? `+${hud.ghostDeltaMeters}m` : `${hud.ghostDeltaMeters}m`}
              </span>
            )}
            {hud.flipsCount > 0 && (
              <span className="text-amber-300 tabular-nums">{hud.flipsCount} Flips</span>
            )}
            {hud.nitroActive && (
              <span className="font-bold text-amber-300 tabular-nums">
                Nitro {hud.nitroCooldownSeconds.toFixed(1)}s
              </span>
            )}
          </div>
        </div>

        {/* Top-right controls */}
        <div className="pointer-events-auto flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-100 shadow-lg transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {muted ? <VolumeX className="h-5 w-5 text-slate-400" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            aria-label="Pause game"
            className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-950/90 text-slate-100 shadow-lg transition-colors hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <Pause className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Bottom Row: Pedals + NITRO + LIFT */}
      <div className="flex items-end justify-between gap-1.5 sm:gap-3">
        <div className="flex items-end gap-1.5 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              onBrakeChange(true);
            }}
            onPointerUp={() => onBrakeChange(false)}
            onPointerCancel={() => onBrakeChange(false)}
            onLostPointerCapture={() => onBrakeChange(false)}
            aria-label="Brake or tilt forward"
            className={`pointer-events-auto touch-none flex flex-col items-center justify-center rounded-xl border-2 px-3.5 sm:px-5 py-2.5 sm:py-3 short:py-2 shadow-xl transition-transform duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              hud.brakeHeld
                ? 'translate-y-1 scale-95 border-red-400 bg-red-600 text-white'
                : 'border-slate-600 bg-slate-900/90 text-slate-100 hover:bg-slate-800'
            }`}
          >
            <span className="font-display text-lg sm:text-xl short:text-base font-extrabold tracking-wider leading-none whitespace-nowrap">
              BRAKE
            </span>
            <span className="mt-1 short:mt-0.5 text-[11px] short:text-[10px] font-medium text-slate-300 whitespace-nowrap">
              {isTouchDevice ? 'Hold to Slow' : 'A / Left'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              onNitroChange(true);
            }}
            onPointerUp={() => onNitroChange(false)}
            onPointerCancel={() => onNitroChange(false)}
            onLostPointerCapture={() => onNitroChange(false)}
            aria-label={
              hud.nitroActive
                ? `Nitro boosting, ${hud.nitroCooldownSeconds.toFixed(1)} seconds left`
                : hud.nitroReady
                ? 'Activate nitro boost'
                : `Nitro recharging, ${hud.nitroCooldownSeconds.toFixed(1)} seconds`
            }
            className={`pointer-events-auto touch-none relative overflow-hidden flex min-w-[80px] sm:min-w-[106px] flex-col items-center justify-center rounded-xl border-2 px-3 sm:px-4 py-2.5 sm:py-3 short:py-2 shadow-xl transition-transform duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 ${
              hud.nitroActive
                ? 'scale-[1.03] border-yellow-300 bg-orange-500 text-slate-950'
                : hud.nitroReady
                ? 'border-amber-400 bg-gradient-to-t from-orange-600 to-amber-500 text-slate-950 hover:brightness-110 active:translate-y-0.5 active:scale-95'
                : 'border-slate-700 bg-slate-900/90 text-slate-300'
            }`}
          >
            <span
              className={`pointer-events-none absolute inset-x-0 bottom-0 h-1.5 origin-left transition-transform duration-75 ${
                hud.nitroActive
                  ? 'bg-yellow-200'
                  : hud.nitroReady
                  ? 'bg-amber-200'
                  : 'bg-orange-500'
              }`}
              style={{ transform: `scaleX(${hud.nitroCharge})` }}
            />
            <span className="flex items-center gap-1 font-display text-lg sm:text-xl short:text-base font-extrabold tracking-wider leading-none whitespace-nowrap">
              <Flame
                className={`h-4 w-4 shrink-0 ${
                  hud.nitroActive || hud.nitroReady ? 'text-slate-950' : 'text-orange-400'
                }`}
                aria-hidden="true"
              />
              <span>NITRO</span>
            </span>
            <span
              className={`mt-1 short:mt-0.5 text-[11px] short:text-[10px] font-semibold leading-none whitespace-nowrap tabular-nums ${
                hud.nitroActive || hud.nitroReady ? 'text-slate-950/90' : 'text-slate-300'
              }`}
            >
              {hud.nitroActive
                ? `${hud.nitroCooldownSeconds.toFixed(1)}s Boost`
                : hud.nitroReady
                ? isTouchDevice
                  ? 'Ready'
                  : 'Shift / N'
                : `${hud.nitroCooldownSeconds.toFixed(1)}s`}
            </span>
          </button>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-3">
          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              onLiftChange(true);
            }}
            onPointerUp={() => onLiftChange(false)}
            onPointerCancel={() => onLiftChange(false)}
            onLostPointerCapture={() => onLiftChange(false)}
            aria-label="Hydraulic lift jump"
            className={`pointer-events-auto touch-none relative overflow-hidden flex flex-col items-center justify-center rounded-xl border-2 px-3.5 sm:px-5 py-2.5 sm:py-3 short:py-2 shadow-xl transition-transform duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-300 ${
              hud.liftHeld && hud.liftReady
                ? 'translate-y-1 scale-95 border-sky-300 bg-sky-500 text-slate-950'
                : hud.liftReady
                ? 'border-sky-400 bg-sky-600 text-white hover:bg-sky-500'
                : 'border-slate-700 bg-slate-900/90 text-slate-400'
            }`}
          >
            <span
              className="pointer-events-none absolute inset-x-0 bottom-0 h-1.5 bg-sky-300 origin-left transition-transform duration-75"
              style={{ transform: `scaleX(${hud.liftCharge})` }}
            />
            <span className="font-display text-lg sm:text-xl short:text-base font-extrabold tracking-wider leading-none whitespace-nowrap">
              LIFT
            </span>
            <span className={`mt-1 short:mt-0.5 text-[11px] short:text-[10px] font-medium whitespace-nowrap ${hud.liftReady ? 'text-sky-100' : 'text-slate-400'}`}>
              {hud.liftReady ? (isTouchDevice ? 'Tap to Jump' : 'Space / W') : 'Charging'}
            </span>
          </button>

          <button
            type="button"
            onPointerDown={(e) => {
              e.preventDefault();
              try {
                e.currentTarget.setPointerCapture(e.pointerId);
              } catch {
                // ignore
              }
              onGasChange(true);
            }}
            onPointerUp={() => onGasChange(false)}
            onPointerCancel={() => onGasChange(false)}
            onLostPointerCapture={() => onGasChange(false)}
            aria-label="Gas or tilt back"
            className={`pointer-events-auto touch-none flex flex-col items-center justify-center rounded-xl border-2 px-4 sm:px-6 py-2.5 sm:py-3 short:py-2 shadow-xl transition-transform duration-75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
              hud.gasHeld
                ? 'translate-y-1 scale-95 border-emerald-300 bg-emerald-600 text-white'
                : 'border-slate-600 bg-slate-900/90 text-slate-100 hover:bg-slate-800'
            }`}
          >
            <span className="font-display text-lg sm:text-xl short:text-base font-extrabold tracking-wider leading-none whitespace-nowrap">
              GAS
            </span>
            <span className="mt-1 short:mt-0.5 text-[11px] short:text-[10px] font-medium text-slate-300 whitespace-nowrap">
              {isTouchDevice ? 'Hold to Drive' : 'D / Right'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
