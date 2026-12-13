/**
 * Optional Free Cloudflare Worker Relay for Standalone Android APK / GitHub Pages Builds
 *
 * Setup steps:
 * 1. Create a free Cloudflare Worker at https://dash.cloudflare.com
 * 2. Paste this file into your Worker editor.
 * 3. Add Worker Secrets / Variables:
 *      - TELEGRAM_BOT_TOKEN (Secret)
 *      - TELEGRAM_CHAT_ID (e.g. @your_public_channel or -1001234567890)
 *      - TELEGRAM_CHANNEL_URL (e.g. https://t.me/your_public_channel)
 * 4. Copy your Worker URL (e.g. https://crestline-relay.yourname.workers.dev)
 *    into VITE_SCORE_API_URL when building the Android APK.
 */

const STAGE_NAMES = {
  countryside: 'Meadow Ridge',
  canyon: 'Red Rock Desert',
  jungle: 'Muddy Jungle',
  arctic: 'Arctic Peaks',
  volcano: 'Volcanic Ridge',
  moon: 'Lunar Basin',
};

const VEHICLE_NAMES = {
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

function escapeHtml(text) {
  return String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function buildCorsHeaders(request) {
  const origin = request.headers.get('Origin') || '';
  const headers = {
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Vary': 'Origin',
  };
  if (
    origin === 'capacitor://localhost' ||
    origin === 'http://localhost' ||
    origin === 'https://localhost' ||
    origin.startsWith('https://')
  ) {
    headers['Access-Control-Allow-Origin'] = origin;
  }
  return headers;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const corsHeaders = buildCorsHeaders(request);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method === 'GET' && url.pathname === '/api/telegram-status') {
      const configured = Boolean(env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID);
      const rawUrl = env.TELEGRAM_CHANNEL_URL || '';
      const channelUrl = rawUrl.startsWith('https://t.me/') ? rawUrl : null;
      return Response.json({ configured, channelUrl }, { headers: corsHeaders });
    }

    if (request.method === 'POST' && url.pathname === '/api/submit-score') {
      if (!env.TELEGRAM_BOT_TOKEN || !env.TELEGRAM_CHAT_ID) {
        return Response.json({ ok: false, reason: 'not_configured' }, { status: 503, headers: corsHeaders });
      }

      let body = {};
      try {
        body = await request.json();
      } catch {
        return Response.json({ ok: false, reason: 'invalid_input' }, { status: 400, headers: corsHeaders });
      }

      const driverName = String(body.driverName || '')
        .replace(/[\r\n\t<>]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 24);
      const stageName = STAGE_NAMES[body.stageId];
      const vehicleName = VEHICLE_NAMES[body.vehicleId];
      const distance = Number(body.distance);
      const flips = Number(body.flips ?? 0);
      const maxCombo = Number(body.maxCombo ?? 1);
      const isNewRecord = Boolean(body.isNewRecord);

      if (
        driverName.length < 2 ||
        !stageName ||
        !vehicleName ||
        !Number.isInteger(distance) ||
        distance < 10 ||
        distance > 250000 ||
        !Number.isInteger(flips) ||
        flips < 0 ||
        flips > 2000 ||
        !Number.isInteger(maxCombo) ||
        maxCombo < 1 ||
        maxCombo > 10
      ) {
        return Response.json({ ok: false, reason: 'invalid_input' }, { status: 400, headers: corsHeaders });
      }

      const headerTag = isNewRecord ? '🏆 <b>CRESTLINE CLIMB — NEW BEST!</b>' : '🏁 <b>CRESTLINE CLIMB — SCORE SHARE</b>';
      const stuntDetails = maxCombo > 1 ? `${flips} Flips · ${maxCombo}x Combo` : `${flips} Flips`;
      const messageHtml = [
        headerTag,
        `👤 Driver: <b>${escapeHtml(driverName)}</b>`,
        `📏 Distance: <b>${distance.toLocaleString('en-US')}m</b>`,
        `⛰️ Stage: <b>${escapeHtml(stageName)}</b>`,
        `🚙 Vehicle: <b>${escapeHtml(vehicleName)}</b>`,
        `🔥 Stunts: <b>${escapeHtml(stuntDetails)}</b>`,
      ].join('\n');

      const tgRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(env.TELEGRAM_BOT_TOKEN)}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: env.TELEGRAM_CHAT_ID,
            text: messageHtml,
            parse_mode: 'HTML',
            disable_web_page_preview: true,
          }),
        }
      );

      if (!tgRes.ok) {
        return Response.json({ ok: false, reason: 'relay_error' }, { status: 502, headers: corsHeaders });
      }
      return Response.json({ ok: true }, { headers: corsHeaders });
    }

    return Response.json({ ok: false, reason: 'not_found' }, { status: 404, headers: corsHeaders });
  },
};
