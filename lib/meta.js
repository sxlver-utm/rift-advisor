// Meta statistics from U.GG's public stats JSON (stats2.u.gg), aggregated from millions of ranked games.
// Any combination of ranks can be selected: single-rank data is merged by summing wins/games.
// Fetched server-side, trimmed, cached on disk per patch, served stale-while-revalidate.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchJSON, pool, sleep } from './http.js';
import { DATA_DIR } from './paths.js';
import { loadStatic } from './ddragon.js';

const UGG = 'https://stats2.u.gg/lol/1.5';
const VERSIONS_URL = 'https://static.bigbrain.gg/assets/lol/riot_patch_update/prod/ugg/ugg-api-versions.json';
const META_DIR = path.join(DATA_DIR, 'meta4');
const FRESH_MS = 6 * 3600 * 1000;
const RETRY_AFTER_FAIL_MS = 90 * 1000;
const REGION_WORLD = '12';
const MIN_GAMES = 250;

import { sharesFromGames } from './roles.js';
import { itemConflicts, archetype } from './counter.js';
import { listStyles, otherPath, styleBuild } from './styles.js';

export const ROLES = { jungle: '1', support: '2', adc: '3', top: '4', mid: '5' };
const ROLE_BY_ID = Object.fromEntries(Object.entries(ROLES).map(([k, v]) => [v, k]));

// Single ranks, low to high, with U.GG ids and tier-list names.
export const TIERS = ['iron', 'bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond', 'master', 'grandmaster', 'challenger'];
const TIER_ID = { iron: '12', bronze: '7', silver: '6', gold: '5', platinum: '4', emerald: '16', diamond: '3', master: '2', grandmaster: '13', challenger: '1' };
// U.GG pre-merged buckets (verified: they equal the sum of their single ranks).
const BUCKETS = [
  { from: 'iron', id: '8', name: 'overall' },
  { from: 'platinum', id: '10', name: 'platinum_plus' },
  { from: 'emerald', id: '17', name: 'emerald_plus' },
  { from: 'diamond', id: '11', name: 'diamond_plus' },
  { from: 'master', id: '14', name: 'master_plus' },
];
const ALL_ID = '8';
export const DEFAULT_TIERS = ['emerald', 'diamond', 'master', 'grandmaster', 'challenger'];
const has = (o, k) => typeof k === 'string' && Object.hasOwn(o, k);

// "emerald,diamond" -> sorted unique valid tiers (default: Emerald+)
export function parseTiers(str) {
  const set = new Set(String(str || '').toLowerCase().split(',').map((s) => s.trim()).filter((s) => TIERS.includes(s)));
  return set.size ? TIERS.filter((t) => set.has(t)) : [...DEFAULT_TIERS];
}
// Selection -> list of U.GG rank ids to merge (a bucket when it matches exactly).
function resolveTiers(tiers) {
  for (const b of BUCKETS) {
    const want = TIERS.slice(TIERS.indexOf(b.from));
    if (want.length === tiers.length && want.every((t, i) => t === tiers[i])) return { ids: [b.id], names: [b.name], key: b.name };
  }
  return { ids: tiers.map((t) => TIER_ID[t]), names: tiers, key: tiers.join('+') };
}

const SHARDS = {
  5008: 'Adaptive Force', 5005: 'Attack Speed', 5007: 'Ability Haste', 5010: 'Move Speed',
  5001: 'Health (scaling)', 5011: 'Health (+65)', 5013: 'Tenacity & Slow Resist', 5002: 'Armor', 5003: 'Magic Resist',
};
const SHARD_ICONS = {
  5008: 'StatModsAdaptiveForceIcon.png', 5005: 'StatModsAttackSpeedIcon.png', 5007: 'StatModsCDRScalingIcon.png',
  5010: 'StatModsMovementSpeedIcon.png', 5001: 'StatModsHealthScalingIcon.png', 5011: 'StatModsHealthPlusIcon.png',
  5013: 'StatModsTenacityIcon.png', 5002: 'StatModsArmorIcon.png', 5003: 'StatModsMagicResIcon.png',
};
const NO_BOOTS_CHAMPS = new Set(['Cassiopeia']);
const SNOWBALL = new Set([3041]);

const state = { lastFullRefresh: null, champsCached: 0, refreshed: 0, errors: 0, patch: null, running: false };

// ---------- cache: memory + disk, single-flight, stale-while-revalidate ----------
// LRU: keep only recently used entries in memory (everything is also on disk, re-read in a few ms)
const MEM_MAX = 60;
const memStore = new Map();
const mem = {
  get(k) {
    const v = memStore.get(k);
    if (v) {
      memStore.delete(k);
      memStore.set(k, v);
    }
    return v;
  },
  set(k, v) {
    memStore.delete(k);
    memStore.set(k, v);
    while (memStore.size > MEM_MAX) memStore.delete(memStore.keys().next().value);
  },
};
export const trimMemory = () => memStore.clear(); // everything is on disk too
// small index of fetch times, so the scheduler knows what is stale without keeping the data in memory
const fetchedAt = new Map();
const inflight = new Map();
const failedAt = new Map();

