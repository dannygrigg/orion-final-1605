// ─────────────────────────────────────────────────────────────────────────
// Customer document share — the register of what is behind /share/<slug>/.
//
// Not a route — exports no onRequest handler, so Pages never serves it.
//
// Why this exists: HTML attachments get stripped or quarantined by most mail
// gateways, so customer packs (interactive HTML + PDF + XLSX) are hosted here
// behind a per-document PIN and sent as a link instead.
//
// To publish a new pack:
//   1. Put the files in  share/<slug>/  — index.html is served inline, every
//      other file is served as a download under the name given below.
//   2. Add an entry here. pinHash = SHA-256 of (PIN + PIN_SALT), lower-case hex.
//      Generate one with:  python -c "import hashlib;print(hashlib.sha256(('12345678'+'orion-share-v1').encode()).hexdigest())"
//      Only the hash is committed; the PIN itself goes to the customer by phone
//      or WhatsApp, never in the same email as the link.
//   3. git push. The link is https://orionmis.co.uk/share/<slug>/
//
// Rotating a PIN = replacing pinHash (logs every device out of that document).
// Retiring a pack = deleting its entry (the files can stay; they are
// unreachable without an entry) or setting  expires  to a past date.
// ─────────────────────────────────────────────────────────────────────────

export const PIN_SALT = 'orion-share-v1';

