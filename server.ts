import 'dotenv/config';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';

const PORT = Number(process.env.PORT || 3000);
const ROOT_DIR = import.meta.dirname;
const DIST_DIR = path.resolve(ROOT_DIR, 'dist');

const STAGE_NAMES: Record<string, string> = {
  countryside: 'Meadow Ridge',
  canyon: 'Red Rock Desert',
  jungle: 'Muddy Jungle',
  arctic: 'Arctic Peaks',
  volcano: 'Volcanic Ridge',
  moon: 'Lunar Basin',
};

const VEHICLE_NAMES: Record<string, string> = {
  jeep: 'Trail Jeep 4x4',
  cycle: 'Mountain Cycle',
  moto: 'Scrambler Moto',
  thar: 'Thar 4x4',
  buggy: 'Apex Dune Buggy',
  bus: 'Crestline Bus',
  monster: 'Titan Monster',
  bugatti: 'Bugatti Hyper',
  tank: 'Tundra Tank',
  f1: 'Apex F1',
};

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function sanitizeTelegramChannelUrl(raw: string | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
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

function deriveChannelUrlFromChatId(chatId: string | undefined): string | null {
  if (!chatId) return null;
  const trimmed = chatId.trim();
  if (/^@[a-zA-Z0-9_]{4,32}$/.test(trimmed)) {
    return `https://t.me/${trimmed.slice(1)}`;
  }
  return null;
}

function normalizeChatId(raw: string | undefined): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  const asUrl = sanitizeTelegramChannelUrl(trimmed);
  if (asUrl) {
    const slug = new URL(asUrl).pathname.replace(/^\/+|\/+$/g, '');
    if (/^[a-zA-Z0-9_]{4,32}$/.test(slug)) {
      return `@${slug}`;
    }
  }
  return trimmed;
}

function resolveTelegramConfig(): { token: string; chatId: string; channelUrl: string | null } {
  const token = (
    process.env.TELEGRAM_BOT_TOKEN ||
    process.env.bot_token ||
    process.env.BOT_TOKEN ||
    ''
  ).trim();
  const rawChannelUrl =
    process.env.TELEGRAM_CHANNEL_URL ||
    process.env.VITE_TELEGRAM_CHANNEL_URL ||
    process.env.channel_link ||
    process.env.CHANNEL_LINK;
  const chatId =
    normalizeChatId(process.env.TELEGRAM_CHAT_ID || process.env.chat_id || process.env.CHAT_ID) ||
    normalizeChatId(rawChannelUrl);
  const channelUrl =
    sanitizeTelegramChannelUrl(rawChannelUrl) || deriveChannelUrlFromChatId(chatId);
  return { token, chatId, channelUrl };
}

function getAllowedCorsOrigin(req: Request): string | null {
  const origin = req.headers.origin;
  if (!origin) return null;
  if (
    origin === 'capacitor://localhost' ||
    origin === 'http://localhost' ||
    origin === 'https://localhost' ||
    origin === 'http://localhost:3000' ||
    origin === 'http://127.0.0.1:3000'
  ) {
    return origin;
  }
  const appUrl = process.env.APP_URL?.trim();
  if (appUrl) {
    try {
      if (new URL(appUrl).origin === origin) return origin;
    } catch {
      // Ignore malformed APP_URL
    }
  }
  const host = req.get('host');
  if (host) {
    try {
      if (new URL(origin).host === host) return origin;
    } catch {
      return null;
    }
  }
  return null;
}

// Lightweight in-memory rate limiting & duplicate-post suppression
const ipHits = new Map<string, number[]>();
const recentFingerprints = new Map<string, number>();

