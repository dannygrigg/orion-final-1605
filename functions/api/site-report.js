// ─────────────────────────────────────────────────────────────────────────
// GET /api/site-report?k=<REPORT_KEY>[&dry=1][&days=1]
//
// Daily website performance email. Lives here (not in the cron Worker)
// because this project already holds the D1 binding, the Resend key and
// the analytics token. The Worker in site-report-worker/ only calls it.
//
// Sources, all read-only:
//   1. Cloudflare Web Analytics (GraphQL rumPageloadEventsAdaptiveGroups)
//      - real browsers only, page views, visits, top pages, referrers,
//        countries, devices. Live from 9 Dec 2026 (RUM mode fixed).
//   2. Cloudflare zone analytics (GraphQL httpRequests1dGroups)
//      - every request incl. bots; requests + unique IPs for context.
//   3. D1 site_events (first-party click events from /api/event),
//      form_submissions (/api/submit) and campaign_clicks (/go/<slug>).
//
// Secrets on the Pages project: CF_API_TOKEN (Account Analytics Read +
// Zone Analytics Read on orionmis.co.uk), CF_ZONE_ID, REPORT_KEY,
// RESEND_API_KEY (already set for the form engine).
// dry=1 returns the HTML instead of emailing it, for checking in a browser.
// ─────────────────────────────────────────────────────────────────────────

const ACCOUNT_TAG = 'b493991411b8c2ae6d214ae23dcb937e';
const ZONE_TAG = '8f6d0368a3cdf2009c643cd276ef6fb6'; // orionmis.co.uk zone id (not secret)
const SITE_HOST = 'orionmis.co.uk';
const TO_EMAIL = 'danny.grigg@orionmis.co.uk';
const FROM_VERIFIED = 'Orion Website <forms@orionmis.co.uk>';
const FROM_FALLBACK = 'Orion Website <onboarding@resend.dev>';

// Events that count as a lead action in the headline figures. Everything
// else (outbound links, downloads, navigation) is still listed below them.
// TODO(human): decide which event names count as a lead action.
const LEAD_EVENTS = [];

const BLUE = '#3AA0FF';
const INK = '#060A16';
const PANEL = '#0D1526';
const RULE = '#1C2740';
const TEXT = '#E6ECF5';
const MUTED = '#8A97AD';

// ── helpers ──────────────────────────────────────────────────────────────
const iso = (d) => d.toISOString().slice(0, 10);
const pct = (a, b) => (b ? Math.round(((a - b) / b) * 100) : null);
const fmt = (n) => (n == null ? '—' : Number(n).toLocaleString('en-GB'));
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function ukDate(d) {
  return new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/London', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(d);
}