export const DOCS = {
  'apc-sorter1-cap': {
    title: 'Sorter 1 Corrective Action Plan',
    ref: 'ORI-CAN-CAP-001 · Rev B · 24 Nov 2026',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',
    expires: null,                      // 'YYYY-MM-DD' or null
    files: {
      // served path  → { name shown on download, type }
      'plan.pdf':     { name: 'ORI-CAN-CAP-001 Rev B - APC Cannock Sorter 1 Corrective Action Plan.pdf', type: 'application/pdf' },
      'tracker.xlsx': { name: 'ORI-CAN-CAP-001 Rev B - APC Cannock Sorter 1 Corrective Action Plan (tracker).xlsx', type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
      'audit.pdf':    { name: 'ORI-CAN-CAP-001 Rev B - Site audit report - nut and bolt inspection (w-c 16 Nov 2026).pdf', type: 'application/pdf' },
    },
  },
  'apc-cannock-phase2': {
    title: 'Cannock Phase 2 · Costs and Programme',
    ref: 'Mars Line · Earth Line · upgrades',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as apc-sorter1-cap (Danny, 17 Nov 2026)
    expires: null,
    files: {
      'document.pdf': { name: 'Orion - APC Cannock Phase 2 - Costs and Programme.pdf', type: 'application/pdf' },
      'f/assets-apc-logo-2026.svg': { name: 'assets-apc-logo-2026.svg', type: 'image/svg+xml' },
      'f/assets-helix-loop-poster.jpg': { name: 'assets-helix-loop-poster.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-hall.jpg': { name: 'assets-jupiter-hall.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-live-overview.jpg': { name: 'assets-jupiter-live-overview.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-3-lanes.jpg': { name: 'renders-gallery-jup2-3-lanes.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-4-loop.jpg': { name: 'renders-gallery-jup2-4-loop.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-plan-aerial.jpg': { name: 'renders-gallery-jup2-plan-aerial.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-plan-overview.jpg': { name: 'renders-gallery-jup2-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-3-sortpoints.jpg': { name: 'renders-gallery-line2-3-sortpoints.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-4-scan.jpg': { name: 'renders-gallery-line2-4-scan.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-plan-aerial.jpg': { name: 'renders-gallery-line2-plan-aerial.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-plan-overview.jpg': { name: 'renders-gallery-line2-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-tunnel-front.jpg': { name: 'renders-tunnel-tunnel-front.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-tunnel-hero.jpg': { name: 'renders-tunnel-tunnel-hero.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-tunnel-side.jpg': { name: 'renders-tunnel-tunnel-side.jpg', type: 'image/jpeg' },
      'presentation.pptx': { name: 'Orion - APC Cannock Phase 2 - Costs and Programme.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    },
  },
  'apc-cannock-phase2-v2': {
    title: 'Cannock Phase 2 · v2 (working)',
    neutral: true,                      // PIN screen shows no Orion branding
    ref: 'Mars Line · Earth Line · upgrades',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as apc-cannock-phase2 / apc-sorter1-cap
    expires: null,
    files: {
      'document.pdf': { name: 'APC Cannock Phase 2 - v2.pdf', type: 'application/pdf' },
      'f/assets-apc-logo-2026.svg': { name: 'assets-apc-logo-2026.svg', type: 'image/svg+xml' },
      'f/assets-helix-loop-poster.jpg': { name: 'assets-helix-loop-poster.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-hall.jpg': { name: 'assets-jupiter-hall.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-live-overview.jpg': { name: 'assets-jupiter-live-overview.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-live-peak.jpg': { name: 'assets-jupiter-live-peak.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-live-tyres.jpg': { name: 'assets-jupiter-live-tyres.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-3-lanes.jpg': { name: 'renders-gallery-jup2-3-lanes.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-360-thumb.jpg': { name: 'renders-gallery-jup2-360-thumb.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-4-loop.jpg': { name: 'renders-gallery-jup2-4-loop.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-plan-aerial.jpg': { name: 'renders-gallery-jup2-plan-aerial.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-plan-overview.jpg': { name: 'renders-gallery-jup2-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jupiter-360-thumb.jpg': { name: 'renders-gallery-jupiter-360-thumb.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jupiter-plan-overview.jpg': { name: 'renders-gallery-jupiter-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-3-sortpoints.jpg': { name: 'renders-gallery-line2-3-sortpoints.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-360-thumb.jpg': { name: 'renders-gallery-line2-360-thumb.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-4-scan.jpg': { name: 'renders-gallery-line2-4-scan.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-plan-aerial.jpg': { name: 'renders-gallery-line2-plan-aerial.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-plan-overview.jpg': { name: 'renders-gallery-line2-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-v2-tunnel-front.jpg': { name: 'renders-tunnel-v2-tunnel-front.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-v2-tunnel-hero.jpg': { name: 'renders-tunnel-v2-tunnel-hero.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-v2-tunnel-side.jpg': { name: 'renders-tunnel-v2-tunnel-side.jpg', type: 'image/jpeg' },
      'presentation.pptx': { name: 'APC Cannock Phase 2 - v2 (editable).pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    },
  },
  'apc-cannock-phase2-as-sent': {
    title: 'Cannock Phase 2 · as sent 17 Nov 2026',
    ref: 'Original issue · for continuity',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN
    expires: null,
    files: {
      'document.pdf': { name: 'Orion - APC Cannock Phase 2 - Costs and Programme.pdf', type: 'application/pdf' },
      'f/assets-apc-logo-2026.svg': { name: 'assets-apc-logo-2026.svg', type: 'image/svg+xml' },
      'f/assets-helix-jupiter-banks.jpg': { name: 'assets-helix-jupiter-banks.jpg', type: 'image/jpeg' },
      'f/assets-helix-module.jpg': { name: 'assets-helix-module.jpg', type: 'image/jpeg' },
      'f/assets-helix-wheels.jpg': { name: 'assets-helix-wheels.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-hall.jpg': { name: 'assets-jupiter-hall.jpg', type: 'image/jpeg' },
      'f/assets-jupiter-live-overview.jpg': { name: 'assets-jupiter-live-overview.jpg', type: 'image/jpeg' },
      'f/assets-orion-logo-white.png': { name: 'assets-orion-logo-white.png', type: 'image/png' },
      'f/renders-gallery-jup2-3-lanes.jpg': { name: 'renders-gallery-jup2-3-lanes.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-360-thumb.jpg': { name: 'renders-gallery-jup2-360-thumb.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-4-loop.jpg': { name: 'renders-gallery-jup2-4-loop.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-plan-aerial.jpg': { name: 'renders-gallery-jup2-plan-aerial.jpg', type: 'image/jpeg' },
      'f/renders-gallery-jup2-plan-overview.jpg': { name: 'renders-gallery-jup2-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-3-sortpoints.jpg': { name: 'renders-gallery-line2-3-sortpoints.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-360-thumb.jpg': { name: 'renders-gallery-line2-360-thumb.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-4-scan.jpg': { name: 'renders-gallery-line2-4-scan.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-plan-aerial.jpg': { name: 'renders-gallery-line2-plan-aerial.jpg', type: 'image/jpeg' },
      'f/renders-gallery-line2-plan-overview.jpg': { name: 'renders-gallery-line2-plan-overview.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-tunnel-front.jpg': { name: 'renders-tunnel-tunnel-front.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-tunnel-hero.jpg': { name: 'renders-tunnel-tunnel-hero.jpg', type: 'image/jpeg' },
      'f/renders-tunnel-tunnel-side.jpg': { name: 'renders-tunnel-tunnel-side.jpg', type: 'image/jpeg' },
    },
  },
  'apc-cannock-phase2-v3': {
    title: 'APC Business Plan · v3 (working)',
    neutral: true,                      // PIN screen shows no Orion branding
    ref: 'FY27 forecast · FY28–FY30 business plan',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as apc-cannock-phase2 / apc-sorter1-cap
    expires: null,
    files: {
      'document.pdf': { name: 'APC Business Plan FY28-FY30 - v3.pdf', type: 'application/pdf' },
      'f/assets-apc-logo-2026.svg': { name: 'assets-apc-logo-2026.svg', type: 'image/svg+xml' },
      'f/assets-jupiter-live-overview.jpg': { name: 'assets-jupiter-live-overview.jpg', type: 'image/jpeg' },
      'f/assets-v3-ai-ops.jpg': { name: 'assets-v3-ai-ops.jpg', type: 'image/jpeg' },
      'f/assets-v3-cage-new.jpg': { name: 'assets-v3-cage-new.jpg', type: 'image/jpeg' },
      'f/assets-v3-cage-old.jpg': { name: 'assets-v3-cage-old.jpg', type: 'image/jpeg' },
      'f/assets-v3-central-hub.jpg': { name: 'assets-v3-central-hub.jpg', type: 'image/jpeg' },
      'f/assets-v3-competitors.jpg': { name: 'assets-v3-competitors.jpg', type: 'image/jpeg' },
      'f/assets-v3-consign-split.jpg': { name: 'assets-v3-consign-split.jpg', type: 'image/jpeg' },
      'f/assets-v3-customers.jpg': { name: 'assets-v3-customers.jpg', type: 'image/jpeg' },
      'f/assets-v3-driver-bag.jpg': { name: 'assets-v3-driver-bag.jpg', type: 'image/jpeg' },
      'f/assets-v3-driver-handover.jpg': { name: 'assets-v3-driver-handover.jpg', type: 'image/jpeg' },
      'f/assets-v3-driver-van.jpg': { name: 'assets-v3-driver-van.jpg', type: 'image/jpeg' },
      'f/assets-v3-hub-map.jpg': { name: 'assets-v3-hub-map.jpg', type: 'image/jpeg' },
      'f/assets-v3-market-map.jpg': { name: 'assets-v3-market-map.jpg', type: 'image/jpeg' },
      'f/assets-v3-market-size.jpg': { name: 'assets-v3-market-size.jpg', type: 'image/jpeg' },
      'f/assets-v3-new-world.jpg': { name: 'assets-v3-new-world.jpg', type: 'image/jpeg' },
      'f/assets-v3-nsc-sign.jpg': { name: 'assets-v3-nsc-sign.jpg', type: 'image/jpeg' },
      'f/assets-v3-old-world.jpg': { name: 'assets-v3-old-world.jpg', type: 'image/jpeg' },
      'f/assets-v3-pipeline.jpg': { name: 'assets-v3-pipeline.jpg', type: 'image/jpeg' },
      'f/assets-v3-price-trend.jpg': { name: 'assets-v3-price-trend.jpg', type: 'image/jpeg' },
      'f/assets-v3-sme-trends.jpg': { name: 'assets-v3-sme-trends.jpg', type: 'image/jpeg' },
      'f/assets-v3-trailers.jpg': { name: 'assets-v3-trailers.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-depot.jpg': { name: 'assets-v3-van-depot.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-fleet.jpg': { name: 'assets-v3-van-fleet.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-front.jpg': { name: 'assets-v3-van-front.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-rear.jpg': { name: 'assets-v3-van-rear.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-road.jpg': { name: 'assets-v3-van-road.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-ws.jpg': { name: 'assets-v3-van-ws.jpg', type: 'image/jpeg' },
      'f/assets-v3-what-changes.jpg': { name: 'assets-v3-what-changes.jpg', type: 'image/jpeg' },
      'presentation.pptx': { name: 'APC Business Plan FY28-FY30 - v3.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    },
  },
  'apc-regional-hubs': {
    title: 'APC Regional Hub Proposals',
    neutral: true,                      // PIN screen shows no Orion branding
    answers: true,                      // page 8 fill-in list saves via /share/apc-regional-hubs/answers
    ref: 'Regional hubs · new central sortation hub',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as apc-cannock-phase2 / apc-sorter1-cap
    expires: null,
    files: {
      'document.pdf': { name: 'APC Regional Hub Proposals.pdf', type: 'application/pdf' },
      'f/assets-apc-logo-2026.svg': { name: 'assets-apc-logo-2026.svg', type: 'image/svg+xml' },
      'f/assets-hubs-cannock-main.jpg': { name: 'assets-hubs-cannock-main.jpg', type: 'image/jpeg' },
      'f/assets-hubs-map-cannock.png': { name: 'assets-hubs-map-cannock.png', type: 'image/png' },
      'f/assets-hubs-map-full.png': { name: 'assets-hubs-map-full.png', type: 'image/png' },
      'f/assets-hubs-map-london.png': { name: 'assets-hubs-map-london.png', type: 'image/png' },
      'f/assets-hubs-map-north.png': { name: 'assets-hubs-map-north.png', type: 'image/png' },
      'f/assets-hubs-orion-logo-white.png': { name: 'assets-hubs-orion-logo-white.png', type: 'image/png' },
      'f/assets-hubs-twin-still-entrance.jpg': { name: 'assets-hubs-twin-still-entrance.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-still-loop.jpg': { name: 'assets-hubs-twin-still-loop.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-still-overview.jpg': { name: 'assets-hubs-twin-still-overview.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-still-spine.jpg': { name: 'assets-hubs-twin-still-spine.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-twin-poster.jpg': { name: 'assets-hubs-twin-twin-poster.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-fleet.jpg': { name: 'assets-v3-van-fleet.jpg', type: 'image/jpeg' },
      'f/twin.html': { name: 'APC Central Hub - Orion digital twin.html', type: 'text/html; charset=utf-8', inline: true },
      'presentation.pptx': { name: 'APC Regional Hub Proposals.pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    },
  },
  'apc-walkthrough': {
    title: 'APC of the Future · Walkthrough',
    neutral: true,                      // PIN screen shows no Orion branding
    ref: 'Central sortation hub · process walkthrough',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as the other APC packs
    expires: null,
    files: {
      'f/1-trunk-unload.jpg': { name: '1-trunk-unload.jpg', type: 'image/jpeg', inline: true },
      'f/2-induct.jpg': { name: '2-induct.jpg', type: 'image/jpeg', inline: true },
      'f/3-xflow.jpg': { name: '3-xflow.jpg', type: 'image/jpeg', inline: true },
      'f/4-helix-sort.jpg': { name: '4-helix-sort.jpg', type: 'image/jpeg', inline: true },
      'f/5-cage-fill.jpg': { name: '5-cage-fill.jpg', type: 'image/jpeg', inline: true },
      'f/6-cage-moves.jpg': { name: '6-cage-moves.jpg', type: 'image/jpeg', inline: true },
      'f/7-exceptions.jpg': { name: '7-exceptions.jpg', type: 'image/jpeg', inline: true },
      'f/apc-logo.svg': { name: 'apc-logo.svg', type: 'image/svg+xml', inline: true },
      'f/orion-logo-white.png': { name: 'orion-logo-white.png', type: 'image/png', inline: true },
    },
  },
  'apc-network-accountability': {
    title: 'APC Network Software',
    neutral: true,                      // PIN screen shows no Orion branding
    ref: 'Cost saving ideas · bringing network software in house',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as the other APC packs
    expires: null,
    files: {
      'document.pdf': { name: 'APC Network Software - Cost Savings.pdf', type: 'application/pdf' },
    },
  },
  'apc-cannock-phase2-v4': {
    title: 'APC Business Plan · v4',
    neutral: true,                      // PIN screen shows no Orion branding
    ref: 'Regional hubs · central hub · plan to 2030',
    customer: 'APC Overnight Ltd',
    pinHash: '2d16a037304af4dbce55cde344e1698787604d3de57de9eea8b7c1eb60193d0d',   // same PIN as apc-cannock-phase2 / apc-sorter1-cap
    expires: null,
    files: {
      'document.pdf': { name: 'APC Business Plan - v4.pdf', type: 'application/pdf' },
      'f/assets-apc-logo-2026.svg': { name: 'assets-apc-logo-2026.svg', type: 'image/svg+xml' },
      'f/assets-hubs-cannock-main-v2.jpg': { name: 'assets-hubs-cannock-main-v2.jpg', type: 'image/jpeg' },
      'f/assets-hubs-map-cannock.png': { name: 'assets-hubs-map-cannock.png', type: 'image/png' },
      'f/assets-hubs-map-full.png': { name: 'assets-hubs-map-full.png', type: 'image/png' },
      'f/assets-hubs-map-london.png': { name: 'assets-hubs-map-london.png', type: 'image/png' },
      'f/assets-hubs-map-north.png': { name: 'assets-hubs-map-north.png', type: 'image/png' },
      'f/assets-hubs-orion-logo-white.png': { name: 'assets-hubs-orion-logo-white.png', type: 'image/png' },
      'f/assets-hubs-twin-still-entrance.jpg': { name: 'assets-hubs-twin-still-entrance.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-still-loop.jpg': { name: 'assets-hubs-twin-still-loop.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-still-overview.jpg': { name: 'assets-hubs-twin-still-overview.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-still-spine.jpg': { name: 'assets-hubs-twin-still-spine.jpg', type: 'image/jpeg' },
      'f/assets-hubs-twin-twin-poster.jpg': { name: 'assets-hubs-twin-twin-poster.jpg', type: 'image/jpeg' },
      'f/assets-v3-van-fleet.jpg': { name: 'assets-v3-van-fleet.jpg', type: 'image/jpeg' },
      'f/twin.html': { name: 'APC Central Hub - Orion digital twin.html', type: 'text/html; charset=utf-8', inline: true },
      'presentation.pptx': { name: 'APC Business Plan - v4 (editable).pptx', type: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    },
  },
  'whistl-booms-recovery': {
    title: 'Over-run recovery · authorised persons only',
    ref: 'Wellingborough · WLB-TC-01 to 05 · separate PIN',
    customer: 'Whistl Fulfilment Central Limited',
    log: true,
    alertName: 'Whistl over-run recovery page',
    alert: true,
    pinHash: '8479dbc129a8e1a7118f4ec352102e90c2cb074676c7d2e1b4175a7826df9b04',
    expires: null,
    files: {},
  },
  'whistl-booms': {
    title: 'Boom conveyor documents',
    ref: 'Wellingborough · 5 × SQ-A-4-5/10 · WLB-TC-01 to 05',
    customer: 'Whistl Fulfilment Central Limited',
    log: true,   // visit log: logins, documents opened, fault-finder steps
    alertName: 'Whistl boom portal',
    enquiry: { to: ['danny.grigg@orionmis.co.uk', 'chris.smith@orionmis.co.uk', 'liam.harper@orionmis.co.uk'], subject: 'Whistl Wellingborough: would like to discuss a support contract', lead: 'Whistl would like to discuss a support contract (sent from the boom conveyor portal).' },
    alert: true, // email Danny each visit (functions/api/share-alert.js, 10-min cron)
    records: { pinHash: '1aa38b65ffd101539f42420ccfe1e8c2c6df438cc55fe48cade3df4c24e4137d' },   // staff PIN for uploading photos of signed records
    pinHash: '1644e363e5a1fcd43f4bc683162405c9ab355b5ac258e65c598a82845af96de1',
    expires: null,
    files: {
      'f/declarations.pdf': { name: 'Orion MIS - Whistl Wellingborough - Declarations of Conformity - ORI-WLB-DOC-001.pdf', type: 'application/pdf' },
      'f/loler-examination-form.pdf': { name: 'Orion MIS - Whistl Wellingborough - LOLER thorough examination form - ORI-WLB-TEX-001.pdf', type: 'application/pdf' },
      'f/rams.pdf': { name: 'Orion MIS - Whistl Wellingborough - Risk assessment and method statement - ORI-WLB-RAMS-001.pdf', type: 'application/pdf' },
      'f/sop.pdf': { name: 'Orion MIS - Whistl Wellingborough - Standard operating procedure - ORI-WLB-SOP-001.pdf', type: 'application/pdf' },
      'f/training.pdf': { name: 'Orion MIS - Whistl Wellingborough - Training handover - ORI-WLB-TRN-001.pdf', type: 'application/pdf' },
      'f/training-record.pdf': { name: 'Orion MIS - Whistl Wellingborough - Training record - ORI-WLB-TRN-002.pdf', type: 'application/pdf' },
      'f/om-manual.pdf': { name: 'Orion MIS - Whistl Wellingborough - Operation and maintenance manual - OMM-TBC-001.pdf', type: 'application/pdf' },
      'f/specification.pdf': { name: 'Orion MIS - Whistl Wellingborough - Specification - ORI-WLB-SPEC-001.pdf', type: 'application/pdf' },
      'f/ga-standard.pdf': { name: 'Orion MIS - Whistl Wellingborough - GA drawing, standard boom - ORI_02_07_26.pdf', type: 'application/pdf' },
      'f/ga-man-rider.pdf': { name: 'Orion MIS - Whistl Wellingborough - GA drawing, man-rider boom - ORI_02_07_26.pdf', type: 'application/pdf' },
      'f/loler-wlb-tc-04-2026-12-11.pdf': { name: 'Orion MIS - Whistl Wellingborough - LOLER report - WLB-TC-04 - 2026-12-11.pdf', type: 'application/pdf' },
      'f/loler-wlb-tc-05-2026-12-11.pdf': { name: 'Orion MIS - Whistl Wellingborough - LOLER report - WLB-TC-05 - 2026-12-11.pdf', type: 'application/pdf' },
      'f/fault-report-wlb-tc-01-2026-12-12.pdf': { name: 'Orion MIS - Whistl Wellingborough - Fault report WLB-TC-01 - ORI-WLB-FLT-001.pdf', type: 'application/pdf', inline: true },
      'f/schematic-control-cabinet.pdf': { name: 'Orion MIS - Whistl Wellingborough - Electrical schematic, control cabinet.pdf', type: 'application/pdf', inline: true },
      'f/schematic-chassis.pdf': { name: 'Orion MIS - Whistl Wellingborough - Electrical schematic, chassis cabinet.pdf', type: 'application/pdf' },
      'f/fault-finder.html': { name: 'Boom conveyor fault finder.html', type: 'text/html; charset=utf-8', inline: true },
      'f/callout-rates.html': { name: 'Call-out rates.html', type: 'text/html; charset=utf-8', inline: true },
    },
  },
  'orion-boom-faults': {
    title: 'Boom conveyor fault finder',
    ref: 'Internal · SQ-A-4-5/10 · from OMM-TBC-001 Rev B · 10 Dec 2026',
    customer: 'Orion MIS staff',
    pinHash: 'b68bbdfa732321c043cb1d147fac3d1bdd8e0f4e4c88aa2cb88d1d16df5f3d74',
    expires: null,
    files: {},
  },
  'orion-loler': {
    title: 'LOLER thorough examination · man-rider boom',
    ref: 'Internal · phone form, PDF made on the device · 10 Dec 2026',
    customer: 'Orion MIS staff',
    pinHash: '8ce3db4b24e543108618129da78cc1134063a8c4274c8feff4c742bdf570f969',
    expires: null,
    files: {},
  },
  'orion-claude-pack': {
    title: 'Orion house style · Claude pack',
    ref: 'Internal · staff install guide · 9 Dec 2026',
    customer: 'Orion MIS staff',
    pinHash: 'cc04a671c75c10624b575394a1f87229893266b8e4f540e597d8044cc5072a8e',
    expires: null,
    files: {
      'pack.zip': { name: 'Orion house style - Claude pack.zip', type: 'application/zip' },
      'f/logos-orion-helios-logo.png': { name: 'logos-orion-helios-logo.png', type: 'image/png', inline: true },
      'f/logos-orion-logo-white.png': { name: 'logos-orion-logo-white.png', type: 'image/png', inline: true },
      'f/logos-orion-logo.png': { name: 'logos-orion-logo.png', type: 'image/png', inline: true },
      'f/orion-logo-white.png': { name: 'orion-logo-white.png', type: 'image/png', inline: true },
      'f/preview-deck.jpg': { name: 'preview-deck.jpg', type: 'image/jpeg', inline: true },
      'f/preview-deck2.jpg': { name: 'preview-deck2.jpg', type: 'image/jpeg', inline: true },
      'f/preview-doc.jpg': { name: 'preview-doc.jpg', type: 'image/jpeg', inline: true },
      'f/preview-doc2.jpg': { name: 'preview-doc2.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helios-chute-board.jpg': { name: 'stills-helios-chute-board.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helios-twin.jpg': { name: 'stills-helios-twin.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helix-factory.jpg': { name: 'stills-helix-factory.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helix-jupiter-banks.jpg': { name: 'stills-helix-jupiter-banks.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helix-module.jpg': { name: 'stills-helix-module.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helix-wheels.jpg': { name: 'stills-helix-wheels.jpg', type: 'image/jpeg', inline: true },
      'f/stills-jupiter-hall.jpg': { name: 'stills-jupiter-hall.jpg', type: 'image/jpeg', inline: true },
      'f/stills-scan-tunnel.jpg': { name: 'stills-scan-tunnel.jpg', type: 'image/jpeg', inline: true },
    },
  },
  'millbray-depot-ideas': {
    title: 'East London depot · layout ideas and ROM',
    ref: 'ORI-MLB-OPT-001 · Rev A · 10 Dec 2026',
    customer: 'Millbray Group',
    pinHash: '06d5c7593a11388cd85970aed370fec8fd943bcd97072f8a450540f512b2b261',
    expires: null,
    files: {
      'document.pdf': { name: 'ORI-MLB-OPT-001 Rev A - East London depot layout ideas and ROM.pdf', type: 'application/pdf' },
      'f/landlord-shell.jpg': { name: 'landlord-shell.jpg', type: 'image/jpeg', inline: true },
      'f/logos-orion-logo-white.png': { name: 'logos-orion-logo-white.png', type: 'image/png', inline: true },
      'f/stills-helix-factory.jpg': { name: 'stills-helix-factory.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helix-jupiter-banks.jpg': { name: 'stills-helix-jupiter-banks.jpg', type: 'image/jpeg', inline: true },
      'f/stills-helix-wheels.jpg': { name: 'stills-helix-wheels.jpg', type: 'image/jpeg', inline: true },
    },
  },
};
