// Rift Advisor - local server.
// Serves the UI, exposes a JSON API and refreshes all data automatically.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { PUBLIC_DIR, ROOT } from './lib/paths.js';
import { loadStatic, championDetail } from './lib/ddragon.js';
import { getBuild, runePage, getMetaStatus, getMatchups, getTierList, getDuos, getCounters, getRoleShares, prefetch, ROLES, TIERS, parseTiers } from './lib/meta.js';
import { adaptBuild, itemConflicts } from './lib/counter.js';
import { runUpdate, startScheduler, updateState } from './lib/updater.js';
import { readChampSelect, readMe, readLockfile } from './lib/lcu.js';
import { getExtras, getWiki, getPatchNotes, notesPatchFor } from './lib/extras.js';
import { isLite, setLite, quietSoon } from './lib/lite.js';
import { planLanes } from './lib/matchplan.js';
import { getCoachless } from './lib/coachless.js';
import { combine } from './lib/consensus.js';
import { scoreStyles, kindOf, kindName, KIND_ARCH } from './lib/styles.js';
import { syncGames, getGames, mostPlayed, syncState } from './lib/games.js';
import { initSelfUpdate, checkUpdate, applyUpdate, appVersion, updateInfo } from './lib/selfupdate.js';

await initSelfUpdate();

const PORT = Number(process.env.PORT) || 5177;
// Optional config.json next to server.js (the shared copies get one): { "coachlessDefault": false }
let CONFIG = { coachlessDefault: true };
try {
  CONFIG = { ...CONFIG, ...JSON.parse((await fs.readFile(path.join(ROOT, 'config.json'), 'utf8')).replace(/^\uFEFF/, '')) };
} catch {}
// Launched from the desktop shortcut: exit after this long without the app open (saves memory/CPU).
const IDLE_EXIT_MS = process.argv.includes('--idle-exit') ? 20 * 60 * 1000 : 0;
const gzip = promisify(zlib.gzip);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
};

class HttpError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

async function send(req, res, code, body, type = 'application/json; charset=utf-8', cache = 'no-store') {
  let buf = Buffer.isBuffer(body) ? body : Buffer.from(typeof body === 'string' ? body : JSON.stringify(body));
  const headers = { 'Content-Type': type, 'Cache-Control': cache, 'X-Content-Type-Options': 'nosniff' };
  if (buf.length > 1024 && /\bgzip\b/.test(req.headers['accept-encoding'] || '') && /json|text|javascript|svg/.test(type)) {
    buf = await gzip(buf, { level: 6 });
    headers['Content-Encoding'] = 'gzip';
  }
  headers['Content-Length'] = buf.length;
  res.writeHead(code, headers);
  res.end(buf);
}

// static files are small: keep them in memory (reloaded when the file changes)
const fileCache = new Map();
async function serveStatic(req, res, pathname) {
  let rel;
  try {
    rel = pathname === '/' ? 'index.html' : decodeURIComponent(pathname.slice(1));
  } catch {
    return send(req, res, 400, { error: 'Bad URL' });
  }
  const file = path.resolve(PUBLIC_DIR, rel);
  if (file !== PUBLIC_DIR && !file.startsWith(PUBLIC_DIR + path.sep)) return send(req, res, 403, { error: 'Forbidden' });
  try {
    const stat = await fs.stat(file);
    let c = fileCache.get(file);
    if (!c || c.mtime !== stat.mtimeMs) {
      c = { mtime: stat.mtimeMs, buf: await fs.readFile(file) };
      fileCache.set(file, c);
    }
    await send(req, res, 200, c.buf, MIME[path.extname(file).toLowerCase()] || 'application/octet-stream', 'no-cache');
  } catch {
    send(req, res, 404, { error: 'Not found' });
  }
}

// ---------- input validation ----------
const has = (obj, k) => typeof k === 'string' && Object.hasOwn(obj, k);
const langOf = (q) => (q.get('lang') === 'ro' ? 'ro' : 'en');
const tiersOf = (q) => parseTiers(q.get('tiers'));
const roleOf = (q, key = 'role') => (has(ROLES, q.get(key)) ? q.get(key) : '');

async function needStatic() {
  const st = await loadStatic();
  if (!st) throw new HttpError(503, 'Game data is still downloading. Try again in a few seconds.');
  return st;
}
function champOf(st, id) {
  if (!id) throw new HttpError(400, 'Pick a champion first.');
  const c = st.champions.find((x) => x.id === id);
  if (!c) throw new HttpError(404, `Unknown champion "${String(id).slice(0, 40)}".`);
  return c.id;
}
const withTimeout = (p, ms, fallback = null) => Promise.race([p, new Promise((r) => setTimeout(() => r(fallback), ms))]);