async function gql(env, query, variables) {
  const res = await fetch('https://api.cloudflare.com/client/v4/graphql', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.CF_API_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const data = await res.json();
  if (!res.ok || data.errors) throw new Error('GraphQL: ' + JSON.stringify(data.errors || data).slice(0, 400));
  return data.data;
}

// ── 1. Web Analytics (real browsers) ─────────────────────────────────────
async function rum(env, from, to) {
  const q = `query($acct: String!, $filter: AccountRumPageloadEventsAdaptiveGroupsFilter_InputObject!) {
    viewer { accounts(filter: {accountTag: $acct}) {
      totals: rumPageloadEventsAdaptiveGroups(limit: 1, filter: $filter) { count sum { visits } }
      pages: rumPageloadEventsAdaptiveGroups(limit: 12, filter: $filter, orderBy: [count_DESC]) { count dimensions { requestPath } }
      refs: rumPageloadEventsAdaptiveGroups(limit: 8, filter: $filter, orderBy: [count_DESC]) { count dimensions { refererHost } }
      countries: rumPageloadEventsAdaptiveGroups(limit: 6, filter: $filter, orderBy: [count_DESC]) { count dimensions { countryName } }
      devices: rumPageloadEventsAdaptiveGroups(limit: 4, filter: $filter, orderBy: [count_DESC]) { count dimensions { deviceType } }
    } }
  }`;
  const filter = { requestHost: SITE_HOST, date_geq: from, date_leq: to };
  const d = await gql(env, q, { acct: ACCOUNT_TAG, filter });
  const a = d.viewer.accounts[0];
  const t = a.totals[0] || { count: 0, sum: { visits: 0 } };
  return {
    pageviews: t.count || 0,
    visits: (t.sum && t.sum.visits) || 0,
    pages: a.pages.map((r) => [r.dimensions.requestPath, r.count]),
    refs: a.refs.map((r) => [r.dimensions.refererHost || '(direct)', r.count]),
    countries: a.countries.map((r) => [r.dimensions.countryName, r.count]),
    devices: a.devices.map((r) => [r.dimensions.deviceType, r.count]),
  };
}

// ── 2. Zone analytics (all requests incl. bots) ──────────────────────────
async function zone(env, from, to) {
  const q = `query($zone: String!, $from: Date!, $to: Date!) {
    viewer { zones(filter: {zoneTag: $zone}) {
      httpRequests1dGroups(limit: 40, filter: {date_geq: $from, date_leq: $to}) { sum { requests pageViews } uniq { uniques } }
    } }
  }`;
  const d = await gql(env, q, { zone: env.CF_ZONE_ID || ZONE_TAG, from, to });
  const rows = d.viewer.zones[0].httpRequests1dGroups;
  return rows.reduce((acc, r) => ({
    requests: acc.requests + (r.sum.requests || 0),
    pageViews: acc.pageViews + (r.sum.pageViews || 0),
    uniques: acc.uniques + (r.uniq.uniques || 0),
  }), { requests: 0, pageViews: 0, uniques: 0 });
}

// ── 3. D1: clicks, forms, campaign links ─────────────────────────────────
async function d1(env, from, to) {
  const db = env.SNAG_DB;
  const range = [from + 'T00:00:00.000Z', to + 'T23:59:59.999Z'];
  const safe = async (sql, binds) => {
    try { return (await db.prepare(sql).bind(...binds).all()).results || []; } catch (e) { return []; }
  };
  const byName = await safe('SELECT name, COUNT(*) n FROM site_events WHERE ts BETWEEN ?1 AND ?2 GROUP BY name ORDER BY n DESC', range);
  const byPage = await safe('SELECT page, name, COUNT(*) n FROM site_events WHERE ts BETWEEN ?1 AND ?2 GROUP BY page, name ORDER BY n DESC LIMIT 12', range);
  const forms = await safe('SELECT COUNT(*) n FROM form_submissions WHERE ts BETWEEN ?1 AND ?2', range);
  const campaign = await safe('SELECT slug, COUNT(*) n FROM campaign_clicks WHERE ts BETWEEN ?1 AND ?2 GROUP BY slug ORDER BY n DESC', range);
  return {
    byName: byName.map((r) => [r.name, r.n]),
    byPage: byPage.map((r) => [r.page + '  ·  ' + r.name, r.n]),
    forms: forms.length ? forms[0].n : 0,
    campaign: campaign.map((r) => [r.slug, r.n]),
    leads: byName.filter((r) => LEAD_EVENTS.includes(r.name)).reduce((s, r) => s + r.n, 0),
  };
}

// ── report assembly ──────────────────────────────────────────────────────
async function build(env, days) {
  const now = new Date();
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - 1));
  const start = new Date(end.getTime() - (days - 1) * 86400000);
  const prevEnd = new Date(start.getTime() - 86400000);
  const prevStart = new Date(prevEnd.getTime() - (days - 1) * 86400000);
  const weekStart = new Date(end.getTime() - 6 * 86400000);

  const errors = [];
  const tryIt = async (fn, fallback) => { try { return await fn(); } catch (e) { errors.push(e.message); return fallback; } };

  const [cur, prev, week, z, zWeek, ev, evWeek] = await Promise.all([
    tryIt(() => rum(env, iso(start), iso(end)), null),
    tryIt(() => rum(env, iso(prevStart), iso(prevEnd)), null),
    tryIt(() => rum(env, iso(weekStart), iso(end)), null),
    tryIt(() => zone(env, iso(start), iso(end)), null),
    tryIt(() => zone(env, iso(weekStart), iso(end)), null),
    tryIt(() => d1(env, iso(start), iso(end)), null),
    tryIt(() => d1(env, iso(weekStart), iso(end)), null),
  ]);

  return { start, end, days, cur, prev, week, z, zWeek, ev, evWeek, errors, label: days === 1 ? ukDate(end) : `${iso(start)} to ${iso(end)}` };
}

