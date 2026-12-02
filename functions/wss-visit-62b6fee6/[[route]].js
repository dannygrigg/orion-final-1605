// ─────────────────────────────────────────────────────────────────────────
// WS Solutions / PerfectDraft site-visit checklist — PIN gate + save API
// (Cloudflare Pages Function). ORI-WSS-CHK-001.
//
// Every request under /wss-visit-62b6fee6/ goes through here:
//   POST /login        → check PIN, set HttpOnly cookie (30 days)
//   GET  /api/state    → { data, updated_at } for the checklist
//   PUT  /api/state    → save { data } (whole checklist, last write wins)
//   GET  /api/photos   → list photos (no image data)
//   POST /api/photo?item=&key=  → upload one JPEG (raw body)
//   GET  /api/photo/:id → the image;  DELETE → soft delete
//   anything else      → the static page (only after the PIN check)
//
// Storage: reuses the D1 binding SNAG_DB (already bound on this project
// for the APC snag tool) with its own table, site_checklists. Each save
// also writes a row to site_checklist_history so nothing is ever lost.
// If the binding is missing the page still works from browser storage.
//
// Shared PIN: set env var WSS_CHK_PIN on the project to override.
// ─────────────────────────────────────────────────────────────────────────

const DEFAULT_PIN = '607690';
const TOKEN_SALT = 'orion-wss-visit-v1';
const BASE = '/wss-visit-62b6fee6';
const DOC_ID = 'ORI-WSS-CHK-001';
const MAX_BYTES = 200_000;
const MAX_PHOTO = 1_400_000; // base64 grows ~33%, keeps rows under D1's 2 MB limit

async function sha256hex(str) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

const pinOf = env => (env.WSS_CHK_PIN || DEFAULT_PIN).trim();

const baseHeaders = { 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex, nofollow' };

const json = (data, status = 200, extra = {}) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', ...baseHeaders, ...extra },
  });

async function ensureSchema(db) {
  if (globalThis.__wssChkSchema) return;
  await db.batch([
    db.prepare(`CREATE TABLE IF NOT EXISTS site_checklists (
      id TEXT PRIMARY KEY,
      data TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )`),
    db.prepare(`CREATE TABLE IF NOT EXISTS site_checklist_history (
      hid INTEGER PRIMARY KEY AUTOINCREMENT,
      id TEXT NOT NULL,
      data TEXT NOT NULL,
      saved_at TEXT NOT NULL
    )`),
    // Photos: JPEG (compressed on the phone) stored as base64 text.
    // Removing a photo only sets deleted_at — nothing is hard-deleted.
    db.prepare(`CREATE TABLE IF NOT EXISTS site_checklist_photos (
      pid INTEGER PRIMARY KEY AUTOINCREMENT,
      doc TEXT NOT NULL,
      item TEXT NOT NULL,
      client_key TEXT,
      mime TEXT NOT NULL,
      bytes INTEGER NOT NULL,
      b64 TEXT NOT NULL,
      created_at TEXT NOT NULL,
      deleted_at TEXT
    )`),
  ]);
  globalThis.__wssChkSchema = true;
}

