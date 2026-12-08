// coachless.gg builds (second opinion). Personal use, enabled by the user; light usage:
// one request per champion/role/rank selection, cached 12h on disk, single-flight, backoff on failure.
// Their metric is WPA ("win probability added", in %), which is less biased than raw win rate.
import path from 'node:path';
import { DATA_DIR } from './paths.js';
import { loadStatic } from './ddragon.js';
import { cached, TIERS } from './meta.js';

const API = 'https://api.coachless.gg/api';
const DIR = path.join(DATA_DIR, 'coachless');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const ROLE = { top: 0, jungle: 1, mid: 2, adc: 3, support: 4 };
const REGIONS = Array.from({ length: 14 }, (_, i) => i);

async function call(method, endpoint, body, timeout = 30000) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(`${API}/${endpoint}`, {
      method,
      signal: ctrl.signal,
      headers: { 'User-Agent': UA, Accept: 'application/json', 'Content-Type': 'application/json', Origin: 'https://coachless.gg', Referer: 'https://coachless.gg/' },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new Error(`coachless HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(t);
  }
}

let patchCache = null;
async function coachlessPatch() {
  if (patchCache && Date.now() - patchCache.at < 6 * 3600 * 1000) return patchCache.p;
  const list = await call('GET', 'ChampionWinprob/GetPatches', null, 20000);
  const latest = list.filter((x) => x.matchCount > 0).sort((a, b) => b.major - a.major || b.patch - a.patch)[0];
  patchCache = { at: Date.now(), p: { major: latest.major, patch: latest.patch, label: latest.label, matchCount: latest.matchCount } };
  return patchCache.p;
}

const BLOCKS = { 0: 'starter', 1: 'early', 2: 'core', 3: 'next', 4: 'situational' };
function normalize(raw, st) {
  const items = (blk) => (blk?.items || []).filter((i) => i.itemId && st.items[i.itemId]).map((i) => ({ id: i.itemId, wpa: i.wpa, games: i.occurrence || 0, choose: !!i.chooseOne, highlighted: !!i.highlighted }));
  const builds = (raw?.builds || []).map((b) => {
    const blocks = {};
    for (const blk of b.itemBlocks || []) blocks[BLOCKS[blk.type] || `t${blk.type}`] = items(blk);
    return {
      keystone: b.keystone,
      winRate: b.winrate,
      games: b.occurrence,
      mostPopular: !!b.mostPopular,
      firstItem: b.firstItemId,
      secondItem: b.secondItemId,
      starter: b.starterIds || [],
      runes: { primary: b.runes?.primaryTree, sub: b.runes?.secondaryTree, perks: b.runes?.selectedRunes || [], shards: b.runes?.selectedShards || [] },
      // best and worst runes by WPA (with a decent sample)
      runeWpa: (b.runes?.runeStats || []).filter((r) => r.occurrence >= 500).map((r) => ({ id: r.rune, wpa: r.wpa, games: r.occurrence })),
      blocks,
    };
  });
  return {
    builds,
    spells: (raw?.spellDuos || []).map((s) => ({ ids: s.spellIds, wpa: s.wpa, games: s.occurrence })),
  };
}

// tiers: our tier names -> coachless leagueTiers (Iron=0 ... Challenger=9)
export async function getCoachless(champId, role, tiers, { peek = false } = {}) {
  const st = await loadStatic();
  const champ = st.champions.find((c) => c.id === champId);
  if (!champ || !Object.hasOwn(ROLE, role)) return null;
  const p = await coachlessPatch();
  const leagueTiers = tiers.map((t) => TIERS.indexOf(t)).filter((i) => i >= 0);
  const key = `${p.major}_${p.patch}/${champ.key}_${role}_${leagueTiers.join('')}`;
  const data = await cached(`cl/${key}`, path.join(DIR, `${key.replace('/', '_')}.json`), async () => {
    const raw = await call('POST', 'ChampionWinprob/GetRecommendedBuilds', {
      commonFilters: { patch: { major: p.major, patch: p.patch, patchAdditions: 0 }, championIds: [champ.key], matchupChampionIds: null, form: null, regions: REGIONS, leagueTiers, role: ROLE[role] },
    });
    return { fetchedAt: new Date().toISOString(), patch: p.label, ...normalize(raw, st) };
  }, { peek });
  return data;
}
