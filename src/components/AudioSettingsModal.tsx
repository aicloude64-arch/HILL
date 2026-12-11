import React from 'react';
import {
  Coins,
  Gauge,
  Ghost,
  Music,
  RotateCcw,
  Smartphone,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { AudioSettings } from '../game/types';

interface AudioSettingsModalProps {
  settings: AudioSettings;
  muted: boolean;
  hapticsEnabled: boolean;
  ghostEnabled: boolean;
  onChange: (next: AudioSettings) => void;
  onToggleMute: () => void;
  onToggleHaptics: () => void;
  onToggleGhost: () => void;
  onReset: () => void;
  onPreviewEngine: () => void;
  onPreviewSuspension: () => void;
  onPreviewCoin: () => void;
  onPreviewMusic: () => void;
  onClose: () => void;
}

interface ChannelRowProps {
  id: string;
  label: string;
  description: string;
  value: number;
  muted: boolean;
  icon: React.ReactNode;
  onChange: (nextVal: number) => void;
  onPreview: () => void;
}

const ChannelRow: React.FC<ChannelRowProps> = ({
  id,
  label,
  description,
  value,
  muted,
  icon,
  onChange,
  onPreview,
}) => {
  const pct = Math.round(value * 100);

  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-slate-800 bg-slate-950/65 px-3 py-1.5 sm:px-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-amber-400 shrink-0" aria-hidden="true">
            {icon}
          </span>
          <label htmlFor={id} className="text-xs sm:text-sm font-bold text-white whitespace-nowrap">
            {label}
          </label>
          <span className="hidden sm:inline text-xs text-slate-400 truncate">
            · {description}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="w-10 text-right font-mono text-xs sm:text-sm font-bold text-amber-300 tabular-nums">
            {pct}%
          </span>
          <button
            type="button"
            onClick={onPreview}
            disabled={muted || pct === 0}
            className="whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-40 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            Test
          </button>
        </div>
      </div>

      <input
        id={id}
        type="range"
        min={0}
        max={100}
        step={5}
        value={pct}
        onChange={(e) => onChange(Number(e.target.value) / 100)}
        aria-label={`${label} volume`}
        className="h-3.5 w-full cursor-pointer accent-amber-500"
      />
    </div>
  );
};

export const AudioSettingsModal: React.FC<AudioSettingsModalProps> = ({
  settings,
  muted,
  hapticsEnabled,
  ghostEnabled,
  onChange,
  onToggleMute,
  onToggleHaptics,
  onToggleGhost,
  onReset,
  onPreviewEngine,
  onPreviewSuspension,
  onPreviewCoin,
  onPreviewMusic,
  onClose,
}) => {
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
      aria-label="Audio and drive settings"
    >
      <div className="flex max-h-[96dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-4 py-1.5 sm:px-5 sm:py-2.5 short:py-1.5">
          <div className="flex items-baseline gap-2.5 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl short:text-lg font-extrabold tracking-wide text-white whitespace-nowrap">
              Audio & Feel
            </h2>
            <span className={`text-xs font-semibold whitespace-nowrap ${muted ? 'text-red-400' : 'text-emerald-300'}`}>
              {muted ? 'Muted' : 'Active'}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onToggleMute}
              className={`flex items-center gap-1.5 whitespace-nowrap rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                muted
                  ? 'border-red-500/50 bg-red-950/60 text-red-200 hover:bg-red-900/70'
                  : 'border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800'
              }`}
            >
              {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
              <span>{muted ? 'Unmute' : 'Mute All'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close audio settings"
              className="flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Sliders & Toggles */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-1.5 sm:px-5 sm:py-2.5 space-y-1.5">
          <ChannelRow
            id="audio-music-slider"
            label="Music Groove"
            description="Driving synth soundtrack"
            value={settings.musicVolume}
            muted={muted}
            icon={<Music className="h-4 w-4" />}
            onChange={(musicVolume) => onChange({ ...settings, musicVolume })}
            onPreview={onPreviewMusic}
          />
          <ChannelRow
            id="audio-engine-slider"
            label="Engine Roar"
            description="Throttle, RPM hum & exhaust"
            value={settings.engineVolume}
            muted={muted}
            icon={<Gauge className="h-4 w-4" />}
            onChange={(engineVolume) => onChange({ ...settings, engineVolume })}
            onPreview={onPreviewEngine}
          />
          <ChannelRow
            id="audio-suspension-slider"
            label="Suspension Squeaks"
            description="Spring creaks & landing thuds"
            value={settings.suspensionVolume}
            muted={muted}
            icon={<Wrench className="h-4 w-4" />}
            onChange={(suspensionVolume) => onChange({ ...settings, suspensionVolume })}
            onPreview={onPreviewSuspension}
          />
          <ChannelRow
            id="audio-coin-slider"
            label="Coin Jingles"
            description="Coin pickups & streak chimes"
            value={settings.coinVolume}
            muted={muted}
            icon={<Coins className="h-4 w-4" />}
            onChange={(coinVolume) => onChange({ ...settings, coinVolume })}
            onPreview={onPreviewCoin}
          />

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onToggleHaptics}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                hapticsEnabled
                  ? 'border-emerald-500/70 bg-emerald-950/50 text-emerald-200'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Smartphone className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Haptics</span>
              </span>
              <span>{hapticsEnabled ? 'On' : 'Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleGhost}
              className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition-colors ${
                ghostEnabled
                  ? 'border-sky-500/70 bg-sky-950/50 text-sky-200'
                  : 'border-slate-800 bg-slate-950/70 text-slate-400'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Ghost className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Ghost Racer</span>
              </span>
              <span>{ghostEnabled ? 'On' : 'Off'}</span>
            </button>
          </div>
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 px-4 py-2 sm:px-5 sm:py-2.5 short:py-1.5">
          <button
            type="button"
            onClick={onReset}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Reset</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