async function readDisk(file) {
  try {
    const [stat, txt] = await Promise.all([fs.stat(file), fs.readFile(file, 'utf8')]);
    return { data: JSON.parse(txt), at: stat.mtimeMs };
  } catch {
    return null;
  }
}
let tmpSeq = 0;
async function writeDisk(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${++tmpSeq}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(data));
  await fs.rename(tmp, file).catch(async (e) => {
    await fs.rm(tmp, { force: true });
    throw e;
  });
}

// Returns cached data immediately when present (refreshing in the background when stale).
// peek: never wait on the network - return null when nothing is cached yet (and start loading).
export async function cached(key, file, load, { force = false, peek = false } = {}) {
  let entry = mem.get(key);
  if (!entry) {
    entry = await readDisk(file);
    if (entry) {
      mem.set(key, entry);
      fetchedAt.set(key, entry.at);
    }
  }
  const stale = !entry || force || Date.now() - entry.at > FRESH_MS;
  if (!stale) return entry.data;
  const run = () => {
    if (inflight.has(key)) return inflight.get(key);
    const p = (async () => {
      try {
        const data = await load();
        mem.set(key, { data, at: Date.now() });
        fetchedAt.set(key, Date.now());
        failedAt.delete(key);
        await writeDisk(file, data).catch(() => {});
        return data;
      } catch (err) {
        failedAt.set(key, Date.now());
        throw err;
      } finally {
        inflight.delete(key);
      }
    })();
    inflight.set(key, p);
    return p;
  };
  const recentlyFailed = Date.now() - (failedAt.get(key) || 0) < RETRY_AFTER_FAIL_MS;
  if (entry && !force) {
    if (!recentlyFailed) run().catch(() => {});
    return entry.data;
  }
  if (peek) {
    if (!recentlyFailed) run().catch(() => {});
    return null;
  }
  if (recentlyFailed && !force) throw new Error('Statistics are temporarily unavailable (upstream failed recently).');
  return run();
}
const ageOf = (key) => (fetchedAt.has(key) ? Date.now() - fetchedAt.get(key) : Infinity);

// ---------- patches ----------
let patchList = null;
let patchFetchedAt = 0;
export async function getPatches(force = false) {
  if (!force && patchList && Date.now() - patchFetchedAt < 3600 * 1000) return patchList;
  try {
    const v = await fetchJSON(VERSIONS_URL);
    const list = Object.keys(v).filter((p) => /^\d+_\d+$/.test(p));
    list.sort((a, b) => {
      const [a1, a2] = a.split('_').map(Number);
      const [b1, b2] = b.split('_').map(Number);
      return b1 - a1 || b2 - a2;
    });
    if (!list.length) throw new Error('empty patch list');
    patchList = list;
    patchFetchedAt = Date.now();
  } catch {
    if (!patchList) {
      const st = await loadStatic();
      const [maj, min] = (st?.version || '16.1').split('.').map(Number);
      patchList = [...new Set([`${maj}_${min}`, `${maj}_${Math.max(1, min - 1)}`])];
      patchFetchedAt = Date.now() - 3300 * 1000;
    }
  }
  state.patch = patchList[0];
  return patchList;
}

const wr = (w, g) => (g ? Math.round((w / g) * 1000) / 10 : 0);
// raw[region][uggRankId][roleId] -> { uggRankId: { role: parsed } }
const perRankRole = (raw, fn) => {
  const out = {};
  for (const [rid0, roles] of Object.entries(raw?.[REGION_WORLD] || {})) {
    if (!roles) continue;
    out[rid0] = {};
    for (const [rid, rec] of Object.entries(roles)) {
      if (!ROLE_BY_ID[rid]) continue;
      try {
        const v = fn(rec);
        if (v) out[rid0][ROLE_BY_ID[rid]] = v;
      } catch {}
    }
  }
  return out;
};

// ---------- merging helpers (sum wins/games across ranks) ----------
// variants: [{ key, games, wins, ...data }] from several ranks -> the variant with most total games
function pickVariant(variants) {
  const by = new Map();
  for (const v of variants.filter(Boolean)) {
    const k = JSON.stringify(v.key);
    const cur = by.get(k) || { ...v, games: 0, wins: 0 };
    cur.games += v.games;
    cur.wins += v.wins;
    by.set(k, cur);
  }
  const best = [...by.values()].sort((a, b) => b.games - a.games)[0];
  return best ? { ...best, winRate: wr(best.wins, best.games) } : null;
}
// lists of { key, games, wins } -> summed list sorted by games
function sumLists(lists, keyOf = (x) => x.id) {
  const by = new Map();
  for (const list of lists) for (const x of list || []) {
    const k = JSON.stringify(keyOf(x));
    const cur = by.get(k) || { ...x, games: 0, wins: 0 };
    cur.games += x.games;
    cur.wins += x.wins;
    by.set(k, cur);
  }
  return [...by.values()].map((x) => ({ ...x, winRate: wr(x.wins, x.games) })).sort((a, b) => b.games - a.games);
}