let rolesCache = null;
async function champRoles() {
  if (rolesCache && Date.now() - rolesCache.at < 3600 * 1000) return rolesCache.map;
  const tl = await getTierList([...TIERS]).catch(() => null);
  if (tl?.champRoles) rolesCache = { at: Date.now(), map: tl.champRoles, shares: tl.champRoleShares || {} };
  return rolesCache?.map || {};
}
async function champRoleShares() {
  await champRoles();
  return rolesCache?.shares || {};
}

const routes = new Map(Object.entries({
  async '/api/static'() {
    return [200, await needStatic(), 'public, max-age=300'];
  },
  async '/api/config'() {
    return [200, { coachlessDefault: CONFIG.coachlessDefault !== false, lite: isLite() }];
  },
  async '/api/lite'(q, req) {
    if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
    if (req.headers['x-rift-advisor'] !== '1') throw new HttpError(403, 'Missing X-Rift-Advisor header.');
    setLite(q.get('on') === '1');
    return [200, { lite: isLite() }];
  },
  // light mode: the window closed. Any later request (a reload, a second window) cancels the exit.
  async '/api/bye'(q, req) {
    if (req.method === 'POST' && isLite()) closedAt = Date.now();
    return [200, {}];
  },
  async '/api/status'() {
    const st = await loadStatic();
    return [200, { appVersion: appVersion(), patch: st?.version || null, staticUpdatedAt: st?.updatedAt || null, meta: await getMetaStatus(), update: updateState, selfUpdate: updateInfo, games: { ...syncState, me: undefined } }];
  },
  async '/api/champion'(q) {
    const st = await needStatic();
    return [200, await championDetail(champOf(st, q.get('id')), langOf(q))];
  },
  async '/api/roles'() {
    await needStatic();
    return [200, await champRoles(), 'public, max-age=600'];
  },
  // /api/build?champ=Ahri&role=mid&tiers=emerald,diamond&lang=en&enemies=top:Darius,Zed&allies=Garen,Vi&cl=1&fast=1
  // style=burn: one of the other ways to build this champion (an id from `styles` in the answer)
  // kayn=red|blue: the form an enemy Kayn took (Rhaast heals, Shadow Assassin doesn't)
  // fast=1 answers immediately from cache (matchups/duos/coachless may come back "pending");
  // the UI then asks again without fast to fill everything in.
  async '/api/build'(q) {
    const st = await needStatic();
    const champ = champOf(st, q.get('champ'));
    const lang = langOf(q);
    const tiers = tiersOf(q);
    const role = roleOf(q);
    const fast = q.get('fast') === '1';
    const useCl = q.get('cl') !== '0';
    const enemyRoles = {};
    const seen = new Set([champ]);
    const enemies = [];
    for (const part of (q.get('enemies') || '').split(',').slice(0, 5)) {
      const [r, c] = part.includes(':') ? part.split(':', 2) : [null, part];
      if (!c || seen.has(c) || !st.champions.some((x) => x.id === c)) continue;
      seen.add(c);
      enemies.push(c);
      if (has(ROLES, r)) enemyRoles[c] = r;
    }
    const allies = [...new Set((q.get('allies') || '').split(',').slice(0, 5))].filter((c) => !seen.has(c) && st.champions.some((x) => x.id === c)).slice(0, 4);
    const forms = ['red', 'blue'].includes(q.get('kayn')) ? { Kayn: q.get('kayn') } : {};
    const base = await getBuild(champ, role, tiers, { style: q.get('style') || '' });
    const other = base.style !== base.styles[0].id; // not the main build
    const opts = { peek: fast };
    const [detail, matchups, enemyDetailList, extras, duos, cl, wiki] = await Promise.all([
      championDetail(champ, lang).catch(() => null),
      getMatchups(champ, base.role, tiers, opts).catch(() => ({ list: [] })),
      Promise.all(enemies.map((e) => championDetail(e, lang).catch(() => null))),
      fast ? withTimeout(getExtras(champ).catch(() => null), 400) : getExtras(champ).catch(() => null),
      getDuos(champ, base.role, tiers, opts).catch(() => null),
      useCl ? (fast ? getCoachless(champ, base.role, tiers, { peek: true }) : withTimeout(getCoachless(champ, base.role, tiers), 25000)).catch(() => null) : null,
      getWiki().catch(() => ({})),
    ]);
    // 1) combine both sources  2) adapt to the enemy team
    //    another way to build: only coachless builds of that same kind can say something about it
    const same = other && cl ? { ...cl, builds: cl.builds.filter((b) => kindOf(st, [b.firstItem, b.secondItem].filter(Boolean), !!st.champions.find((c) => c.id === champ)?.tags?.includes('Tank')) === base.kind) } : cl;
    const merged = combine(st, base, same, { conflicts: itemConflicts(st), lang });
    if (other) {
      // U.GG counts runes over all builds together; coachless ties a page to its items, so it knows better
      const r = [...(same?.builds || [])].sort((a, b) => b.games - a.games)[0];
      if (r?.games >= 500 && r.runes.perks.length === 6 && r.runes.shards.length === 3) base.runes = runePage(st, { ...r.runes, games: r.games, winRate: r.winRate });
    }
    const adapted = adaptBuild({ st, champ, build: { ...base, items: merged.items }, arch: other ? KIND_ARCH[base.kind] : null, enemies, detail, matchups, enemyDetails: Object.fromEntries(enemies.map((e, i) => [e, enemyDetailList[i]])), enemyRoles, forms, lang, wiki });
    const pending = [];
    if (matchups?.pending) pending.push('matchups');
    if (duos?.pending) pending.push('duos');
    if (useCl && !cl) pending.push('coachless');
    if (!extras) pending.push('extras');
    return [200, {
      ...adapted,
      archetypeName: kindName(base.kind, st.champions.find((c) => c.id === champ), lang),
      styles: scoreStyles({ st, champ, styles: base.styles, allies, enemies, wiki, forms, lang }),
      allies,
      metaItems: base.items,
      consensus: { changes: merged.changes, itemSources: merged.itemSources, compare: merged.compare, runeAdvice: merged.runeAdvice },
      extras,
      duos: duos?.pending ? null : duos,
      coachlessEnabled: useCl,
      pending,
    }];
  },
  async '/api/tierlist'(q) {
    const st = await needStatic();
    const tl = await getTierList(tiersOf(q));
    if (!tl) throw new HttpError(503, 'The tier list is not available right now. Try again in a minute.');
    const notes = await withTimeout(getPatchNotes(notesPatchFor(st.version)).catch(() => null), 1500);
    return [200, { ...tl, champRoles: undefined, champRoleShares: undefined, changed: Object.keys(notes?.champions || {}) }];
  },
  async '/api/matchups'(q) {
    const st = await needStatic();
    const role = roleOf(q);
    if (!role) throw new HttpError(400, 'role must be one of: ' + Object.keys(ROLES).join(', '));
    return [200, await getMatchups(champOf(st, q.get('champ')), role, tiersOf(q))];
  },
  async '/api/counters'(q) {
    const st = await needStatic();
    const role = roleOf(q);
    if (!role) throw new HttpError(400, 'role must be one of: ' + Object.keys(ROLES).join(', '));
    const out = await getCounters(champOf(st, q.get('champ')), role, tiersOf(q));
    if (!out) throw new HttpError(404, 'unknown champion');
    return [200, out];
  },
  // /api/matchplan?allies=top:Garen,mid:Ahri&enemies=top:Darius&tiers=emerald&lang=en&fast=1
  // How each lane plays its matchup. fast=1: cached win rates only ("pending" when some still load).
  async '/api/matchplan'(q) {
    const st = await needStatic();
    const lang = langOf(q);
    const tiers = tiersOf(q);
    const team = (key) => {
      const out = {};
      for (const part of (q.get(key) || '').split(',').slice(0, 5)) {
        const [r, c] = part.split(':', 2);
        if (has(ROLES, r) && !Object.values(out).includes(c) && st.champions.some((x) => x.id === c)) out[r] = c;
      }
      return out;
    };
    const allies = team('allies');
    const enemies = team('enemies');
    const ids = [...new Set([...Object.values(allies), ...Object.values(enemies)])];
    const pairs = Object.keys(allies).filter((r) => enemies[r]);
    const [details, lists] = await Promise.all([
      Promise.all(ids.map((id) => championDetail(id, lang).catch(() => null))),
      Promise.all(pairs.map((r) => getMatchups(allies[r], r, tiers, { peek: q.get('fast') === '1' }).catch(() => ({ list: [] })))),
    ]);
    const matchups = Object.fromEntries(pairs.map((r, i) => [r, lists[i]]));
    return [200, { ...planLanes({ st, allies, enemies, details: Object.fromEntries(ids.map((id, i) => [id, details[i]])), matchups, lang }), pending: lists.some((m) => m.pending) }];
  },
  async '/api/patchnotes'() {
    const st = await needStatic();
    return [200, await getPatchNotes(notesPatchFor(st.version))];
  },
  async '/api/me'() {
    return [200, (await readMe()) || { offline: true }];
  },
  async '/api/games'(q) {
    await needStatic();
    if ((await readLockfile()) && (!syncState.lastSync || Date.now() - new Date(syncState.lastSync) > 60000)) await withTimeout(syncGames(), 15000);
    return [200, await getGames({ lang: langOf(q), champRoles: await champRoles(), roleShares: await withTimeout(getRoleShares([...TIERS]).catch(() => null), 6000, null) })];
  },
  async '/api/update'(q, req) {
    if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
    if (req.headers['x-rift-advisor'] !== '1') throw new HttpError(403, 'Missing X-Rift-Advisor header.');
    runUpdate({ force: q.get('force') === '1' }).catch(() => {});
    return [202, { started: !updateState.running }];
  },
  async '/api/app-update'(q) {
    return [200, await checkUpdate({ force: q.get('force') === '1' })];
  },
  async '/api/app-update/apply'(q, req) {
    if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
    if (req.headers['x-rift-advisor'] !== '1') throw new HttpError(403, 'Missing X-Rift-Advisor header.');
    return [202, await applyUpdate({ port: PORT })];
  },
  async '/api/champselect'(q) {
    await needStatic();
    // lane shares for the ranks you selected (falls back to the all-ranks tier list data if slow)
    const shares = await withTimeout(getRoleShares(tiersOf(q)).catch(() => null), 6000, null);
    return [200, await readChampSelect(shares && Object.keys(shares).length ? shares : await withTimeout(champRoleShares(), 3000, {}))];
  },
}));