function statCell(label, value, delta) {
  const d = delta == null ? '' : `<div style="font:12px/1.4 'IBM Plex Mono',Consolas,monospace;color:${delta >= 0 ? '#5BD38A' : '#FF7A7A'};margin-top:4px">${delta >= 0 ? '+' : ''}${delta}% vs prior</div>`;
  return `<td style="padding:14px 16px;border-left:3px solid ${BLUE};background:${PANEL};vertical-align:top">
    <div style="font:11px/1.4 'IBM Plex Mono',Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:${MUTED}"><span style="color:${BLUE}">▮</span> ${label}</div>
    <div style="font:700 30px/1.1 'Space Grotesk',Arial,sans-serif;letter-spacing:-.02em;color:${TEXT};margin-top:6px">${value}</div>${d}</td>`;
}

function listBlock(title, rows, max) {
  if (!rows || !rows.length) return '';
  const top = rows[0][1] || 1;
  const lines = rows.slice(0, max || 10).map(([k, n]) => `<tr>
    <td style="padding:5px 0;font:13px/1.4 'IBM Plex Mono',Consolas,monospace;color:${TEXT};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:360px">${esc(k)}</td>
    <td style="padding:5px 10px;width:120px"><div style="height:6px;background:${BLUE};width:${Math.max(4, Math.round((n / top) * 100))}%"></div></td>
    <td style="padding:5px 0;font:13px 'IBM Plex Mono',Consolas,monospace;color:${TEXT};text-align:right;width:60px">${fmt(n)}</td></tr>`).join('');
  return `<div style="margin-top:26px">
    <div style="font:11px/1.4 'IBM Plex Mono',Consolas,monospace;letter-spacing:.14em;text-transform:uppercase;color:${MUTED};margin-bottom:8px"><span style="color:${BLUE}">▮</span> ${title}</div>
    <table cellpadding="0" cellspacing="0" style="width:100%;border-collapse:collapse">${lines}</table></div>`;
}

function html(r) {
  const c = r.cur || { pageviews: 0, visits: 0 };
  const p = r.prev || { pageviews: 0, visits: 0 };
  const w = r.week || { pageviews: 0, visits: 0, pages: [], refs: [], countries: [], devices: [] };
  const ev = r.ev || { byName: [], byPage: [], forms: 0, campaign: [], leads: 0 };
  const evw = r.evWeek || ev;
  const title = r.days === 1 ? `Website <span style="color:${BLUE}">yesterday</span>` : `Website <span style="color:${BLUE}">last ${r.days} days</span>`;

  return `<!DOCTYPE html><html><body style="margin:0;background:${INK};padding:24px 12px">
  <table cellpadding="0" cellspacing="0" style="max-width:640px;margin:0 auto;width:100%;background:${INK};color:${TEXT};font-family:'Space Grotesk',Arial,sans-serif">
  <tr><td style="padding:0 0 18px;border-bottom:1px solid ${RULE}">
    <div style="font:11px/1.4 'IBM Plex Mono',Consolas,monospace;letter-spacing:.16em;text-transform:uppercase;color:${MUTED}"><span style="color:${BLUE}">▮</span> Orion MIS · orionmis.co.uk · daily report</div>
    <div style="font:700 28px/1.1 'Space Grotesk',Arial,sans-serif;letter-spacing:-.02em;margin-top:8px">${title}</div>
    <div style="font:13px 'IBM Plex Mono',Consolas,monospace;color:${MUTED};margin-top:6px">${esc(r.label)}</div>
  </td></tr>
  <tr><td style="padding-top:18px">
    <table cellpadding="0" cellspacing="6" style="width:100%;border-collapse:separate"><tr>
      ${statCell('Page views', fmt(c.pageviews), pct(c.pageviews, p.pageviews))}
      ${statCell('Visits', fmt(c.visits), pct(c.visits, p.visits))}
      ${statCell('Lead actions', fmt(ev.leads), null)}
    </tr><tr>
      ${statCell('Forms', fmt(ev.forms), null)}
      ${statCell('All requests', fmt(r.z ? r.z.requests : null), null)}
      ${statCell('Unique IPs', fmt(r.z ? r.z.uniques : null), null)}
    </tr></table>
    <div style="font:12px/1.5 'IBM Plex Mono',Consolas,monospace;color:${MUTED};margin-top:8px">Page views and visits are real browsers (Web Analytics). Requests and unique IPs include bots and crawlers (zone analytics).</div>
    ${listBlock('Clicks yesterday', ev.byName, 10)}
    ${listBlock('Clicks by page yesterday', ev.byPage, 10)}
    ${listBlock('Campaign links yesterday', ev.campaign, 6)}
    <div style="margin-top:30px;padding-top:18px;border-top:1px solid ${RULE};font:700 20px/1.2 'Space Grotesk',Arial,sans-serif;letter-spacing:-.02em">Last <span style="color:${BLUE}">7 days</span> <span style="font:13px 'IBM Plex Mono',Consolas,monospace;color:${MUTED};font-weight:400">· ${fmt(w.pageviews)} page views · ${fmt(w.visits)} visits · ${fmt(r.zWeek ? r.zWeek.requests : null)} requests</span></div>
    ${listBlock('Top pages', w.pages, 12)}
    ${listBlock('Referrers', w.refs, 8)}
    ${listBlock('Countries', w.countries, 6)}
    ${listBlock('Devices', w.devices, 4)}
    ${listBlock('Clicks (7 days)', evw.byName, 10)}
    ${r.errors.length ? `<div style="margin-top:24px;font:12px/1.5 'IBM Plex Mono',Consolas,monospace;color:#FF7A7A">Source errors: ${esc(r.errors.join(' | '))}</div>` : ''}
    <div style="margin-top:30px;padding-top:14px;border-top:1px solid ${RULE};font:11px/1.6 'IBM Plex Mono',Consolas,monospace;color:${MUTED}">
      Dashboard: dash.cloudflare.com → Observability → Analytics → Web analytics → orionmis.co.uk<br>
      Generated ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC by functions/api/site-report.js
    </div>
  </td></tr></table></body></html>`;
}