// ---------- overview ----------
function parseOverview(rec) {
  const d = rec?.[0];
  if (!Array.isArray(d) || !d[6]) return null;
  const [runes, spells, start, core, skills, options, totals, , shards] = d;
  const opt = (arr) => (arr || []).filter((x) => x[2] > 0).map(([id, wins, g]) => ({ id, wins, games: g }));
  return {
    games: totals[1],
    wins: totals[0],
    runes: { key: [runes[2], runes[3], runes[4]], primary: runes[2], sub: runes[3], perks: runes[4], games: runes[0], wins: runes[1] },
    shards: { key: shards?.[2] || [], ids: (shards?.[2] || []).map(Number), games: shards?.[0] || 0, wins: shards?.[1] || 0 },
    spells: { key: spells[2], ids: spells[2], games: spells[0], wins: spells[1] },
    starting: { key: start[2], ids: start[2], games: start[0], wins: start[1] },
    core: { key: core[2], ids: core[2], games: core[0], wins: core[1] },
    skills: { key: skills[2], order: skills[2], priority: skills[3], games: skills[0], wins: skills[1] },
    options: [opt(options?.[0]), opt(options?.[1]), opt(options?.[2])],
  };
}
function mergeOverview(list) {
  list = list.filter(Boolean);
  if (!list.length) return null;
  if (list.length === 1) {
    const b = list[0];
    const withWr = (x) => ({ ...x, winRate: wr(x.wins, x.games) });
    return { ...b, winRate: wr(b.wins, b.games), runes: withWr(b.runes), shards: withWr(b.shards), spells: withWr(b.spells), starting: withWr(b.starting), core: withWr(b.core), skills: withWr(b.skills), options: b.options.map((s) => s.map(withWr)) };
  }
  const games = list.reduce((a, b) => a + b.games, 0);
  const wins = list.reduce((a, b) => a + b.wins, 0);
  return {
    games,
    wins,
    winRate: wr(wins, games),
    runes: pickVariant(list.map((b) => b.runes)),
    shards: pickVariant(list.map((b) => b.shards)),
    spells: pickVariant(list.map((b) => b.spells)),
    starting: pickVariant(list.map((b) => b.starting)),
    core: pickVariant(list.map((b) => b.core)),
    skills: pickVariant(list.map((b) => b.skills)),
    options: [0, 1, 2].map((i) => sumLists(list.map((b) => b.options[i]))),
  };
}
function overview(champKey, patch, opts) {
  return cached(`ov/${patch}/${champKey}`, path.join(META_DIR, patch, `${champKey}.json`), async () => {
    const raw = await fetchJSON(`${UGG}/overview/${patch}/ranked_solo_5x5/${champKey}/1.5.0.json`);
    const ranks = perRankRole(raw, parseOverview);
    if (!Object.keys(ranks).length) throw new Error('empty overview');
    return { fetchedAt: new Date().toISOString(), patch, ranks };
  }, opts);
}

// ---------- builds: alternatives ----------
function parseBuilds(rec) {
  const d = Array.isArray(rec) && rec.length === 2 && typeof rec[1] === 'string' ? rec[0] : rec;
  if (!Array.isArray(d) || d.length < 6) return null;
  const list = (arr, n, f) => (arr || []).filter(Boolean).map(f).filter((x) => x && x.games > 0).sort((a, b) => b.games - a.games).slice(0, n);
  return {
    keystones: list(d[0], 6, (k) => {
      const pages = (k[5] || []).map((p) => ({ primary: p[0], sub: p[1], perks: p[2], wins: p[3], games: p[4] })).sort((a, b) => b.games - a.games);
      return { keystone: k[0], primary: k[4], sub: k[1], wins: k[2], games: k[3], page: pages[0] || null };
    }),
    spells: list(d[1], 4, (x) => ({ ids: x[0], wins: x[1], games: x[2] })),
    starting: list(d[2], 4, (x) => ({ ids: x[0], wins: x[1], games: x[2] })),
    core: list(d[3], 24, (x) => ({ ids: x[0], wins: x[1], games: x[2] })),
    skillMax: list(d[4], 3, (x) => ({ order: x[0], wins: x[1], games: x[2] })),
    boots: list(d[5], 8, (x) => ({ id: x[0], wins: x[1], games: x[2] })),
    // every completed three-item set with a few games: the rarer ways to build a champion are down the list
    late: list(d[6], 40, (x) => (x[2] >= 10 ? { ids: x[0], wins: x[1], games: x[2] } : null)),
  };
}
function mergeBuilds(list) {
  list = list.filter(Boolean);
  if (!list.length) return null;
  const top = (arr, n) => arr.slice(0, n);
  const keystones = sumLists(list.map((b) => b.keystones), (k) => [k.keystone, k.sub]).map((k) => {
    const page = pickVariant(list.flatMap((b) => b.keystones.filter((x) => x.keystone === k.keystone && x.sub === k.sub && x.page).map((x) => ({ ...x.page, key: x.page.perks }))));
    return { ...k, page };
  });
  const cores = sumLists(list.map((b) => b.core), (x) => x.ids);
  const sets = sumLists(list.map((b) => b.late), (x) => x.ids);
  return {
    cores,
    sets,
    keystones: top(keystones, 6),
    spells: top(sumLists(list.map((b) => b.spells), (x) => x.ids), 4),
    starting: top(sumLists(list.map((b) => b.starting), (x) => x.ids), 4),
    core: top(cores, 6),
    skillMax: top(sumLists(list.map((b) => b.skillMax), (x) => x.order), 3),
    boots: top(sumLists(list.map((b) => b.boots)), 8),
    late: top(sets, 8),
  };
}
function builds(champKey, patch, opts) {
  return cached(`bd/${patch}/${champKey}`, path.join(META_DIR, patch, `b_${champKey}.json`), async () => {
    const raw = await fetchJSON(`${UGG}/builds/${patch}/ranked_solo_5x5/${champKey}/1.5.0.json`, { timeout: 30000 });
    return { fetchedAt: new Date().toISOString(), patch, ranks: perRankRole(raw, parseBuilds) };
  }, opts);
}