// Only answer to localhost names: blocks DNS-rebinding attacks from other websites.
const ALLOWED_HOSTS = new Set([`localhost:${PORT}`, `127.0.0.1:${PORT}`, `[::1]:${PORT}`]);
let lastRequest = Date.now();
let closedAt = 0;
const CLOSED_EXIT_MS = 150 * 1000; // an open window asks for the status every minute or two

const server = http.createServer(async (req, res) => {
  lastRequest = Date.now();
  closedAt = 0;
  quietSoon();
  try {
    if (!ALLOWED_HOSTS.has(String(req.headers.host || '').toLowerCase())) {
      res.writeHead(421, { 'Content-Type': 'text/plain' });
      return res.end('Misdirected request');
    }
    const url = new URL(req.url, 'http://localhost');
    const handler = routes.get(url.pathname);
    if (!handler) return await serveStatic(req, res, url.pathname);
    const [code, body, cache] = await handler(url.searchParams, req);
    await send(req, res, code, body, undefined, cache);
  } catch (e) {
    const code = e instanceof HttpError ? e.code : 500;
    if (code === 500) console.error(e);
    if (!res.headersSent) send(req, res, code, { error: String(e?.message || e) }).catch(() => res.destroy());
    else res.destroy();
  }
});

process.on('unhandledRejection', (e) => console.error('[unhandled]', e));
process.on('uncaughtException', (e) => console.error('[uncaught]', e));

server.on('error', (e) => {
  if (e.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} is already in use - Rift Advisor is probably already running: http://localhost:${PORT}\n`);
    process.exit(1);
  }
  throw e;
});

// While the League client runs: sync finished games every 3 minutes, then warm the cache for your most played champions.
async function gameLoop() {
  if (isLite()) return; // My games syncs when you open it
  try {
    if (await readLockfile()) {
      await syncGames();
      const top = await mostPlayed(5);
      if (top.length) prefetch(top).catch(() => {});
    }
  } catch {}
}

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n  Rift Advisor running at  http://localhost:${PORT}\n`);
  startScheduler();
  setTimeout(gameLoop, 15000).unref();
  setInterval(gameLoop, 3 * 60 * 1000).unref();
  if (IDLE_EXIT_MS) {
    setInterval(() => {
      const closed = closedAt && Date.now() - closedAt > CLOSED_EXIT_MS;
      if ((closed || Date.now() - lastRequest > IDLE_EXIT_MS) && !updateState.running) {
        console.log('No activity - shutting down (the desktop shortcut starts it again).');
        process.exit(0);
      }
    }, 30 * 1000).unref();
  }
});