const PIN_PAGE = `<!DOCTYPE html>
<html lang="en-GB"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow"><meta name="theme-color" content="#060A16">
<title>Orion · Site visit</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@600&family=IBM+Plex+Mono:wght@500&family=Inter:wght@400;500&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0;padding:0}
body{background:#060A16;color:#F4F7FC;font-family:Inter,system-ui,sans-serif;min-height:100vh;display:flex;flex-direction:column;
background-image:linear-gradient(rgba(150,180,230,.06) 1px,transparent 1px),linear-gradient(90deg,rgba(150,180,230,.06) 1px,transparent 1px);background-size:46px 46px}
header{padding:20px;border-bottom:1px solid rgba(150,180,230,.18)}
header img{height:26px}
main{flex:1;display:flex;justify-content:center;padding:16vh 20px 0}
.card{width:100%;max-width:340px;text-align:center}
.k{font-family:'IBM Plex Mono',monospace;font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#3AA0FF;margin-bottom:10px}
h1{font-family:'Space Grotesk',sans-serif;font-weight:600;font-size:24px;letter-spacing:-.02em;margin-bottom:6px}
p{color:#8592AD;font-size:14px;margin-bottom:22px}
input{width:100%;background:#101C36;border:1px solid rgba(150,180,230,.25);color:#F4F7FC;font-family:'IBM Plex Mono',monospace;font-size:28px;letter-spacing:10px;text-align:center;padding:12px;border-radius:10px}
input:focus{outline:none;border-color:#3AA0FF}
button{width:100%;margin-top:14px;background:#3AA0FF;border:0;color:#060A16;font-weight:600;font-size:15px;padding:13px 0;border-radius:10px;cursor:pointer}
#err{color:#FF8A7A;font-size:13px;margin-top:12px;min-height:20px;font-family:'IBM Plex Mono',monospace}
</style></head><body>
<header><img src="/images/orion-logo-white.png" alt="Orion" onerror="this.outerHTML='<b style=&quot;font-family:Space Grotesk;letter-spacing:.1em&quot;>ORION</b>'"></header>
<main><div class="card">
<div class="k">ORI-WSS-CHK-001</div>
<h1>Site visit checklist</h1>
<p>Private to Orion. Enter the PIN.</p>
<input id="pin" type="password" inputmode="numeric" autocomplete="one-time-code" maxlength="8" placeholder="&bull;&bull;&bull;&bull;&bull;&bull;" autofocus>
<button id="go">Unlock</button>
<div id="err"></div>
</div></main>
<script>
var pin=document.getElementById('pin'),err=document.getElementById('err');
async function login(){err.textContent='';
 try{var r=await fetch('${BASE}/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({pin:pin.value})});
  if(r.ok){location.reload();return}
  var d=await r.json().catch(function(){return{}});err.textContent=d.error||'Wrong PIN';pin.value='';pin.focus();
 }catch(e){err.textContent='No signal — try again'}}
document.getElementById('go').addEventListener('click',login);
pin.addEventListener('keydown',function(e){if(e.key==='Enter')login()});
</script></body></html>`;

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const path = url.pathname.replace(/\/+$/, '');
  const token = await sha256hex(pinOf(env) + TOKEN_SALT);

  if (method === 'POST' && path === `${BASE}/login`) {
    let pin = '';
    try { pin = String((await request.json()).pin || '').trim(); } catch {}
    if (pin !== pinOf(env)) return json({ error: 'Wrong PIN' }, 401);
    return json({ ok: true }, 200, {
      'Set-Cookie': `wssv_auth=${token}; Path=${BASE}; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000`,
    });
  }

  const cookies = request.headers.get('Cookie') || '';
  const authed = cookies.split(/;\s*/).includes(`wssv_auth=${token}`);

  if (path === `${BASE}/api/state`) {
    if (!authed) return json({ error: 'Not signed in' }, 401);
    const db = env.SNAG_DB;
    if (!db) return json({ error: 'No database bound', offline: true }, 503);
    await ensureSchema(db);

    if (method === 'GET') {
      const row = await db.prepare('SELECT data, updated_at FROM site_checklists WHERE id = ?').bind(DOC_ID).first();
      return json(row ? { data: JSON.parse(row.data), updated_at: row.updated_at } : { data: null, updated_at: null });
    }
    if (method === 'PUT') {
      const text = await request.text();
      if (text.length > MAX_BYTES) return json({ error: 'Too large' }, 413);
      let body;
      try { body = JSON.parse(text); } catch { return json({ error: 'Bad JSON' }, 400); }
      if (!body || typeof body.data !== 'object') return json({ error: 'Missing data' }, 400);
      const now = new Date().toISOString();
      const data = JSON.stringify(body.data);
      await db.batch([
        db.prepare(`INSERT INTO site_checklists (id, data, updated_at) VALUES (?, ?, ?)
                    ON CONFLICT(id) DO UPDATE SET data = excluded.data, updated_at = excluded.updated_at`)
          .bind(DOC_ID, data, now),
        db.prepare('INSERT INTO site_checklist_history (id, data, saved_at) VALUES (?, ?, ?)').bind(DOC_ID, data, now),
      ]);
      return json({ ok: true, updated_at: now });
    }
    return json({ error: 'Method not allowed' }, 405);
  }

  // ── photos ──
  if (path === `${BASE}/api/photos` || path.startsWith(`${BASE}/api/photo`)) {
    if (!authed) return json({ error: 'Not signed in' }, 401);
    const db = env.SNAG_DB;
    if (!db) return json({ error: 'No database bound', offline: true }, 503);
    await ensureSchema(db);

    // list
    if (method === 'GET' && path === `${BASE}/api/photos`) {
      const { results } = await db.prepare(
        'SELECT pid, item, client_key, bytes, created_at FROM site_checklist_photos WHERE doc = ? AND deleted_at IS NULL ORDER BY pid'
      ).bind(DOC_ID).all();
      return json({ photos: results });
    }

    // upload: raw JPEG body, item in ?item=, client_key makes retries idempotent
    if (method === 'POST' && path === `${BASE}/api/photo`) {
      const item = (url.searchParams.get('item') || '').slice(0, 40);
      const key = (url.searchParams.get('key') || '').slice(0, 64) || null;
      if (!/^[\w.-]+$/.test(item)) return json({ error: 'Bad item' }, 400);
      const mime = (request.headers.get('Content-Type') || '').split(';')[0];
      if (!/^image\/(jpeg|png|webp)$/.test(mime)) return json({ error: 'Images only' }, 415);
      if (key) {
        const dup = await db.prepare('SELECT pid, created_at FROM site_checklist_photos WHERE doc = ? AND client_key = ?').bind(DOC_ID, key).first();
        if (dup) return json({ ok: true, pid: dup.pid, item, created_at: dup.created_at, duplicate: true });
      }
      const buf = new Uint8Array(await request.arrayBuffer());
      if (!buf.length) return json({ error: 'Empty' }, 400);
      if (buf.length > MAX_PHOTO) return json({ error: 'Photo too large' }, 413);
      let bin = '';
      for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode.apply(null, buf.subarray(i, i + 0x8000));
      const now = new Date().toISOString();
      const res = await db.prepare(
        'INSERT INTO site_checklist_photos (doc, item, client_key, mime, bytes, b64, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).bind(DOC_ID, item, key, mime, buf.length, btoa(bin), now).run();
      return json({ ok: true, pid: res.meta.last_row_id, item, created_at: now });
    }

    const m = path.match(new RegExp(`^${BASE}/api/photo/(\\d+)$`));
    if (m) {
      const pid = Number(m[1]);
      if (method === 'GET') {
        const row = await db.prepare('SELECT mime, b64 FROM site_checklist_photos WHERE pid = ? AND doc = ? AND deleted_at IS NULL').bind(pid, DOC_ID).first();
        if (!row) return json({ error: 'Not found' }, 404);
        const raw = atob(row.b64);
        const out = new Uint8Array(raw.length);
        for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        return new Response(out, {
          headers: { 'Content-Type': row.mime, 'Cache-Control': 'private, max-age=604800, immutable', 'X-Robots-Tag': 'noindex, nofollow' },
        });
      }
      if (method === 'DELETE') {
        await db.prepare('UPDATE site_checklist_photos SET deleted_at = ? WHERE pid = ? AND doc = ?').bind(new Date().toISOString(), pid, DOC_ID).run();
        return json({ ok: true });
      }
    }
    return json({ error: 'Not found' }, 404);
  }

  if (!authed) {
    return new Response(PIN_PAGE, { status: 401, headers: { 'Content-Type': 'text/html; charset=utf-8', ...baseHeaders } });
  }

  // drawing files (set-out PNG/JPG/PDF) live next to the page, still behind the PIN
  const isFile = /^[\w.-]+\.(png|jpe?g|pdf)$/i.test(path.slice(BASE.length + 1));
  const assetRes = await env.ASSETS.fetch(new URL(isFile ? path : `${BASE}/index.html`, url.origin));
  const h = new Headers(assetRes.headers);
  h.set('Cache-Control', 'no-store');
  h.set('X-Robots-Tag', 'noindex, nofollow');
  return new Response(assetRes.body, { status: assetRes.status, headers: h });
}