function isRateLimited(ip: string, fingerprint: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMinute = 8;

  const hits = (ipHits.get(ip) ?? []).filter((ts) => now - ts < windowMs);
  if (hits.length >= maxPerMinute) {
    ipHits.set(ip, hits);
    return true;
  }
  hits.push(now);
  ipHits.set(ip, hits);

  const prevFp = recentFingerprints.get(fingerprint);
  if (prevFp && now - prevFp < 90_000) {
    return true;
  }
  recentFingerprints.set(fingerprint, now);

  if (ipHits.size > 500) {
    for (const [key, list] of ipHits) {
      if (list.every((ts) => now - ts >= windowMs)) ipHits.delete(key);
    }
  }
  if (recentFingerprints.size > 1000) {
    for (const [key, ts] of recentFingerprints) {
      if (now - ts >= 90_000) recentFingerprints.delete(key);
    }
  }
  return false;
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(express.json({ limit: '16kb' }));

  // Scoped CORS for Capacitor Android APK & same-host browser calls
  app.use('/api', (req: Request, res: Response, next: NextFunction) => {
    const allowedOrigin = getAllowedCorsOrigin(req);
    if (allowedOrigin) {
      res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.get('/api/telegram-status', (_req: Request, res: Response) => {
    const { token, chatId, channelUrl } = resolveTelegramConfig();

    res.json({
      configured: Boolean(token && chatId),
      channelUrl,
    });
  });

  app.post('/api/submit-score', async (req: Request, res: Response) => {
    const { token, chatId } = resolveTelegramConfig();

    if (!token || !chatId) {
      res.status(503).json({
        ok: false,
        reason: 'not_configured',
      });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawName = typeof body.driverName === 'string' ? body.driverName : '';
    const driverName = rawName
      .replace(/[\r\n\t<>]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 24);

    const stageId = typeof body.stageId === 'string' ? body.stageId : '';
    const vehicleId = typeof body.vehicleId === 'string' ? body.vehicleId : '';
    const distance = Number(body.distance);
    const flips = Number(body.flips ?? 0);
    const maxCombo = Number(body.maxCombo ?? 1);
    const isNewRecord = Boolean(body.isNewRecord);

    const stageName = STAGE_NAMES[stageId];
    const vehicleName = VEHICLE_NAMES[vehicleId];

    if (
      driverName.length < 2 ||
      !stageName ||
      !vehicleName ||
      !Number.isInteger(distance) ||
      distance < 10 ||
      distance > 250_000 ||
      !Number.isInteger(flips) ||
      flips < 0 ||
      flips > 2000 ||
      !Number.isInteger(maxCombo) ||
      maxCombo < 1 ||
      maxCombo > 10
    ) {
      res.status(400).json({
        ok: false,
        reason: 'invalid_input',
      });
      return;
    }

    const clientIp = req.ip || 'unknown';
    const fingerprint = `${driverName.toLowerCase()}|${stageId}|${distance}`;
    if (isRateLimited(clientIp, fingerprint)) {
      res.status(429).json({
        ok: false,
        reason: 'rate_limited',
      });
      return;
    }

    const headerTag = isNewRecord ? '🏆 <b>CRESTLINE CLIMB — NEW BEST!</b>' : '🏁 <b>CRESTLINE CLIMB — SCORE SHARE</b>';
    const stuntDetails =
      maxCombo > 1
        ? `${flips} Flips · ${maxCombo}x Combo`
        : `${flips} Flips`;

    const messageHtml = [
      headerTag,
      `👤 Driver: <b>${escapeHtml(driverName)}</b>`,
      `📏 Distance: <b>${distance.toLocaleString('en-US')}m</b>`,
      `⛰️ Stage: <b>${escapeHtml(stageName)}</b>`,
      `🚙 Vehicle: <b>${escapeHtml(vehicleName)}</b>`,
      `🔥 Stunts: <b>${escapeHtml(stuntDetails)}</b>`,
    ].join('\n');

    try {
      const telegramRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(token)}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text: messageHtml,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(8000),
        }
      );

      if (!telegramRes.ok) {
        res.status(502).json({ ok: false, reason: 'relay_error' });
        return;
      }

      const data = (await telegramRes.json()) as { ok?: boolean };
      if (!data.ok) {
        res.status(502).json({ ok: false, reason: 'relay_error' });
        return;
      }

      res.json({ ok: true });
    } catch {
      res.status(502).json({ ok: false, reason: 'relay_error' });
    }
  });

  // Never fall through unknown /api/* requests to HTML SPA fallback
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ ok: false, reason: 'not_found' });
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    app.use(express.static(DIST_DIR));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(DIST_DIR, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output missing');
      }
    });
  } else {
    const { createServer } = await import('vite');
    const vite = await createServer({
      root: ROOT_DIR,
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Crestline Climb server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
