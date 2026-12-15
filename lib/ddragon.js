// Riot Data Dragon: official static data (champions, items, runes, spells, images).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fetchJSON } from './http.js';
import { DATA_DIR } from './paths.js';

const DD = 'https://ddragon.leagueoflegends.com';
const CDRAGON = 'https://raw.communitydragon.org/latest/plugins/rcp-be-lol-game-data/global/default';
const DETAIL_SCHEMA = 3; // bump when the cached detail shape changes (3: animated splash videos)

// CommunityDragon serves '/lol-game-data/assets/X' at '<CDRAGON>/x' (lower-cased).
const cdAsset = (p) => (p ? `${CDRAGON}/${p.replace(/^\/lol-game-data\/assets\//i, '').toLowerCase()}` : null);
const RARITY = { kEpic: 'epic', kLegendary: 'legendary', kMythic: 'mythic', kUltimate: 'ultimate', kTranscendent: 'transcendent', kExalted: 'exalted' };

// Chromas (recolours) and rarity per skin number. Data Dragon only says that a skin has chromas, not which.
async function skinExtras(key) {
  try {
    const j = await fetchJSON(`${CDRAGON}/v1/champions/${key}.json`);
    const out = {};
    for (const s of j.skins || []) {
      const num = s.id % 1000;
      out[num] = {
        rarity: RARITY[s.rarity] || null,
        legacy: !!s.isLegacy,
        // Riot's animated splash (Ultimate and a few other skins): wide cut for the banner, centred cut is lighter
        ...(s.collectionSplashVideoPath || s.splashVideoPath ? { video: cdAsset(s.collectionSplashVideoPath || s.splashVideoPath), videoSmall: cdAsset(s.splashVideoPath || s.collectionSplashVideoPath) } : {}),
        chromas: (s.chromas || []).map((c) => ({ id: c.id, name: c.name, colors: (c.colors || []).slice(0, 2), img: cdAsset(c.chromaPath) })).filter((c) => c.img),
      };
    }
    return out;
  } catch {
    return null;
  }
}
const STATIC_FILE = path.join(DATA_DIR, 'static.json');
const DETAIL_DIR = path.join(DATA_DIR, 'champions');

let cache = null;

export async function loadStatic() {
  if (cache) return cache;
  try {
    cache = JSON.parse(await fs.readFile(STATIC_FILE, 'utf8'));
  } catch {
    cache = null;
  }
  return cache;
}

export async function latestVersion() {
  const versions = await fetchJSON(`${DD}/api/versions.json`);
  return versions[0];
}