// ---------- duos & matchups (additive lists) ----------
function duos(champKey, patch, opts) {
  return cached(`du/${patch}/${champKey}`, path.join(META_DIR, patch, `d_${champKey}.json`), async () => {
    const raw = await fetchJSON(`${UGG}/champion_duos/${patch}/ranked_solo_5x5/${champKey}/1.5.0.json`, { timeout: 30000 });
    return perRankRole(raw, (rec) => (Array.isArray(rec?.[0]) ? rec[0] : []).filter((x) => Array.isArray(x) && x[2] > 0).map((x) => [x[0], x[1], x[2], x[10]]));
  }, opts);
}
function matchupData(champKey, patch, opts) {
  return cached(`mu/${patch}/${champKey}`, path.join(META_DIR, patch, `mu_${champKey}.json`), async () => {
    const raw = await fetchJSON(`${UGG}/matchups/${patch}/ranked_solo_5x5/${champKey}/1.5.0.json`, { timeout: 30000 });
    return perRankRole(raw, (rec) => (Array.isArray(rec?.[0]) ? rec[0] : []).map((x) => [x[0], x[1], x[2]]));
  }, opts);
}
const sumTriples = (lists) => {
  const by = new Map();
  for (const l of lists) for (const [k, w, g, extra] of l || []) {
    const c = by.get(k) || [k, 0, 0, extra];
    c[1] += w;
    c[2] += g;
    by.set(k, c);
  }
  return [...by.values()];
};

