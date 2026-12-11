import React from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  Laptop,
  MonitorDown,
  RefreshCw,
  RotateCcw,
  Share,
  Smartphone,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CURRENT_APP_BUILD,
  CURRENT_APP_VERSION,
  DIRECT_APK_URL,
  formatApkSize,
  OtaBundleState,
  RELEASES_PAGE_URL,
  UpdateCheckResult,
} from '../game/updates';
import { usePWAInstall } from '../game/usePWAInstall';

interface UpdateModalProps {
  result: UpdateCheckResult | null;
  checking: boolean;
  otaState?: OtaBundleState;
  effectiveVersion?: string;
  effectiveBuild?: number;
  isOtaBundle?: boolean;
  onDownloadAndApplyOta?: (applyNow: boolean) => void;
  onRestartToApplyOta?: () => void;
  onCheckAgain: () => void;
  onClose: () => void;
}

const DEFAULT_OTA_STATE: OtaBundleState = {
  phase: 'idle',
  percent: 0,
  stagedVersion: null,
};

export const UpdateModal: React.FC<UpdateModalProps> = ({
  result,
  checking,
  otaState = DEFAULT_OTA_STATE,
  effectiveVersion = CURRENT_APP_VERSION,
  effectiveBuild = CURRENT_APP_BUILD,
  isOtaBundle = false,
  onDownloadAndApplyOta,
  onRestartToApplyOta,
  onCheckAgain,
  onClose,
}) => {
  const { isInstallable, isInstalled, isIOS, isNativeApp, install } = usePWAInstall();
  const remote = result?.remote ?? null;
  const apkSizeLabel = formatApkSize(remote?.apkSizeBytes ?? null);
  const bundleSizeLabel = formatApkSize(remote?.bundleSizeBytes ?? null);
  const apkUrl = remote?.apkUrl || DIRECT_APK_URL;
  const releasePageUrl = remote?.releasePageUrl || RELEASES_PAGE_URL;
  const showNativeUpdateAlert = isNativeApp && Boolean(result?.updateAvailable && remote);
  const canUseOta = Boolean(showNativeUpdateAlert && result?.otaAvailable && onDownloadAndApplyOta);

  const isDownloadingOta = otaState.phase === 'downloading';
  const isApplyingOta = otaState.phase === 'applying';
  const isStagedOta = otaState.phase === 'staged';
  const isErrorOta = otaState.phase === 'error';

  const handleCheckAll = () => {
    if (!isNativeApp && 'serviceWorker' in navigator) {
      void navigator.serviceWorker
        .getRegistration()
        .then((reg) => reg?.update())
        .catch(() => {});
    }
    onCheckAgain();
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
      aria-label="App install and updates"
    >
      <div className="flex max-h-[96dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 px-4 py-2 sm:px-5 sm:py-3 short:py-1.5">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5 min-w-0">
            <h2 className="font-display text-lg sm:text-2xl short:text-lg font-extrabold tracking-wide text-white whitespace-nowrap">
              {isNativeApp ? 'App Updates' : 'Install & Updates'}
            </h2>
            <span className="font-mono text-xs text-slate-400 tabular-nums whitespace-nowrap">
              v{effectiveVersion}
              {isNativeApp ? ` · Build ${effectiveBuild}` : ''}
              {isNativeApp && isOtaBundle ? ' · Live Patch' : ''}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close app and updates dialog"
            className="flex h-8 w-8 sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 min-h-0 overflow-y-auto px-4 py-2 sm:px-5 sm:py-3 space-y-2.5">
          {/* Universal Cross-Platform Web / Desktop / iOS / Android Install Card */}
          {!isNativeApp && (
            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/75 p-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Laptop className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    Play on PC, iPhone &amp; Android (Offline Ready)
                  </h3>
                </div>
              </div>

              {isInstalled ? (
                <p className="text-xs text-emerald-300">
                  Installed as a standalone app—works offline and updates automatically whenever new features launch.
                </p>
              ) : isInstallable ? (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-300">
                    Install Crestline Climb directly on Windows, Mac, Chromebook, or Android for offline play and auto-updates.
                  </p>
                  <button
                    type="button"
                    onClick={() => void install()}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <MonitorDown className="h-4 w-4" aria-hidden="true" />
                    <span>Install App Now</span>
                  </button>
                </div>
              ) : isIOS ? (
                <div className="space-y-1 text-xs text-slate-300">
                  <p className="flex items-center gap-1.5">
                    <Share className="h-3.5 w-3.5 shrink-0 text-sky-400" aria-hidden="true" />
                    <span>
                      On iPhone / iPad Safari, tap <strong className="text-white">Share</strong> then{' '}
                      <strong className="text-white">Add to Home Screen</strong> to install offline.
                    </span>
                  </p>
                </div>
              ) : (
                <p className="text-xs text-slate-300 leading-relaxed">
                  Works directly in any browser on Windows, Mac, Linux, iPhone, and Android—and caches locally for offline play. Use your browser&apos;s <strong className="text-white">Install</strong> / <strong className="text-white">Add to Home Screen</strong> option to save it as an app.
                </p>
              )}
            </div>
          )}

          {/* Native Android OTA / APK Release Status */}
          {isNativeApp && checking && !result ? (
            <div className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-950/65 px-4 py-3 text-sm text-slate-300">
              <RefreshCw className="h-5 w-5 shrink-0 animate-spin text-amber-400" aria-hidden="true" />
              <span>Checking latest release...</span>
            </div>
          ) : canUseOta && remote ? (
            <div className="space-y-2 rounded-xl border border-emerald-500/45 bg-emerald-950/30 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-white">
                    {isStagedOta
                      ? `Live Update Downloaded · v${remote.version}`
                      : `In-App Update Ready · v${remote.version}`}
                  </h3>
                </div>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  Build {remote.build}
                  {bundleSizeLabel ? ` · ${bundleSizeLabel}` : ''}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-200">{remote.notes}</p>

              {isDownloadingOta && (
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-medium text-emerald-200">
                    <span>Downloading live patch inside app...</span>
                    <span className="font-mono tabular-nums">{otaState.percent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                    <div
                      className="h-full bg-emerald-400 transition-all duration-150"
                      style={{ width: `${Math.max(4, otaState.percent)}%` }}
                    />
                  </div>
                </div>
              )}

              {isErrorOta && otaState.errorMessage && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-950/40 px-2.5 py-1.5 text-xs text-amber-200">
                  {otaState.errorMessage}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                {isStagedOta && onRestartToApplyOta ? (
                  <button
                    type="button"
                    onClick={onRestartToApplyOta}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Restart App to Apply</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={isDownloadingOta || isApplyingOta}
                    onClick={() => onDownloadAndApplyOta?.(true)}
                    className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-emerald-400 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-emerald-300 disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                  >
                    {isDownloadingOta || isApplyingOta ? (
                      <RefreshCw className="h-4 w-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span>
                      {isApplyingOta
                        ? 'Applying Update...'
                        : isDownloadingOta
                        ? `Downloading ${otaState.percent}%`
                        : isErrorOta
                        ? 'Retry Live Update'
                        : 'Download & Apply Live Update'}
                    </span>
                  </button>
                )}

                <a
                  href={releasePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Release Notes</span>
                </a>
              </div>

              <p className="text-[11px] text-slate-400">
                Updates right inside the app—no need to download a new APK. Your coins, unlocks, and custom paint stay saved.
              </p>
            </div>
          ) : showNativeUpdateAlert && remote ? (
            <div className="space-y-2 rounded-xl border border-emerald-500/45 bg-emerald-950/30 p-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Download className="h-4 w-4 text-emerald-300 shrink-0" aria-hidden="true" />
                  <h3 className="text-sm font-bold text-white">
                    New Update Ready · v{remote.version}
                  </h3>
                </div>
                <span className="font-mono text-xs text-emerald-300 tabular-nums">
                  Build {remote.build}
                  {apkSizeLabel ? ` · ${apkSizeLabel}` : ''}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-slate-200">{remote.notes}</p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download="CrestlineClimb.apk"
                  className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-amber-500 px-3.5 py-1.5 text-xs font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Download Update APK</span>
                </a>

                <a
                  href={releasePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Release Page</span>
                </a>
              </div>

              <p className="text-[11px] text-slate-400">
                Install this APK once to enable automatic in-app updates—all future game updates will apply inside the app.
              </p>
            </div>
          ) : isNativeApp && result?.status === 'error' ? (
            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/65 p-3">
              <div className="flex items-center gap-2">
                <WifiOff className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                <h3 className="text-sm font-bold text-white">Offline / Release Check Unavailable</h3>
              </div>
              <p className="text-xs text-slate-300">
                {result.errorMessage || 'Connect to the internet to check for newer releases.'}
              </p>
              <a
                href={releasePageUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open GitHub Releases</span>
              </a>
            </div>
          ) : (
            <div className="space-y-1.5 rounded-xl border border-slate-800 bg-slate-950/65 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />
                  <h3 className="text-xs sm:text-sm font-bold text-white">
                    {isNativeApp ? "You're Up to Date" : 'Android APK & Latest Build'}
                  </h3>
                </div>
                {apkSizeLabel && (
                  <span className="font-mono text-xs text-slate-400 tabular-nums">
                    APK · {apkSizeLabel}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                {isNativeApp
                  ? 'Future gameplay, stage, and UI updates download automatically inside the app—no APK re-download needed.'
                  : 'Web & PWA players update automatically. Android users can also download the standalone APK below.'}
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <a
                  href={apkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  download="CrestlineClimb.apk"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                >
                  <Smartphone className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                  <span>{isNativeApp ? 'Share / Re-download APK' : 'Download Android APK'}</span>
                </a>
                <a
                  href={releasePageUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:bg-slate-800 hover:text-white"
                >
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>All Releases</span>
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-800 px-4 py-2 sm:px-5 sm:py-2.5 short:py-1.5">
          <button
            type="button"
            disabled={checking || isDownloadingOta || isApplyingOta}
            onClick={handleCheckAll}
            className="flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 px-3 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${checking ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>{checking ? 'Checking...' : 'Check Again'}</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            className="whitespace-nowrap shrink-0 rounded-lg bg-amber-500 px-5 py-1.5 sm:py-2 text-xs sm:text-sm font-extrabold text-slate-950 transition-colors hover:bg-amber-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
          >
            {result?.updateAvailable ? 'Later' : 'Done'}
          </button>
        </div>
      </div>
    </div>
  );
};