function text(r) {
  const c = r.cur || { pageviews: 0, visits: 0 };
  const ev = r.ev || { byName: [], forms: 0, leads: 0 };
  const w = r.week || { pageviews: 0, visits: 0, pages: [] };
  const lines = [
    `ORION WEBSITE — ${r.label}`,
    `Page views ${fmt(c.pageviews)} · Visits ${fmt(c.visits)} · Lead actions ${fmt(ev.leads)} · Forms ${fmt(ev.forms)}`,
    r.z ? `All requests ${fmt(r.z.requests)} · Unique IPs ${fmt(r.z.uniques)} (incl. bots)` : '',
    '',
    'Clicks: ' + (ev.byName.length ? ev.byName.map(([k, n]) => `${k} ${n}`).join(', ') : 'none'),
    '',
    `Last 7 days: ${fmt(w.pageviews)} page views · ${fmt(w.visits)} visits`,
    'Top pages: ' + w.pages.slice(0, 8).map(([k, n]) => `${k} ${n}`).join(', '),
  ];
  if (r.errors.length) lines.push('', 'Source errors: ' + r.errors.join(' | '));
  return lines.join('\n');
}

async function send(env, r) {
  const subject = `Website ${r.days === 1 ? 'yesterday' : `last ${r.days} days`}: ${fmt((r.cur || {}).pageviews)} views, ${fmt((r.cur || {}).visits)} visits, ${fmt((r.ev || {}).leads)} lead actions`;
  const post = (from) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [env.REPORT_TO || TO_EMAIL], subject, html: html(r), text: text(r) }),
  });
  let res = await post(FROM_VERIFIED);
  if (!res.ok) res = await post(FROM_FALLBACK);
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return res.json();
}

export async function onRequestGet(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const key = (url.searchParams.get('k') || '').trim();
  const expected = (env.REPORT_KEY || '').trim();
  if (!expected || key !== expected) return new Response('Not found', { status: 404 });

  const days = Math.min(31, Math.max(1, parseInt(url.searchParams.get('days') || '1', 10) || 1));
  const r = await build(env, days);

  if (url.searchParams.get('dry')) {
    return new Response(html(r), { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  try {
    const sent = await send(env, r);
    return new Response(JSON.stringify({ sent: sent.id || true, label: r.label, pageviews: (r.cur || {}).pageviews, errors: r.errors }), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ sent: false, error: e.message, errors: r.errors }), { status: 500, headers: { 'Content-Type': 'application/json' } });
  }
}
