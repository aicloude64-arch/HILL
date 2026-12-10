export const CURRENT_APP_VERSION: string =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.1.0';

export const CURRENT_APP_BUILD: number =
  typeof __APP_BUILD__ !== 'undefined' ? __APP_BUILD__ : 2;

export const GITHUB_RELEASE_API_URL =
  'https://api.github.com/repos/aicloude64-arch/HILL/releases/tags/latest';

export const DIRECT_APK_URL =
  'https://github.com/aicloude64-arch/HILL/releases/download/latest/CrestlineClimb.apk';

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
  releasePageUrl: string;
  hasMetadata: boolean;
}

export interface UpdateCheckResult {
  status: 'up-to-date' | 'update-available' | 'error';
  updateAvailable: boolean;
  remote: RemoteReleaseInfo | null;
  checkedAt: number;
  errorMessage?: string;
}

const SESSION_CACHE_KEY = 'crestline_update_check_v1';
const CACHE_TTL_MS = 10 * 60 * 1000;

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
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

function parseReleaseMetadata(body: string | undefined): {
  version?: string;
  build?: number;
  notes?: string;
  releasedAt?: string;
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
    };
    return {
      version: typeof parsed.version === 'string' ? parsed.version : undefined,
      build: typeof parsed.build === 'number' && Number.isFinite(parsed.build) ? parsed.build : undefined,
      notes: typeof parsed.notes === 'string' ? parsed.notes : undefined,
      releasedAt: typeof parsed.releasedAt === 'string' ? parsed.releasedAt : undefined,
    };
  } catch {
    return null;
  }
}

export function evaluateReleasePayload(payload: GitHubReleasePayload): UpdateCheckResult {
  const meta = parseReleaseMetadata(payload.body);
  const apkAsset = payload.assets?.find((a) =>
    a.name.toLowerCase().endsWith('.apk')
  );

  const remoteVersion = meta?.version ?? CURRENT_APP_VERSION;
  const remoteBuild = meta?.build ?? 0;
  const hasMetadata = Boolean(meta && (meta.version || meta.build));

  const versionNewer = hasMetadata && compareSemver(remoteVersion, CURRENT_APP_VERSION) > 0;
  const buildNewer = hasMetadata && remoteBuild > CURRENT_APP_BUILD;
  const updateAvailable = versionNewer || buildNewer;

  const remote: RemoteReleaseInfo = {
    version: remoteVersion,
    build: remoteBuild,
    notes: meta?.notes || 'Latest Android APK build ready for download.',
    releasedAt: meta?.releasedAt ?? apkAsset?.updated_at ?? payload.published_at ?? null,
    apkUrl: apkAsset?.browser_download_url || DIRECT_APK_URL,
    apkSizeBytes: apkAsset?.size ?? null,
    releasePageUrl: payload.html_url || RELEASES_PAGE_URL,
    hasMetadata,
  };

  return {
    status: updateAvailable ? 'update-available' : 'up-to-date',
    updateAvailable,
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
    const res = await fetch(GITHUB_RELEASE_API_URL, {
      headers: {
        Accept: 'application/vnd.github+json',
      },
      cache: 'no-store',
      signal: controller.signal,
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const payload = (await res.json()) as GitHubReleasePayload;
    const result = evaluateReleasePayload(payload);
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
      remote: null,
      checkedAt: Date.now(),
      errorMessage: message,
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}
