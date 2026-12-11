import { Capacitor } from '@capacitor/core';
import { CapacitorUpdater, type BundleInfo } from '@capgo/capacitor-updater';

export const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.2.0';

export const CURRENT_APP_BUILD: number =
  typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : 3;

export const GITHUB_RELEASE_API_URL =
  'https://api.github.com/repos/aicloude64-arch/HILL/releases/tags/latest';

export const DIRECT_APK_URL =
  'https://github.com/aicloude64-arch/HILL/releases/download/latest/CrestlineClimb.apk';

export const DIRECT_OTA_BUNDLE_URL =
  'https://github.com/aicloude64-arch/HILL/releases/download/latest/crestline-web-bundle.zip';

export const RELEASES_PAGE_URL =
  'https://github.com/aicloude64-arch/HILL/releases/latest';

export interface ReleaseAssetInfo {
  name: string;
  browser_download_url: string;
  size: number;
  updated_at?: string;
}

export interface GitHubReleasePayload {
  html_url?: string;
  published_at?: string;
  body?: string;
  assets?: ReleaseAssetInfo[];
}

export interface RemoteReleaseInfo {
  version: string;
  build: number;
  notes: string;
  releasedAt: string | null;
  apkUrl: string;
  apkSizeBytes: number | null;
  bundleUrl: string | null;
  bundleChecksum: string | null;
  bundleSizeBytes: number | null;
  releasePageUrl: string;
  hasMetadata: boolean;
}

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'error';
  updateAvailable: boolean;
  otaAvailable: boolean;
  remote: RemoteReleaseInfo | null;
  checkedAt: number;
  errorMessage?: string;
}

export interface OtaBundleState {
  phase: 'idle' | 'downloading' | 'staged' | 'applying' | 'error';
  percent: number;
  stagedVersion: string | null;
  errorMessage?: string;
}

const SESSION_CACHE_KEY = 'crestline_update_check_v2';
const CACHE_TTL_MS = 5 * 60 * 1000;

export function compareSemver(a: string, b: string): number {
  const pa = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i++) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function formatApkSize(bytes: number | null): string | null {
  if (!bytes || bytes <= 0) return null;
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  }
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function isValidSha256(raw: unknown): raw is string {
  return typeof raw === 'string' && /^[a-f0-9]{64}$/i.test(raw.trim());
}

function isAllowedBundleUrl(raw: unknown): raw is string {
  if (typeof raw !== 'string') return false;
  try {
    const parsed = new URL(raw.trim());
    return (
      parsed.protocol === 'https:' &&
      (parsed.hostname === 'github.com' ||
        parsed.hostname === 'objects.githubusercontent.com' ||
        parsed.hostname === 'release-assets.githubusercontent.com')
    );
  } catch {
    return false;
  }
}

function parseReleaseMetadata(body: string | undefined): {
  version?: string;
  build?: number;
  notes?: string;
  releasedAt?: string;
  bundleUrl?: string;
  bundleChecksum?: string;
  bundleSizeBytes?: number;
} | null {
  if (!body) return null;
  const match = body.match(/<!--\s*crestline-release:(\{[\s\S]*?\})\s*-->/);
  if (!match) return null;
  try {
    const parsed = JSON.parse(match[1]) as {
      version?: unknown;
      build?: unknown;
      notes?: unknown;
      releasedAt?: unknown;
      bundleUrl?: unknown;
      bundleChecksum?: unknown;
      bundleSizeBytes?: unknown;
    };
    return {
      version: typeof parsed.version === 'string' ? parsed.version : undefined,
      build:
        typeof parsed.build === 'number' && Number.isFinite(parsed.build)
          ? parsed.build
          : undefined,
      notes: typeof parsed.notes === 'string' ? parsed.notes : undefined,
      releasedAt: typeof parsed.releasedAt === 'string' ? parsed.releasedAt : undefined,
      bundleUrl: isAllowedBundleUrl(parsed.bundleUrl) ? parsed.bundleUrl.trim() : undefined,
      bundleChecksum: isValidSha256(parsed.bundleChecksum)
        ? parsed.bundleChecksum.trim().toLowerCase()
        : undefined,
      bundleSizeBytes:
        typeof parsed.bundleSizeBytes === 'number' && Number.isFinite(parsed.bundleSizeBytes)
          ? parsed.bundleSizeBytes
          : undefined,
    };
  } catch {
    return null;
  }
}

