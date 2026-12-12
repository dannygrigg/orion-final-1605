// ─────────────────────────────────────────────────────────────────────────
// Orion website daily report — cron trigger Worker.
//
// Pages Functions cannot run cron, so this Worker just fires the report
// endpoint that lives in the site repo (functions/api/site-report.js),
// which has the D1 binding, the Resend key and the analytics token.
//
// Deploy (from this folder):   npx wrangler deploy
// Secret (once):               npx wrangler secret put REPORT_KEY
//                              (same value as REPORT_KEY on the Pages project)
// Manual run:                  GET <worker url>/?key=<REPORT_KEY>
// ─────────────────────────────────────────────────────────────────────────

const REPORT_URL = 'https://orionmis.co.uk/api/site-report';
const ALERT_URL = 'https://orionmis.co.uk/api/share-alert';   // share-portal visit emails, every 10 min
// One cron (every 10 min, free-plan limit is 5 crons per account): the 06:30 UTC tick also sends the daily report.
const isDailySlot = (t) => { const d = new Date(t); return d.getUTCHours() === 6 && d.getUTCMinutes() >= 30 && d.getUTCMinutes() < 40; };

async function trigger(env, url = REPORT_URL) {
  const res = await fetch(url + '?k=' + encodeURIComponent((env.REPORT_KEY || '').trim()), {
    headers: { 'User-Agent': 'orion-site-daily-report/1.0' },
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`Report failed: ${res.status} ${text.slice(0, 300)}`);
  return text;
}

export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(trigger(env, ALERT_URL));
    if (isDailySlot(event.scheduledTime)) ctx.waitUntil(trigger(env, REPORT_URL));
  },

  async fetch(request, env) {
    const key = (new URL(request.url).searchParams.get('key') || '').trim();
    const expected = (env.REPORT_KEY || '').trim();
    if (!expected || key !== expected) {
      return new Response(expected ? 'Not authorised' : 'REPORT_KEY secret not set', { status: 401 });
    }
    try {
      return new Response(await trigger(env), { headers: { 'Content-Type': 'application/json' } });
    } catch (e) {
      return new Response('Failed: ' + e.message, { status: 500 });
    }
  },
};
