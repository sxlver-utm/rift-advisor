// Extra champion knowledge:
//  - League of Legends Wiki "Module:ChampionData/data" (CC BY-SA): damage type, ratings, difficulty, release date...
//  - Official Riot patch notes: per-champion and per-item changes for the current patch.
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR } from './paths.js';
import { loadStatic } from './ddragon.js';
import { changeKind } from './patchkind.js';

const UA = 'RiftAdvisor/1.0 (local fan tool)';
const WIKI_URL = 'https://wiki.leagueoflegends.com/en-us/api.php?action=query&prop=revisions&titles=Module:ChampionData/data&rvprop=content&rvslots=main&format=json&formatversion=2';
const WIKI_FILE = path.join(DATA_DIR, 'wiki-champions.json');
const WIKI_MAX_AGE = 3 * 24 * 3600 * 1000;
const NOTES_MAX_AGE = 6 * 3600 * 1000;
const NOTES_FORMAT = 2; // raise it when parseNotes changes, so saved notes are parsed again

async function fetchText(url, { timeout = 25000 } = {}) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeout);
  try {
    const res = await fetch(url, { signal: ctrl.signal, redirect: 'follow', headers: { 'User-Agent': UA, Accept: 'text/html,application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

async function readJSON(file, maxAge) {
  try {
    const st = await fs.stat(file);
    const data = JSON.parse(await fs.readFile(file, 'utf8'));
    return { data, fresh: Date.now() - st.mtimeMs < maxAge };
  } catch {
    return null;
  }
}
async function writeJSON(file, data) {
  await fs.mkdir(path.dirname(file), { recursive: true });
  await fs.writeFile(file + '.tmp', JSON.stringify(data));
  await fs.rename(file + '.tmp', file);
}

// Single-flight: concurrent callers share one download.
const inflight = new Map();
function once(key, fn) {
  if (!inflight.has(key)) inflight.set(key, fn().finally(() => inflight.delete(key)));
  return inflight.get(key);
}

// ---------- wiki ----------
function parseWikiLua(src) {
  const out = {};
  // top-level entries are indented by exactly two spaces: `  ["Name"] = {`
  const parts = src.split(/\n {2}\["/).slice(1);
  for (const part of parts) {
    const str = (k) => part.match(new RegExp(`\\["${k}"\\]\\s*=\\s*"([^"]*)"`))?.[1] ?? null;
    const numv = (k) => {
      const m = part.match(new RegExp(`\\["${k}"\\]\\s*=\\s*(-?[\\d.]+)`));
      return m ? Number(m[1]) : null;
    };
    const list = (k) => {
      const m = part.match(new RegExp(`\\["${k}"\\]\\s*=\\s*\\{([^}]*)\\}`));
      return m ? [...m[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]) : [];
    };
    const apiname = str('apiname');
    if (!apiname) continue;
    out[apiname] = {
      key: numv('id'),
      difficulty: numv('difficulty'),
      herotype: str('herotype'),
      alttype: str('alttype'),
      resource: str('resource'),
      rangetype: str('rangetype'),
      range: numv('range'),
      ms: numv('ms'),
      released: str('date'),
      lastChanged: str('changes')?.replace(/^V/, '') || null,
      roles: list('role'),
      tags: list('client_tags'),
      positions: list('client_positions'),
      damage: numv('damage'),
      toughness: numv('toughness'),
      control: numv('control'),
      mobility: numv('mobility'),
      utility: numv('utility'),
      style: numv('style'),
      adaptive: str('adaptivetype'),
    };
  }
  return out;
}

let wikiCache = null;
export async function getWiki() {
  if (wikiCache) return wikiCache;
  const cached = await readJSON(WIKI_FILE, WIKI_MAX_AGE);
  if (cached?.fresh) return (wikiCache = cached.data);
  return once('wiki', async () => {
    try {
      const j = JSON.parse(await fetchText(WIKI_URL));
      const src = j?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content;
      const parsed = src ? parseWikiLua(src) : {};
      if (Object.keys(parsed).length < 100) throw new Error('wiki data looks incomplete');
      await writeJSON(WIKI_FILE, parsed);
      return (wikiCache = parsed);
    } catch (e) {
      if (cached) return (wikiCache = cached.data);
      throw e;
    }
  });
}
export function refreshWiki() {
  wikiCache = null;
}

// ---------- patch notes ----------
const decode = (s) =>
  s.replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const textOf = (html) => decode(html.replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim();

// Data Dragon "16.23.x" corresponds to the "26.23" patch notes.
export function notesPatchFor(ddVersion) {
  const [maj, min] = String(ddVersion).split('.').map(Number);
  return `${maj + 10}.${min}`;
}

export function parseNotes(html) {
  const champions = {};
  const items = {};
  const section = (id) => {
    const i = html.indexOf(`<h2 id="${id}"`);
    if (i < 0) return '';
    const j = html.indexOf('<h2 id="', i + 10);
    return html.slice(i, j < 0 ? undefined : j);
  };
  const parseBlocks = (sec, kind) => {
    const blocks = sec.split('patch-change-block').slice(1);
    for (const b of blocks) {
      const idMatch = kind === 'champ' ? b.match(/\/img\/champion\/([A-Za-z0-9]+)\.png/) : b.match(/\/img\/item\/(\d+)\.png/);
      const title = textOf(b.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || '');
      if (!idMatch && !title) continue;
      const context = textOf(b.match(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/)?.[1] || '');
      const groups = [];
      // the heading can have a second line ("/ Boulder Toss"), and an item with one change has no heading
      const re = /(?:<h4[^>]*>((?:(?!<\/h4>)[\s\S])*)<\/h4>\s*(?:<p>((?:(?!<\/p>)[\s\S])*)<\/p>\s*)?)?<ul>([\s\S]*?)<\/ul>/g;
      let m;
      while ((m = re.exec(b))) {
        const head = m[1] || '';
        const icon = head.match(/\/img\/(?:spell|passive)\/([^"]+\.png)/)?.[1] || null;
        const lines = [...m[3].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => {
          const t = textOf(x[1]);
          const [before, after] = t.split('⇒').map((s) => s?.trim());
          const label = t.includes(':') ? t.slice(0, t.indexOf(':')).trim() : null;
          return after ? { label, from: before.slice(label ? label.length + 1 : 0).trim(), to: after } : { text: t };
        });
        groups.push({ title: textOf(`${head} ${m[2] || ''}`), icon, lines });
      }
      const entry = { name: title, context, groups };
      entry.kind = changeKind(entry, kind === 'item');
      if (kind === 'champ' && idMatch) champions[idMatch[1]] = entry;
      else if (kind === 'item') items[idMatch ? idMatch[1] : title] = entry;
    }
  };
  parseBlocks(section('patch-champions'), 'champ');
  parseBlocks(section('patch-items'), 'item');
  return { champions, items };
}

const notesMem = new Map();
export async function getPatchNotes(patch) {
  if (notesMem.has(patch)) return notesMem.get(patch);
  const file = path.join(DATA_DIR, 'patchnotes', `${patch}.json`);
  const cached = await readJSON(file, NOTES_MAX_AGE);
  if (cached?.fresh && cached.data.format === NOTES_FORMAT) {
    notesMem.set(patch, cached.data);
    return cached.data;
  }
  return once('notes' + patch, async () => {
    const url = `https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-${patch.replace('.', '-')}-notes/`;
    try {
      const parsed = { format: NOTES_FORMAT, patch, url, fetchedAt: new Date().toISOString(), ...parseNotes(await fetchText(url)) };
      await writeJSON(file, parsed);
      notesMem.set(patch, parsed);
      return parsed;
    } catch (e) {
      if (cached) return cached.data;
      const empty = { patch, url, missing: true, champions: {}, items: {} };
      notesMem.set(patch, empty);
      setTimeout(() => notesMem.delete(patch), 30 * 60 * 1000); // retry later
      return empty;
    }
  });
}
export function clearNotesCache() {
  notesMem.clear();
}

// Everything extra about one champion for the build page.
export async function getExtras(champId) {
  const st = await loadStatic();
  const patch = notesPatchFor(st.version);
  const [wiki, notes] = await Promise.all([getWiki().catch(() => ({})), getPatchNotes(patch)]);
  return {
    profile: wiki[champId] || null,
    patchNotes: {
      patch,
      url: notes.url,
      missing: !!notes.missing,
      champion: notes.champions?.[champId] || null,
      items: notes.items || {},
    },
  };
}
