import { Capacitor } from '@capacitor/core';
import { sanitizeDriverName } from './storage';
import { StageId, VehicleId } from './types';

export interface TelegramRelayStatus {
  configured: boolean;
  channelUrl: string | null;
}

export interface ScoreSubmissionPayload {
  driverName: string;
  stageId: StageId;
  vehicleId: VehicleId;
  distance: number;
  flips: number;
  maxCombo: number;
  isNewRecord: boolean;
}

export interface ScoreSubmissionResult {
  ok: boolean;
  reason?: 'not_configured' | 'rate_limited' | 'invalid_input' | 'offline' | 'relay_error';
  message: string;
}

export function sanitizeTelegramChannelUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();
    if (
      parsed.protocol === 'https:' &&
      (host === 't.me' || host === 'telegram.me' || host === 'telegram.dog') &&
      parsed.pathname.length > 1
    ) {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function getApiBaseUrl(): string | null {
  const configuredBase = import.meta.env.VITE_SCORE_API_URL;
  if (typeof configuredBase === 'string' && configuredBase.trim()) {
    try {
      const parsed = new URL(configuredBase.trim());
      if (
        parsed.protocol === 'https:' ||
        (parsed.protocol === 'http:' &&
          (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1'))
      ) {
        return parsed.toString().replace(/\/+$/, '');
      }
    } catch {
      return null;
    }
  }
  // Native Capacitor APK runs on capacitor://localhost; require VITE_SCORE_API_URL unless hosted remotely
  if (Capacitor.isNativePlatform()) {
    return null;
  }
  return '';
}

export function getPublicChannelUrl(serverUrl?: string | null): string | null {
  return (
    sanitizeTelegramChannelUrl(serverUrl) ||
    sanitizeTelegramChannelUrl(import.meta.env.VITE_TELEGRAM_CHANNEL_URL)
  );
}

export async function fetchTelegramRelayStatus(): Promise<TelegramRelayStatus> {
  const fallbackChannel = getPublicChannelUrl(null);
  const base = getApiBaseUrl();
  if (base === null) {
    return { configured: false, channelUrl: fallbackChannel };
  }

  try {
    const res = await fetch(`${base}/api/telegram-status`, {
      method: 'GET',
      signal: AbortSignal.timeout(4500),
    });
    if (!res.ok) {
      return { configured: false, channelUrl: fallbackChannel };
    }
    const data = (await res.json()) as { configured?: boolean; channelUrl?: unknown };
    return {
      configured: Boolean(data.configured),
      channelUrl: getPublicChannelUrl(
        typeof data.channelUrl === 'string' ? data.channelUrl : null
      ),
    };
  } catch {
    return { configured: false, channelUrl: fallbackChannel };
  }
}

export async function submitScoreToTelegram(
  payload: ScoreSubmissionPayload
): Promise<ScoreSubmissionResult> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      ok: false,
      reason: 'offline',
      message: 'Offline — score saved locally.',
    };
  }

  const base = getApiBaseUrl();
  if (base === null) {
    return {
      ok: false,
      reason: 'not_configured',
      message: 'Channel relay URL not configured for APK build.',
    };
  }

  const driverName = sanitizeDriverName(payload.driverName, 'Trail Driver');
  const distance = Math.max(0, Math.floor(payload.distance));
  if (distance < 10) {
    return {
      ok: false,
      reason: 'invalid_input',
      message: 'Reach at least 10m to share a score.',
    };
  }

  try {
    const res = await fetch(`${base}/api/submit-score`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        driverName,
        stageId: payload.stageId,
        vehicleId: payload.vehicleId,
        distance,
        flips: Math.max(0, Math.floor(payload.flips)),
        maxCombo: Math.max(1, Math.min(10, Math.floor(payload.maxCombo))),
        isNewRecord: Boolean(payload.isNewRecord),
      }),
      signal: AbortSignal.timeout(8000),
    });

    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      reason?: ScoreSubmissionResult['reason'];
    };

    if (res.ok && data.ok) {
      return {
        ok: true,
        message: 'Score posted to Telegram channel!',
      };
    }

    if (data.reason === 'rate_limited') {
      return {
        ok: false,
        reason: 'rate_limited',
        message: 'Already shared recently — try again in a moment.',
      };
    }

    if (data.reason === 'not_configured') {
      return {
        ok: false,
        reason: 'not_configured',
        message: 'Channel bot secrets not configured yet — saved locally.',
      };
    }

    return {
      ok: false,
      reason: data.reason || 'relay_error',
      message: 'Could not reach Telegram channel right now.',
    };
  } catch {
    return {
      ok: false,
      reason: 'relay_error',
      message: 'Network unavailable — score saved locally.',
    };
  }
}
