// ─────────────────────────────────────────────────────────────────────────
// GET /api/share-alert?k=<REPORT_KEY>[&dry=1]
//
// Emails Danny when someone uses a PIN-gated share pack that has
// `alert: true` in functions/_lib/share-docs.js: who logged in (anonymous
// daily visitor id, device, country), what they opened and which fault-finder
// steps they took, plus any wrong-PIN attempts.
//
// Fired every 10 minutes by the cron Worker orion-site-daily-report
// (site-report-worker/). One email per visit: a batch is sent only once every
// visitor in it has been idle for IDLE_MIN, or once its oldest event is
// MAX_WAIT_MIN old, so a long visit still reports.
//
// State: table share_alert_state (slug, last_at) in SNAG_DB = last event sent.
// dry=1 returns what would be sent without sending or moving the marker.
// ─────────────────────────────────────────────────────────────────────────
import { DOCS } from '../_lib/share-docs.js';

const TO_EMAIL = 'danny.grigg@orionmis.co.uk';
const FROM_VERIFIED = 'Orion Portal <forms@orionmis.co.uk>';
const FROM_FALLBACK = 'Orion Portal <onboarding@resend.dev>';
const IDLE_MIN = 10;
const MAX_WAIT_MIN = 60;

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const uk = (iso) => new Date(iso).toLocaleString('en-GB', { timeZone: 'Europe/London', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const ukTime = (iso) => new Date(iso).toLocaleTimeString('en-GB', { timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit' });

function describe(ev, target) {
  const t = target ? `“${target}”` : '';
  switch (ev) {
    case 'login': return 'Logged in with the PIN';
    case 'view': return 'Opened the portal page';
    case 'open': return `Opened ${t}`;
    case 'ff-symptom': return `Fault finder · chose symptom ${t}`;
    case 'ff-answer': return `Fault finder · answered ${t}`;
    case 'ff-fix': return `Fault finder · reached fix ${t}`;
    case 'ff-call': return `Fault finder · told to call Orion ${t}`;
    case 'ff-diagram': return `Fault finder · opened wiring diagram ${target || ''}`;
    default: return `${ev} ${t}`;
  }
}

async function collect(db, slug, now) {
  await db.prepare('CREATE TABLE IF NOT EXISTS share_alert_state (slug TEXT PRIMARY KEY, last_at TEXT NOT NULL)').run();
  const st = await db.prepare('SELECT last_at FROM share_alert_state WHERE slug = ?').bind(slug).first();
  if (!st) {
    // first run: start from now, no backlog
    await db.prepare('INSERT INTO share_alert_state (slug, last_at) VALUES (?, ?)').bind(slug, now.toISOString()).run();
    return null;
  }
  const since = st.last_at;
  const evs = (await db.prepare('SELECT at, ev, target, device, visitor, country FROM share_events WHERE slug = ? AND at > ? ORDER BY at')
    .bind(slug, since).all()).results || [];
  let fails = [];
  try {
    fails = (await db.prepare('SELECT at FROM pin_fails WHERE scope = ? AND at > ? ORDER BY at').bind('share:' + slug, since).all()).results || [];
  } catch { /* table may not exist */ }
  if (!evs.length && !fails.length) return null;

  const all = [...evs.map((e) => e.at), ...fails.map((f) => f.at)].sort();
  const newest = all[all.length - 1], oldest = all[0];
  const idle = now - new Date(newest) >= IDLE_MIN * 60e3;
  const overdue = now - new Date(oldest) >= MAX_WAIT_MIN * 60e3;
  if (!idle && !overdue) return null;
  return { slug, since, evs, fails, newest };
}

function render(batches) {
  const parts = [], lines = [];
  for (const b of batches) {
    const title = (DOCS[b.slug] && (DOCS[b.slug].alertName || DOCS[b.slug].title)) || b.slug;
    const byV = new Map();
    for (const e of b.evs) { if (!byV.has(e.visitor)) byV.set(e.visitor, []); byV.get(e.visitor).push(e); }
    let html = `<h2 style="font:700 18px Arial,sans-serif;color:#060A16;margin:18px 0 6px">${esc(title)}</h2>`;
    lines.push(`== ${title} ==`);
    for (const [v, list] of byV) {
      const d = list[0];
      html += `<p style="font:600 13px Arial,sans-serif;color:#060A16;margin:12px 0 4px">Visitor ${esc(v)} · ${esc(d.device || '?')} · ${esc(d.country || '?')} · ${uk(d.at)} to ${ukTime(list[list.length - 1].at)}</p>`;
      html += '<table style="border-collapse:collapse;font:13px Arial,sans-serif;color:#1E2533">';
      lines.push(`Visitor ${v} (${d.device || '?'}, ${d.country || '?'})`);
      for (const e of list) {
        html += `<tr><td style="padding:3px 12px 3px 0;color:#3A6FB0;white-space:nowrap;vertical-align:top">${ukTime(e.at)}</td><td style="padding:3px 0">${esc(describe(e.ev, e.target))}</td></tr>`;
        lines.push(`  ${ukTime(e.at)}  ${describe(e.ev, e.target)}`);
      }
      html += '</table>';
    }
    if (b.fails.length) {
      const f = `${b.fails.length} wrong PIN attempt${b.fails.length > 1 ? 's' : ''}: ${b.fails.map((x) => ukTime(x.at)).join(', ')}`;
      html += `<p style="font:13px Arial,sans-serif;color:#B25E00;margin:10px 0">${esc(f)}</p>`;
      lines.push(f);
    }
    parts.push(html);
  }
  const html = `<div style="max-width:640px">${parts.join('')}<p style="font:11px Arial,sans-serif;color:#8A97AD;margin-top:20px">Visitor ids are anonymous and change daily. Times are UK time. Full log: the staff visit log on the portal page.</p></div>`;
  return { html, text: lines.join('\n') };
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const expected = (env.REPORT_KEY || '').trim();
  if (!expected || (url.searchParams.get('k') || '').trim() !== expected) return new Response('Not found', { status: 404 });
  const db = env.SNAG_DB;
  const now = new Date();
  const batches = [];
  for (const [slug, doc] of Object.entries(DOCS)) {
    if (!doc.alert) continue;
    const b = await collect(db, slug, now);
    if (b) batches.push(b);
  }
  if (!batches.length) return Response.json({ sent: 0 });

  const { html, text } = render(batches);
  const n = batches.reduce((a, b) => a + new Set(b.evs.map((e) => e.visitor)).size, 0);
  const titles = batches.map((b) => (DOCS[b.slug].alertName || DOCS[b.slug].title || b.slug)).join(', ');
  const subject = n ? `Portal visit: ${titles} · ${n} visitor${n > 1 ? 's' : ''}` : `Portal: wrong PIN attempts on ${titles}`;
  if (url.searchParams.get('dry')) return new Response(`<p><b>${esc(subject)}</b></p>` + html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });

  const post = (from) => fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: [env.REPORT_TO || TO_EMAIL], subject, html, text }),
  });
  let res = await post(FROM_VERIFIED);
  if (!res.ok) res = await post(FROM_FALLBACK);
  if (!res.ok) return Response.json({ sent: 0, error: `Resend ${res.status}: ${(await res.text()).slice(0, 200)}` }, { status: 500 });

  for (const b of batches) await db.prepare('UPDATE share_alert_state SET last_at = ? WHERE slug = ?').bind(b.newest, b.slug).run();
  return Response.json({ sent: batches.length, subject });
}
