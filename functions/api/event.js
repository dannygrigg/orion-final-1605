// ─────────────────────────────────────────────────────────────────────────
// POST /api/event — first-party click events (no cookies, no IP, no IDs).
//
// Cloudflare Web Analytics counts page views; it cannot count clicks. GA4
// was never configured and would only see visitors who accept cookies.
// This endpoint takes the small set of actions the business cares about
// (calls, emails, sketch tool, solution builder, booked calls, downloads,
// outbound links) from site.js and stores them in D1 (site_events, in the
// existing SNAG_DB binding). The daily site report reads them back.
//
// Body: JSON {n: name, p: page path, t: target, r: referrer host}
// sent with navigator.sendBeacon as text/plain so there is no preflight.
// Internal PIN-gated tools are never logged (same list as the beacon).
// ─────────────────────────────────────────────────────────────────────────

const ALLOWED_HOSTS = new Set(['orionmis.co.uk', 'www.orionmis.co.uk']);
const UNTRACKED = /^\/(live-|track-|apc-p1-|helios-t-|jess-f-|wss-visit-|lemon|share\/|api\/|go\/)/;
const NAME_RE = /^[a-z0-9_-]{1,40}$/;

const CREATE_SQL =
  'CREATE TABLE IF NOT EXISTS site_events (' +
  'id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT, name TEXT, page TEXT, ' +
  'target TEXT, country TEXT, device TEXT, referer TEXT)';

function deviceOf(ua) {
  if (/iPad|Tablet/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone/i.test(ua)) return 'mobile';
  return 'desktop';
}

function originHost(request) {
  const src = request.headers.get('Origin') || request.headers.get('Referer') || '';
  try { return new URL(src).hostname.toLowerCase(); } catch (e) { return ''; }
}

export async function onRequestPost(context) {
  const { request, env } = context;
  if (!ALLOWED_HOSTS.has(originHost(request))) return new Response(null, { status: 204 });

  let body;
  try { body = JSON.parse(await request.text()); } catch (e) { return new Response(null, { status: 204 }); }

  const name = String(body.n || '').toLowerCase();
  const page = String(body.p || '').slice(0, 120);
  const target = String(body.t || '').slice(0, 200);
  const referer = String(body.r || '').slice(0, 120);
  if (!NAME_RE.test(name) || !page.startsWith('/') || UNTRACKED.test(page)) {
    return new Response(null, { status: 204 });
  }

  const row = [
    new Date().toISOString(),
    name,
    page,
    target,
    (request.cf && request.cf.country) || '',
    deviceOf(request.headers.get('User-Agent') || ''),
    referer,
  ];
  const insert = () =>
    env.SNAG_DB.prepare(
      'INSERT INTO site_events (ts, name, page, target, country, device, referer) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7)',
    ).bind(...row).run();

  context.waitUntil((async () => {
    try { await insert(); }
    catch (e) {
      try { await env.SNAG_DB.exec(CREATE_SQL); await insert(); } catch (e2) { /* never fail the page */ }
    }
  })());

  return new Response(null, { status: 204 });
}

export function onRequest() {
  return new Response('Method not allowed', { status: 405 });
}