// ---------- main build ----------
// style: one of the champion's other ways to build (an id from the returned `styles`); anything else is the main build
export async function getBuild(champId, role, tiersSel = DEFAULT_TIERS, { style = '' } = {}) {
  const st = await loadStatic();
  const champ = st.champions.find((c) => c.id === champId);
  if (!champ) throw new Error(`Unknown champion: ${champId}`);
  const patches = await getPatches();
  const sel = resolveTiers(tiersSel);

  let lastErr;
  for (const patch of patches.slice(0, 2)) {
    try {
      const [ov, bd] = await Promise.all([overview(champ.key, patch), builds(champ.key, patch).catch(() => null)]);
      const games = Object.fromEntries(Object.entries(ov.ranks?.[ALL_ID] || {}).map(([r, b]) => [r, b.games]));
      const total = Object.values(games).reduce((a, b) => a + b, 0);
      const rolesSorted = Object.entries(games).sort((a, b) => b[1] - a[1]).map(([r]) => r);
      const useRole = role && has(games, role) ? role : rolesSorted[0];
      if (!useRole) continue;
      let ids = sel.ids;
      let b = mergeOverview(ids.map((id) => ov.ranks?.[id]?.[useRole]));
      let fallback = false;
      if (!b || b.games < MIN_GAMES) {
        // too few games for this selection: use all ranks
        const all = mergeOverview([ov.ranks?.[ALL_ID]?.[useRole]]);
        if (all && (!b || all.games > b.games)) {
          b = all;
          ids = [ALL_ID];
          fallback = true;
        }
      }
      if (!b || (b.games < 150 && patch === patches[0] && patches[1])) continue;
      const alt = mergeBuilds(ids.map((id) => bd?.ranks?.[id]?.[useRole])) || mergeBuilds([bd?.ranks?.[ALL_ID]?.[useRole]]);
      const styles = championStyles(st, champ, b, alt, mergeBuilds([bd?.ranks?.[ALL_ID]?.[useRole]]));
      const pageOf = (s) => {
        const x = styleBuild({ st, style: s, b, alt, cores: s.cores, sets: s.from, mainKind: styles[0].kind, isBoots: isBootsIn(st) });
        return expand(st, champ, x.b, x.alt);
      };
      const main = pageOf(styles[0]);
      styles[0].core = main.items.slice(0, 3);
      const same = (s) => s.core.every((id) => styles[0].core.includes(id));
      const listed = styles.filter((s) => s.main || !same(s));
      if (listed.filter((s) => s.main || s.share >= 3).length < 2 && listed.length < 4) {
        const { cores, from } = styles[0];
        const p = otherPath({ st, main: styles[0], sets: from });
        if (p) {
          listed.push({ ...p.path, cores, from });
          Object.assign(styles[0], p.rest);
        }
      }
      const chosen = listed.find((s) => s.id === style && !s.main);
      const page = chosen ? pageOf(chosen) : main;
      const share = total ? Math.round((games[useRole] / total) * 1000) / 10 : 0;
      return {
        champion: champId,
        championKey: champ.key,
        role: useRole,
        requestedRole: role || null,
        patch: patch.replace('_', '.'),
        tiers: fallback ? [...TIERS] : tiersSel,
        rankFallback: fallback,
        lowSample: b.games < 1000,
        offRole: share < 5,
        source: 'U.GG',
        fetchedAt: ov.fetchedAt,
        roles: rolesSorted.map((r) => ({ role: r, share: total ? Math.round((games[r] / total) * 1000) / 10 : 0 })),
        ...page,
        style: chosen?.id || styles[0].id,
        kind: chosen?.kind || styles[0].kind,
        styles: listed.map(({ cores, from, ...s }) => s),
      };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr || new Error(`No statistics for ${champ.name} yet.`);
}

const isBootsIn = (st) => (id) => !!st.items[id]?.tags?.includes('Boots') && id !== 1001;

// The champion's ways to build in the selected ranks; all ranks when those hold too few completed builds.
function championStyles(st, champ, b, alt, all) {
  const enough = (alt?.sets || []).reduce((a, s) => a + s.games, 0) >= 3000;
  const from = enough || !all ? alt : all;
  const core = b.core.ids.filter((id) => st.items[id] && !isBootsIn(st)(id));
  const list = listStyles({ st, core, arch: archetype(st, { core: { ids: core } }, champ), sets: from?.sets || [], allSets: from === all ? from?.sets : all?.sets, sturdy: (champ.tags || []).includes('Tank') });
  return list.map((s) => ({ ...s, cores: (s.wide ? all : from)?.cores || [], from: (s.wide ? all : from)?.sets || [] }));
}

// one rune page, ready for the UI: { primary, sub, perks, shards, games, winRate } with ids
export function runePage(st, r) {
  const tree = (id) => {
    const t = st.runes.find((x) => x.id === id);
    return t ? { id: t.id, name: t.name, icon: t.icon } : null;
  };
  const perk = (pid) => {
    for (const t of st.runes) for (const slot of t.slots) for (const x of slot) if (x.id === pid) return { ...x, tree: t.id };
    return { id: pid, name: String(pid), icon: null };
  };
  const shards = r.shards.map((id) => ({ id, name: SHARDS[id] || String(id), icon: SHARD_ICONS[id] ? `perk-images/StatMods/${SHARD_ICONS[id]}` : null }));
  return { primary: tree(r.primary), sub: tree(r.sub), perks: r.perks.map(perk), shards, games: r.games, winRate: r.winRate };
}

function expand(st, champ, b, alt) {
  const isBoots = isBootsIn(st);
  const usable = (id) => !!st.items[id] && !isBoots(id) && !(st.items[id].tags || []).includes('Consumable');
  const W = (x) => ({ ...x, winRate: x.winRate ?? wr(x.wins, x.games) });
  const coreIds = b.core.ids.filter((id) => !isBoots(id) && st.items[id]);

  let boots = null;
  let bootsOptions = [];
  if (alt?.boots?.length) {
    bootsOptions = alt.boots.filter((x) => x.id === 0 || isBoots(x.id)).map(W);
    boots = bootsOptions[0] && bootsOptions[0].id !== 0 ? bootsOptions[0].id : null;
  } else {
    boots = b.core.ids.find(isBoots) || b.options.flat().find((x) => isBoots(x.id))?.id || null;
  }
  if (NO_BOOTS_CHAMPS.has(champ.id)) boots = null;

  const chosen = [...coreIds];
  const clash = itemConflicts(st);
  const fits = (id) => !chosen.some((c) => clash(c, id)); // never two Lifeline / Spellblade / tear items...
  const lateCandidates = [...b.options.flat(), ...(alt?.late || []).flatMap((s) => s.ids.map((id) => ({ id, games: s.games, wins: s.wins })))].map(W);
  for (const slot of b.options) {
    let p = slot.map(W).filter((x) => fits(x.id) && usable(x.id) && !SNOWBALL.has(x.id));
    if (!p.length) p = lateCandidates.filter((x) => fits(x.id) && usable(x.id) && !SNOWBALL.has(x.id));
    if (!p.length) continue;
    const maxG = Math.max(1, ...p.map((x) => x.games));
    chosen.push(p.map((x) => ({ ...x, score: (x.games / maxG) * 10 + (x.games >= maxG * 0.4 ? x.winRate * 0.5 : 0) })).sort((x, y) => y.score - x.score)[0].id);
  }
  for (const x of [...lateCandidates].sort((a, c) => c.games - a.games)) {
    if (chosen.length >= (boots ? 5 : 6)) break;
    if (fits(x.id) && usable(x.id) && !SNOWBALL.has(x.id)) chosen.push(x.id);
  }
  const situationalPool = [];
  for (const x of lateCandidates) if (!chosen.includes(x.id) && usable(x.id) && !situationalPool.some((s) => s.id === x.id)) situationalPool.push(x);

  const page = (r, shards = []) => runePage(st, { ...r, shards });
  const spellList = (ids) => ids.map((k) => st.spells.find((s) => s.key === k)).filter(Boolean);
  const strip = ({ key, wins, ...rest }) => rest;

  return {
    games: b.games,
    winRate: b.winRate,
    runes: page(b.runes, b.shards.ids),
    runeAlternatives: (alt?.keystones || []).filter((k) => k.page).slice(0, 4).map((k) => {
      const { primary, sub, perks } = page(k.page);
      return { keystone: perks.find((p) => p.id === k.keystone) || perks[0], primary, sub, perks, games: k.games, winRate: W(k).winRate };
    }),
    spells: { ...strip(b.spells), list: spellList(b.spells.ids) },
    spellAlternatives: (alt?.spells || []).map((s) => ({ ...strip(W(s)), list: spellList(s.ids) })),
    starting: strip(b.starting),
    startingAlternatives: (alt?.starting || []).map((s) => strip(W(s))),
    core: { ...strip(b.core), ids: coreIds },
    coreAlternatives: (alt?.core || []).map((c) => ({ ...strip(W(c)), ids: c.ids.filter((id) => st.items[id]) })),
    boots,
    bootsOptions: bootsOptions.filter((x) => x.id === 0 || st.items[x.id]).map(strip),
    skills: strip(b.skills),
    skillMax: (alt?.skillMax || []).map((s) => strip(W(s))),
    options: b.options.map((slot) => slot.map(W).filter((x) => usable(x.id) && !coreIds.includes(x.id)).map(strip)),
    situationalPool: situationalPool.sort((a, c) => c.games - a.games).slice(0, 8).map(strip),
    items: chosen.slice(0, boots ? 5 : 6),
  };
}

// ---------- matchups / duos ----------
// opts.peek: only use cached data (don't wait for a download)
export async function getMatchups(champId, role, tiersSel = DEFAULT_TIERS, opts = {}) {
  const st = await loadStatic();
  const champ = st.champions.find((c) => c.id === champId);
  if (!champ || !has(ROLES, role)) return { tiers: null, list: [] };
  const patches = await getPatches();
  const byKey = new Map(st.champions.map((c) => [c.key, c.id]));
  for (const patch of patches.slice(0, 2)) {
    let data;
    try {
      data = await matchupData(champ.key, patch, opts);
    } catch {
      continue;
    }
    if (!data) return { tiers: null, list: [], pending: true };
    let sel = resolveTiers(tiersSel);
    let rows = sumTriples(sel.ids.map((id) => data[id]?.[role]));
    let fallback = false;
    if (rows.reduce((a, x) => a + x[2], 0) < 2000) {
      rows = data[ALL_ID]?.[role] || [];
      fallback = true;
    }
    if (rows.reduce((a, x) => a + x[2], 0) < 300) continue;
    return {
      tiers: fallback ? [...TIERS] : tiersSel,
      list: rows.filter((x) => byKey.has(x[0])).map(([key, wins, games]) => ({ champion: byKey.get(key), games, winRate: wr(wins, games) })).sort((a, b) => b.games - a.games),
    };
  }
  return { tiers: null, list: [] };
}

// ---------- counters ----------
// U.GG's counters file, per rank and lane: [[wins, games], [laneBest, laneWorst, otherBest, otherWorst]],
// each list holding [champKey, roleId, wins, games] from this champion's side. The lane lists are the
// matchups file's extremes (we use the full matchups list for the lane), so only the other-role lists are kept.
function countersData(champKey, patch, opts) {
  return cached(`co/${patch}/${champKey}`, path.join(META_DIR, patch, `co_${champKey}.json`), async () => {
    const raw = await fetchJSON(`${UGG}/counters/${patch}/ranked_solo_5x5/${champKey}/1.5.0.json`, { timeout: 30000 });
    return perRankRole(raw, (rec) => {
      const lists = Array.isArray(rec?.[1]) ? rec[1] : [];
      const keep = (l) => (Array.isArray(l) ? l : []).filter((x) => Array.isArray(x) && x[3] > 0).map((x) => [x[0], x[1], x[2], x[3]]);
      return { best: keep(lists[2]), worst: keep(lists[3]) };
    });
  }, opts);
}

// Who beats this champion in its lane and from the other lanes, for the selected ranks.
export async function getCounters(champId, role, tiersSel = DEFAULT_TIERS, opts = {}) {
  const st = await loadStatic();
  const champ = st.champions.find((c) => c.id === champId);
  if (!champ || !has(ROLES, role)) return null;
  const lane = await getMatchups(champId, role, tiersSel, opts);
  const byKey = new Map(st.champions.map((c) => [c.key, c.id]));
  const laneGames = lane.list.reduce((a, m) => a + m.games, 0);
  const avg = laneGames ? Math.round((lane.list.reduce((a, m) => a + m.winRate * m.games, 0) / laneGames) * 10) / 10 : null;
  let others = { best: [], worst: [] };
  for (const patch of (await getPatches()).slice(0, 2)) {
    let data;
    try { data = await countersData(champ.key, patch, opts); } catch { continue; }
    if (!data) break;
    const merge = (ids, which) => {
      const by = new Map();
      for (const id of ids) for (const [key, rid, w, g] of data[id]?.[role]?.[which] || []) {
        const k = `${key}:${rid}`;
        const c = by.get(k) || { key, rid, w: 0, g: 0 };
        c.w += w; c.g += g; by.set(k, c);
      }
      return [...by.values()];
    };
    let ids = resolveTiers(tiersSel).ids;
    if (merge(ids, 'best').concat(merge(ids, 'worst')).reduce((a, x) => a + x.g, 0) < 1500) ids = [ALL_ID];
    const shape = (rows) => rows
      .filter((x) => byKey.has(x.key) && ROLE_BY_ID[String(x.rid)] && ROLE_BY_ID[String(x.rid)] !== role && x.g >= 100)
      .map((x) => ({ champion: byKey.get(x.key), role: ROLE_BY_ID[String(x.rid)], games: x.g, winRate: wr(x.w, x.g) }));
    others = {
      best: shape(merge(ids, 'best')).sort((a, b) => b.winRate - a.winRate).slice(0, 6),
      worst: shape(merge(ids, 'worst')).sort((a, b) => a.winRate - b.winRate).slice(0, 6),
      tiers: ids[0] === ALL_ID ? [...TIERS] : tiersSel,
    };
    if (others.best.length || others.worst.length) break;
  }
  return { champion: champId, role, tiers: lane.tiers, pending: !!lane.pending, avg, games: laneGames, lane: lane.list, others };
}

export async function getDuos(champId, role, tiersSel = DEFAULT_TIERS, opts = {}) {
  const st = await loadStatic();
  const champ = st.champions.find((c) => c.id === champId);
  if (!champ || !has(ROLES, role)) return null;
  const patches = await getPatches();
  const byKey = new Map(st.champions.map((c) => [c.key, c.id]));
  for (const patch of patches.slice(0, 2)) {
    let data;
    try {
      data = await duos(champ.key, patch, opts);
    } catch {
      continue;
    }
    if (!data) return { pending: true };
    let rows = sumTriples(resolveTiers(tiersSel).ids.map((id) => data[id]?.[role]));
    let total = rows.reduce((a, d) => a + d[2], 0);
    if (total < 5000) {
      rows = data[ALL_ID]?.[role] || [];
      total = rows.reduce((a, d) => a + d[2], 0);
    }
    if (!rows.length) continue;
    const partnerRole = ROLE_BY_ID[String(rows[0][3])] || null;
    const list = rows.filter((x) => byKey.has(x[0]) && x[2] >= Math.max(150, total * 0.004)).map(([key, wins, games]) => ({ champion: byKey.get(key), games, winRate: wr(wins, games) }));
    return { partnerRole, best: [...list].sort((a, b) => b.winRate - a.winRate).slice(0, 5), popular: [...list].sort((a, b) => b.games - a.games).slice(0, 5) };
  }
  return null;
}

// ---------- tier list (merged across selected ranks) ----------
function rankingFile(patch, name) {
  return cached(`tl/${patch}/${name}`, path.join(META_DIR, patch, `rank_${name}.json`), async () => {
    const raw = await fetchJSON(`${UGG}/champion_ranking/world/${patch}/ranked_solo_5x5/${name}/1.5.0.json`);
    const src = Array.isArray(raw) ? raw[0] : raw;
    const bans = (Array.isArray(raw) && raw[1]) || {};
    const roles = {};
    for (const [role, key] of Object.entries({ top: 'top', jungle: 'jungle', mid: 'mid', adc: 'adc', support: 'supp' })) {
      roles[role] = (src?.[key] || []).filter((r) => r[3] > 0).map((r) => [Number(r[0]), r[2], r[3]]);
    }
    if (Object.values(roles).every((r) => !r.length)) throw new Error('empty ranking');
    return { total: bans.total_matches || 0, bans: Object.fromEntries(Object.entries(bans).filter(([k]) => /^\d+$/.test(k)).map(([k, v]) => [k, v])), roles };
  });
}

export async function getTierList(tiersSel = DEFAULT_TIERS) {
  const st = await loadStatic();
  const patches = await getPatches();
  const sel = resolveTiers(tiersSel);
  const byKey = new Map(st.champions.map((c) => [c.key, c.id]));
  for (const patch of patches.slice(0, 2)) {
    try {
      const files = await Promise.all(sel.names.map((n) => rankingFile(patch, n)));
      const total = files.reduce((a, f) => a + f.total, 0);
      const bans = {};
      for (const f of files) for (const [k, v] of Object.entries(f.bans)) bans[k] = (bans[k] || 0) + v;
      const res = { patch: patch.replace('_', '.'), tiers: tiersSel, totalMatches: total, roles: {}, champRoles: {}, champRoleShares: {} };
      const champGames = {};
      for (const role of Object.keys(ROLES)) {
        const rows = sumTriples(files.map((f) => f.roles[role]));
        for (const [k, , g] of rows) (champGames[k] ||= {})[role] = g;
        const pct = (n) => Math.round((n / (total || 1)) * 10000) / 100;
        const list = rows
          .filter(([k]) => byKey.has(k))
          .map(([k, w, g]) => ({ champion: byKey.get(k), games: g, winRate: wr(w, g), pickRate: pct(g), banRate: pct(bans[k] || 0) }))
          .filter((r) => r.pickRate >= 1 && r.games >= 50)
          .map((r) => ({ ...r, score: Math.round((r.winRate + Math.log2(1 + r.pickRate) * 0.9 + Math.log2(1 + r.banRate) * 0.4) * 100) / 100 }))
          .sort((a, b) => b.score - a.score);
        list.forEach((r, i) => {
          const q = i / Math.max(1, list.length);
          r.tier = q < 0.08 ? 'S+' : q < 0.22 ? 'S' : q < 0.45 ? 'A' : q < 0.7 ? 'B' : q < 0.88 ? 'C' : 'D';
        });
        res.roles[role] = list;
      }
      // which roles each champion is really played in (>= 10% of its games)
      for (const [k, roles] of Object.entries(champGames)) {
        const id = byKey.get(Number(k));
        if (!id) continue;
        const sum = Object.values(roles).reduce((a, b) => a + b, 0);
        res.champRoles[id] = Object.entries(roles).filter(([, g]) => g / sum >= 0.1).sort((a, b) => b[1] - a[1]).map(([r]) => r);
        res.champRoleShares[id] = sharesFromGames(roles);
      }
      return res;
    } catch {}
  }
  return null;
}

// ---------- lane shares for champion select ----------
// How often each champion is played in each lane, for the ranks you selected. Three sources are blended
// so the estimate stays sharp for popular picks and stable for rare ones or at the start of a patch:
//   current patch (weight 1) + previous patch (weight 0.35, lanes rarely move in one patch)
//   then, when the selection has few games of that champion, a pull toward all-ranks shares.
const roleShareMem = new Map();
const PRIOR_GAMES = 1500; // all-ranks shares count as this many games of evidence
export async function laneGames(patch, names) {
  const files = await Promise.all(names.map((n) => rankingFile(patch, n)));
  const out = {};
  for (const role of Object.keys(ROLES)) for (const [k, , g] of sumTriples(files.map((f) => f.roles[role]))) (out[k] ||= {})[role] = g;
  return out;
}
export async function getRoleShares(tiersSel = DEFAULT_TIERS) {
  const sel = resolveTiers(tiersSel);
  const memKey = sel.key;
  const hit = roleShareMem.get(memKey);
  if (hit && Date.now() - hit.at < 3600 * 1000) return hit.map;
  const st = await loadStatic();
  const byKey = new Map(st.champions.map((c) => [c.key, c.id]));
  const patches = (await getPatches()).slice(0, 2);
  const load = (patch, names) => laneGames(patch, names).catch(() => ({}));
  const [cur, prev, allCur, allPrev] = await Promise.all([
    load(patches[0], sel.names), patches[1] ? load(patches[1], sel.names) : {},
    load(patches[0], ['overall']), patches[1] ? load(patches[1], ['overall']) : {},
  ]);
  const map = {};
  for (const k of new Set([...Object.keys(cur), ...Object.keys(prev), ...Object.keys(allCur)])) {
    const id = byKey.get(Number(k));
    if (!id) continue;
    const mix = (a, b) => Object.fromEntries(Object.keys(ROLES).map((r) => [r, (a?.[r] || 0) + 0.35 * (b?.[r] || 0)]));
    const mine = mix(cur[k], prev[k]);
    const all = sharesFromGames(mix(allCur[k], allPrev[k]));
    const n = Object.values(mine).reduce((a, b) => a + b, 0);
    if (!n && !all) continue;
    map[id] = Object.fromEntries(Object.keys(ROLES).map((r) => [r, Math.round((((mine[r] || 0) + PRIOR_GAMES * (all?.[r] || 0)) / (n + (all ? PRIOR_GAMES : 0))) * 10000) / 10000]));
  }
  if (Object.keys(map).length) roleShareMem.set(memKey, { at: Date.now(), map });
  return map;
}

// ---------- scheduled refresh ----------
export async function refreshAll({ log = console.log, force = false } = {}) {
  const st = await loadStatic();
  if (!st || state.running) return;
  state.running = true;
  try {
    const [patch] = await getPatches(true);
    log(`[meta] refreshing statistics for ${st.champions.length} champions (patch ${patch.replace('_', '.')})`);
    let ok = 0;
    let refreshed = 0;
    let errors = 0;
    await pool(st.champions, 3, async (c) => {
      // after a restart the index is empty: the file's date says how old the data is
      const key = `ov/${patch}/${c.key}`;
      if (!fetchedAt.has(key)) {
        const at = await fs.stat(path.join(META_DIR, patch, `${c.key}.json`)).then((x) => x.mtimeMs, () => null);
        if (at) fetchedAt.set(key, at);
      }
      const needs = force || ageOf(key) > FRESH_MS - 30 * 60 * 1000;
      try {
        if (needs) {
          await overview(c.key, patch, { force: true });
          refreshed++;
          await sleep(120);
        }
        ok++;
      } catch {
        errors++;
      }
    });
    await getTierList(DEFAULT_TIERS).catch(() => {});
    await getTierList([...TIERS]).catch(() => {});
    Object.assign(state, { lastFullRefresh: new Date().toISOString(), champsCached: ok, refreshed, errors });
    log(`[meta] done: ${refreshed} refreshed, ${ok - refreshed} already fresh, ${errors} errors`);
    try {
      const keep = new Set(patchList.slice(0, 2));
      for (const dir of await fs.readdir(META_DIR)) if (!keep.has(dir)) await fs.rm(path.join(META_DIR, dir), { recursive: true, force: true });
      for (const old of ['meta', 'meta2', 'meta3']) await fs.rm(path.join(DATA_DIR, old), { recursive: true, force: true });
    } catch {}
  } finally {
    state.running = false;
  }
}

// Warm the cache for specific champions (e.g. the ones you play most).
export async function prefetch(champIds, { log = () => {} } = {}) {
  const st = await loadStatic();
  const [patch] = await getPatches();
  for (const id of champIds) {
    const c = st.champions.find((x) => x.id === id);
    if (!c) continue;
    await Promise.all([overview(c.key, patch), builds(c.key, patch), matchupData(c.key, patch), duos(c.key, patch)].map((p) => p.catch(() => null)));
    log(`[prefetch] ${id}`);
    await sleep(300);
  }
}

export async function getMetaStatus() {
  return { ...state, patches: patchList?.slice(0, 2) || [] };
}