function parseBundleVersionTag(tag: string | undefined): { version?: string; build?: number } {
  if (!tag || tag === 'builtin') return {};
  const [ver, buildPart] = tag.split('+');
  const parsedBuild = buildPart ? parseInt(buildPart, 10) : NaN;
  return {
    version: ver || undefined,
    build: Number.isFinite(parsedBuild) ? parsedBuild : undefined,
  };
}

export async function markNativeAppReady(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await CapacitorUpdater.notifyAppReady();
  } catch {
    // Ignore on unsupported webviews
  }
}

export async function getEffectiveAppVersionInfo(): Promise<{
  version: string;
  build: number;
  isOtaBundle: boolean;
}> {
  let version = CURRENT_APP_VERSION;
  let build = CURRENT_APP_BUILD;
  let isOtaBundle = false;

  if (Capacitor.isNativePlatform()) {
    try {
      const cur = await CapacitorUpdater.current();
      const parsed = parseBundleVersionTag(cur?.bundle?.version);
      if (parsed.version && compareSemver(parsed.version, version) >= 0) {
        version = parsed.version;
      }
      if (parsed.build && parsed.build > build) {
        build = parsed.build;
      }
      isOtaBundle = Boolean(cur?.bundle?.id && cur.bundle.id !== 'builtin');
    } catch {
      // Fall back to compile-time constants
    }
  }

  return { version, build, isOtaBundle };
}

export function evaluateReleasePayload(
  payload: GitHubReleasePayload,
  localVersion = CURRENT_APP_VERSION,
  localBuild = CURRENT_APP_BUILD
): UpdateCheckResult {
  const meta = parseReleaseMetadata(payload.body);
  const apkAsset = payload.assets?.find((a) =>
    a.name.toLowerCase().endsWith('.apk')
  );
  const bundleAsset = payload.assets?.find((a) =>
    a.name.toLowerCase().endsWith('.zip')
  );

  const remoteVersion = meta?.version ?? localVersion;
  const remoteBuild = meta?.build ?? 0;
  const hasMetadata = Boolean(meta && (meta.version || meta.build));

  const versionNewer = hasMetadata && compareSemver(remoteVersion, localVersion) > 0;
  const buildNewer = hasMetadata && remoteBuild > localBuild;
  const updateAvailable = versionNewer || buildNewer;

  const resolvedBundleUrl =
    (bundleAsset && isAllowedBundleUrl(bundleAsset.browser_download_url)
      ? bundleAsset.browser_download_url
      : null) ||
    meta?.bundleUrl ||
    null;
  const resolvedChecksum = meta?.bundleChecksum ?? null;
  const otaAvailable = Boolean(
    updateAvailable && resolvedBundleUrl && resolvedChecksum
  );

  const remote: RemoteReleaseInfo = {
    version: remoteVersion,
    build: remoteBuild,
    notes: meta?.notes || 'Latest Crestline Climb build ready.',
    releasedAt: meta?.releasedAt ?? apkAsset?.updated_at ?? payload.published_at ?? null,
    apkUrl: apkAsset?.browser_download_url || DIRECT_APK_URL,
    apkSizeBytes: apkAsset?.size ?? null,
    bundleUrl: resolvedBundleUrl,
    bundleChecksum: resolvedChecksum,
    bundleSizeBytes: bundleAsset?.size ?? meta?.bundleSizeBytes ?? null,
    releasePageUrl: payload.html_url || RELEASES_PAGE_URL,
    hasMetadata,
  };

  return {
    status: updateAvailable ? 'update-available' : 'up-to-date',
    updateAvailable,
    otaAvailable,
    remote,
    checkedAt: Date.now(),
  };
}