// Downloads everything if the patch changed (or force). Returns { version, changed }.
export async function updateStatic({ force = false, log = console.log } = {}) {
  const version = await latestVersion();
  const current = await loadStatic();
  if (!force && current?.version === version) return { version, changed: false };

  log(`[ddragon] downloading static data for patch ${version}`);
  const base = `${DD}/cdn/${version}/data/en_US`;
  const [champs, items, runes, summs] = await Promise.all([
    fetchJSON(`${base}/champion.json`),
    fetchJSON(`${base}/item.json`),
    fetchJSON(`${base}/runesReforged.json`),
    fetchJSON(`${base}/summoner.json`),
  ]);

  const champions = Object.values(champs.data)
    .map((c) => ({
      id: c.id,
      key: Number(c.key),
      name: c.name,
      title: c.title,
      tags: c.tags,
      info: c.info,
      partype: c.partype,
      range: c.stats.attackrange,
      image: c.image.full,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Keep only Summoner's Rift items (ids < 10000 are SR/base variants, bigger ids belong to other modes).
  const itemMap = {};
  for (const [id, it] of Object.entries(items.data)) {
    if (Number(id) >= 10000) continue;
    if (!it.maps?.['11']) continue;
    itemMap[id] = {
      id: Number(id),
      name: it.name,
      plaintext: it.plaintext || '',
      description: it.description || '',
      gold: it.gold?.total ?? 0,
      purchasable: it.gold?.purchasable !== false && it.inStore !== false,
      tags: it.tags || [],
      from: (it.from || []).map(Number),
      into: (it.into || []).map(Number),
      depth: it.depth || 1,
      requiredAlly: it.requiredAlly || null,
      requiredChampion: it.requiredChampion || null,
      stats: it.stats || {},
    };
  }

  const runeTrees = runes.map((t) => ({
    id: t.id,
    key: t.key,
    name: t.name,
    icon: t.icon,
    slots: t.slots.map((s) => s.runes.map((r) => ({ id: r.id, key: r.key, name: r.name, icon: r.icon, shortDesc: r.shortDesc }))),
  }));

  const spells = Object.values(summs.data)
    .filter((s) => s.modes.includes('CLASSIC'))
    .map((s) => ({ id: s.id, key: Number(s.key), name: s.name, description: s.description, image: s.image.full }));

  cache = { version, updatedAt: new Date().toISOString(), champions, items: itemMap, runes: runeTrees, spells };
  await atomicWrite(STATIC_FILE, JSON.stringify(cache));
  // Old champion details are patch-specific; they are ignored by version, then cleaned up here.
  try {
    for (const f of await fs.readdir(DETAIL_DIR)) if (!/\.(en_US|ro_RO)\.json$/.test(f)) await fs.rm(path.join(DETAIL_DIR, f), { force: true });
  } catch {}
  return { version, changed: true };
}

// Abilities, tips, lore and skins for a champion (memory + disk cache per patch & language).
const detailMem = new Map();
export const forgetDetails = () => detailMem.clear(); // they stay on disk
const detailInflight = new Map();
async function atomicWrite(file, text) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.${Date.now()}.${Math.random().toString(36).slice(2)}.tmp`;
  await fs.writeFile(tmp, text);
  await fs.rename(tmp, file).catch(() => fs.rm(tmp, { force: true }));
}

export async function championDetail(id, lang = 'en') {
  const locale = lang === 'ro' ? 'ro_RO' : 'en_US';
  const st = await loadStatic();
  if (!st) throw new Error('Static data not loaded yet');
  const champ = st.champions.find((c) => c.id === id);
  if (!champ) throw new Error(`Unknown champion ${String(id).slice(0, 40)}`);
  const memKey = `${st.version}/${locale}/${id}`;
  if (detailMem.has(memKey)) return detailMem.get(memKey);
  if (detailInflight.has(memKey)) return detailInflight.get(memKey);
  const p = (async () => {
    const file = path.join(DETAIL_DIR, `${id}.${locale}.json`);
    try {
      const d = JSON.parse(await fs.readFile(file, 'utf8'));
      if (d.version === st.version && d.schema === DETAIL_SCHEMA) return d;
    } catch {}
    let usedLocale = locale;
    const raw = await fetchJSON(`${DD}/cdn/${st.version}/data/${locale}/champion/${id}.json`).catch(() => {
      usedLocale = 'en_US';
      return fetchJSON(`${DD}/cdn/${st.version}/data/en_US/champion/${id}.json`);
    });
    const c = raw.data[id];
    const extras = await skinExtras(c.key);
    const detail = {
      schema: DETAIL_SCHEMA,
      id: c.id,
      key: Number(c.key),
      version: st.version,
      locale: usedLocale,
      lore: c.lore,
      allytips: c.allytips || [],
      enemytips: c.enemytips || [],
      passive: { name: c.passive.name, description: c.passive.description, image: c.passive.image.full },
      spells: c.spells.map((s, i) => ({
        key: 'QWER'[i],
        id: s.id,
        name: s.name,
        description: s.description,
        cooldown: s.cooldownBurn,
        cost: s.costBurn,
        range: s.rangeBurn,
        image: s.image.full,
      })),
      // Data Dragon also lists every chroma as a "skin" (same splash art): keep real skins only, chromas nested.
      skins: c.skins
        .filter((s) => !extras || extras[s.num])
        .map((s) => ({ num: s.num, name: s.name === 'default' ? c.name : s.name, ...(extras?.[s.num] || { chromas: [] }) })),
      stats: c.stats,
    };
    // never store an English fallback under the Romanian file name
    if (usedLocale === locale && extras) await atomicWrite(file, JSON.stringify(detail)).catch(() => {});
    return detail;
  })();
  detailInflight.set(memKey, p);
  try {
    const d = await p;
    if (d.locale === locale) detailMem.set(memKey, d);
    return d;
  } finally {
    detailInflight.delete(memKey);
  }
}