function readCachedCheck(): UpdateCheckResult | null {
  try {
    const raw = sessionStorage.getItem(SESSION_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UpdateCheckResult;
    if (!parsed || typeof parsed.checkedAt !== 'number') return null;
    if (Date.now() - parsed.checkedAt > CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeCachedCheck(result: UpdateCheckResult): void {
  try {
    sessionStorage.setItem(SESSION_CACHE_KEY, JSON.stringify(result));
  } catch {
    // Ignore storage quota errors
  }
}

export async function checkForAppUpdate(options?: {
  force?: boolean;
}): Promise<UpdateCheckResult> {
  if (!options?.force) {
    const cached = readCachedCheck();
    if (cached && cached.status !== 'error') {
      return cached;
    }
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 6000);

  try {
    const [{ version: localVersion, build: localBuild }, res] = await Promise.all([
      getEffectiveAppVersionInfo(),
      fetch(GITHUB_RELEASE_API_URL, {
        headers: {
          Accept: 'application/vnd.github+json',
        },
        cache: 'no-store',
        signal: controller.signal,
      }),
    ]);

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const payload = (await res.json()) as GitHubReleasePayload;
    const result = evaluateReleasePayload(payload, localVersion, localBuild);
    writeCachedCheck(result);
    return result;
  } catch (err) {
    const message =
      err instanceof Error && err.name === 'AbortError'
        ? 'Update check timed out. Check your internet connection.'
        : 'Unable to check for updates right now.';
    return {
      status: 'error',
      updateAvailable: false,
      otaAvailable: false,
      remote: null,
      checkedAt: Date.now(),
      errorMessage: message,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function downloadAndStageOtaUpdate(
  remote: RemoteReleaseInfo,
  options?: {
    applyNow?: boolean;
    onProgress?: (percent: number) => void;
  }
): Promise<{ ok: boolean; stagedVersion: string | null; errorMessage?: string }> {
  if (!Capacitor.isNativePlatform()) {
    return { ok: false, stagedVersion: null, errorMessage: 'OTA only applies on Android app.' };
  }
  if (!remote.bundleUrl || !remote.bundleChecksum) {
    return { ok: false, stagedVersion: null, errorMessage: 'No live update bundle in release.' };
  }

  const targetVersion = `${remote.version}+${remote.build}`;
  let listenerHandle: { remove: () => Promise<void> } | null = null;

  try {
    const { bundles } = await CapacitorUpdater.list();
    let targetBundle: BundleInfo | undefined = bundles.find(
      (b) =>
        b.version === targetVersion &&
        (b.status === 'pending' || b.status === 'success')
    );

    if (!targetBundle) {
      if (options?.onProgress) {
        listenerHandle = await CapacitorUpdater.addListener('download', (info) => {
          options.onProgress?.(Math.max(0, Math.min(100, Math.round(info.percent))));
        });
      }
      targetBundle = await CapacitorUpdater.download({
        url: remote.bundleUrl,
        version: targetVersion,
        checksum: remote.bundleChecksum,
      });
    } else {
      options?.onProgress?.(100);
    }

    if (options?.applyNow) {
      await CapacitorUpdater.set({ id: targetBundle.id });
      return { ok: true, stagedVersion: targetVersion };
    }

    await CapacitorUpdater.next({ id: targetBundle.id });
    return { ok: true, stagedVersion: targetVersion };
  } catch (err) {
    return {
      ok: false,
      stagedVersion: null,
      errorMessage:
        err instanceof Error && err.message
          ? err.message
          : 'Could not download live update right now.',
    };
  } finally {
    if (listenerHandle) {
      try {
        await listenerHandle.remove();
      } catch {
        // Ignore listener cleanup errors
      }
    }
  }
}

export async function applyStagedOtaUpdate(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  await CapacitorUpdater.reload();
}
