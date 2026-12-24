// The different ways to build a champion (lethality, crit, on-hit, full AP, tank...) and how well each one
// suits a game. Every build shown is one people play: the styles come from U.GG's completed three-item
// sets, sorted by what the items do. The match score is a set of rules over both teams, and every rule that
// counts says which champions or items it is about.
import { analyseTeam, threatLevels, ANSWERS } from './counter.js';
import { AUTOS, HEAL, SHIELD } from './champdb.js';
import { laneFacts } from './matchdb.js';

export const KINDS = ['lethality', 'crit', 'onhit', 'ap', 'burn', 'apbruiser', 'bruiser', 'tank', 'enchanter'];
const PHYSICAL = new Set(['lethality', 'crit', 'onhit', 'bruiser']);
const MAGIC = new Set(['ap', 'burn', 'apbruiser']);
// the same kinds in the words of counter.js (which items answer which threat)
export const KIND_ARCH = { lethality: 'lethality', crit: 'adc', onhit: 'onhit', ap: 'ap', burn: 'ap', apbruiser: 'apbruiser', bruiser: 'bruiser', tank: 'tank', enchanter: 'enchanter' };
const ARCH_KIND = { lethality: 'lethality', adc: 'crit', onhit: 'onhit', ap: 'ap', apbruiser: 'apbruiser', bruiser: 'bruiser', tank: 'tank', enchanter: 'enchanter' };

const MIN_SHARE = 0.005; // of the champion's completed sets
const MIN_GAMES = 300;
const SMALL = 500; // under this a win rate is mostly luck: the card says so
const MAX_STYLES = 4;

// ---------------------------------------------------------------- what an item is for
const BURN = new Set([2503, 6653]); // Blackfire Torch, Liandry's Torment
const AP_SUSTAIN = new Set([6657, 4633, 4629, 3116, 8010, 3146, 2510, 3119]); // health or healing on an AP item
const ENCHANT = new Set([2065, 6617, 6620]); // heal and shield items whose stats don't say so
const HALF_BRUISER = new Set([6692, 2517]); // Eclipse, Endless Hunger
const AD_DEFENCE = new Set([3026, 6333, 3156, 3139]); // Guardian Angel, Death's Dance, Maw, Mercurial

let cache = { st: null, map: null };
function profile(st, id) {
  if (cache.st !== st) cache = { st, map: new Map() };
  if (cache.map.has(id)) return cache.map.get(id);
  const it = st.items[id];
  let p = null;
  if (it && it.gold >= 2000 && !it.tags?.includes('Boots')) {
    const t = new Set(it.tags || []);
    const stats = String(it.description || '').match(/<stats>([\s\S]*?)<\/stats>/)?.[1] || '';
    const ad = t.has('Damage');
    const crit = t.has('CriticalStrike');
    const ap = t.has('SpellDamage');
    p = { lethality: 0, crit: 0, onhit: 0, ap: 0, bruiser: 0, tank: 0, enchanter: 0, isCrit: crit, isLethal: /Lethality/.test(stats) };
    if (ENCHANT.has(id) || /Heal and Shield Power/.test(stats)) p.enchanter = 1;
    else if (p.isLethal) { p.lethality = 1; if (crit) p.crit = 0.5; }
    else if (id === 6694) p.lethality = 0.5; // Serylda's Grudge
    else if (crit) {
      p.crit = t.has('ArmorPenetration') ? 0.5 : 1;
      if (t.has('AttackSpeed') && !ad) p.onhit = 0.5; // attack speed first: on-hit champions buy it too
    } else if (t.has('AttackSpeed') && t.has('OnHit') && !t.has('Health')) {
      p.onhit = ap && !ad ? 0.5 : 1; // Nashor's Tooth is half and half
      if (ap && !ad) p.ap = 0.5;
    } else if (ap) {
      p.ap = id === 2510 ? 0.5 : 1; // Dusk and Dawn
      if (id === 2510) p.onhit = 0.5;
    } else if (ad && t.has('Health')) p.bruiser = 1;
    else if (ad && (t.has('Armor') || t.has('SpellBlock') || HALF_BRUISER.has(id))) p.bruiser = 0.5;
    else if (!ad && (t.has('Health') || t.has('Armor') || t.has('SpellBlock'))) p.tank = 1;
  }
  cache.map.set(id, p);
  return p;
}

// The kind of build a set of items makes, whatever the buying order. null: no clear direction.
// sturdy: the champion is a tank by class, so Locket and Mikael's make a tank build for Leona, not for Zilean
export function kindOf(st, ids, sturdy = false) {
  const seen = ids.map((id) => [id, profile(st, id)]).filter(([, p]) => p);
  if (!seen.length) return null;
  const sum = (k) => seen.reduce((a, [, p]) => a + p[k], 0);
  const need = seen.length / 2;
  const has = (set) => seen.filter(([id]) => set.has(id)).length;
  if (sum('enchanter') >= need && !(sturdy && sum('tank') >= sum('enchanter'))) return 'enchanter';
  // two lethality items make a lethality build even when an Infinity Edge follows; one is a crit build's opener
  if (sum('lethality') >= need && (seen.length < 3 || seen.filter(([, p]) => p.isLethal).length >= 2)) return 'lethality';
  const score = {
    crit: seen.length < 3 || seen.filter(([, p]) => p.isCrit).length >= 2 ? sum('crit') : 0,
    onhit: sum('onhit'),
    ap: sum('ap'),
    // health and damage, with armor or a single lethality item beside it
    bruiser: sum('bruiser') ? sum('bruiser') + sum('tank') * 0.9 + sum('lethality') * 0.5 : 0,
    tank: sum('tank') * 1.01,
  };
  const best = Object.keys(score).reduce((a, k) => (score[k] > score[a] ? k : a));
  if (score[best] < need) return null;
  if (best !== 'ap') return best;
  if (has(AP_SUSTAIN) >= 2) return 'apbruiser';
  return has(BURN) ? 'burn' : 'ap';
}

// ---------------------------------------------------------------- the styles of one champion on one lane
const total = (sets, k) => sets.reduce((a, s) => a + s[k], 0);
const top = (list) => [...list].sort((a, b) => b.games - a.games)[0];

function shape(id, kind, list, from, extra = {}) {
  const all = total(from, 'games');
  const games = total(list, 'games');
  const rate = games ? (total(list, 'wins') / games) * 100 : null;
  return {
    id,
    kind,
    core: top(list)?.ids || [],
    games,
    share: all && games ? Math.round((games / all) * 1000) / 10 : null,
    winRate: rate == null ? null : Math.round(rate * 10) / 10,
    // shrunk toward 0 on small samples, so 300 lucky games don't outrank 30,000
    delta: rate == null ? 0 : Math.round((rate - (total(from, 'wins') / all) * 100) * (games / (games + 1500)) * 10) / 10,
    low: games > 0 && games < SMALL,
    sets: list,
    ...extra,
  };
}

// core: the main build's first items (no boots) · arch: its archetype, for when no set says more
// sets / allSets: [{ ids, wins, games }] completed three-item sets, in the selected ranks and in all ranks
// Returns the main build first, then the others by how often they are played.
export function listStyles({ st, core, arch, sets, allSets = [], sturdy = false }) {
  const legendary = (ids) => ids.filter((id) => profile(st, id));
  const own = legendary(core);
  const withCore = (s) => own.length > 0 && own.every((id) => s.ids.includes(id));
  const group = (list) => {
    const out = new Map();
    for (const s of list) {
      const kind = kindOf(st, s.ids, sturdy);
      if (!kind || s.ids.some((id) => !st.items[id])) continue;
      if (!out.has(kind)) out.set(kind, []);
      out.get(kind).push(s);
    }
    return out;
  };
  const groups = group(sets);
  // the main build is of the kind its players usually finish: the same two items can lead to crit or to bruiser
  const mainGames = [...groups].map(([kind, list]) => ({ kind, games: total(list.filter(withCore), 'games') })).filter((x) => x.games);
  let mainKind = top(mainGames)?.kind || kindOf(st, core, sturdy) || ARCH_KIND[arch] || 'bruiser';
  // a core hardly anyone finishes (Dead Man's Plate Fiddlesticks) gives way to what most players build
  const byGames = top([...groups].map(([kind, list]) => ({ kind, games: total(list, 'games') })));
  const flukeCore = !!byGames && byGames.kind !== mainKind && total(sets.filter(withCore), 'games') < total(sets, 'games') * 0.05;
  if (flukeCore) mainKind = byGames.kind;
  const mainSets = [...(groups.get(mainKind) || []), ...(flukeCore ? [] : sets.filter((s) => withCore(s) && !kindOf(st, s.ids, sturdy)))];

  const enough = (list, from) => total(list, 'games') >= Math.max(MIN_GAMES, total(from, 'games') * MIN_SHARE);
  const out = [shape(mainKind, mainKind, mainSets, sets, { main: true, ...(flukeCore ? { newCore: true } : { core }) })];
  const others = [...groups].filter(([kind, list]) => kind !== mainKind && enough(list, sets)).map(([kind, list]) => shape(kind, kind, list, sets));
  // too rare in the selected ranks, but played across all of them (full AP Ezreal)
  const had = new Set([mainKind, ...others.map((s) => s.kind)]);
  if (allSets !== sets) for (const [kind, list] of group(allSets)) if (!had.has(kind) && enough(list, allSets)) others.push(shape(kind, kind, list, allSets, { wide: true }));
  out.push(...others.sort((a, b) => (a.wide ? 1 : 0) - (b.wide ? 1 : 0) || b.games - a.games).slice(0, MAX_STYLES - 1));

  return out;
}

// One direction only (Akali, Leona, Camille): the most played path of the same kind that is really another one.
// It shares at most one item with the main build's first three, or two when nothing further away is played.
// Returns { path, rest }: the path, and the main build's numbers without it, so no game counts for both.
export function otherPath({ st, main, sets }) {
  const usual = new Set(main.core.filter((id) => profile(st, id)));
  const all = total(sets, 'games');
  const paths = new Map(); // the same three items in another order are the same path
  for (const s of main.sets) {
    const big = s.ids.filter((id) => profile(st, id));
    const shared = big.filter((id) => usual.has(id)).length;
    if (big.length < 2 || shared === big.length) continue;
    const key = [...big].sort().join();
    if (!paths.has(key)) paths.set(key, { shared, list: [], games: 0 });
    const p = paths.get(key);
    p.list.push(s);
    p.games += s.games;
  }
  const pick = (max, share) => top([...paths.values()].filter((p) => p.shared <= max && p.games >= Math.max(MIN_GAMES, all * share)));
  const p = pick(1, 0.03) || pick(2, 0.03) || pick(1, MIN_SHARE) || pick(2, MIN_SHARE);
  if (!p) return null;
  const lead = top(p.list).ids.find((id) => profile(st, id) && !usual.has(id));
  const { core, sets: _, ...rest } = shape(main.id, main.kind, main.sets.filter((s) => !p.list.includes(s)), sets);
  return { path: shape(`${main.kind}-${lead}`, main.kind, p.list, sets, { lead }), rest };
}

// ---------------------------------------------------------------- a full build page for one style
// Keystones per kind: the ones made for it, then the others that work with it.
const KEYSTONES = {
  lethality: [[8112, 8128, 9923, 8369, 8229, 8992], [8230, 8005, 8021, 8010]],
  crit: [[8005, 8008, 8021], [8010, 9923, 8128, 8369]],
  onhit: [[8008, 8005, 8010], [9923, 8021]],
  ap: [[8112, 8128, 8229, 8214, 8992, 8369], [8230, 8360, 8351, 8010]],
  burn: [[8229, 8992, 8214, 8112, 8128], [8369, 8230, 8351, 8010]],
  apbruiser: [[8010, 8437, 8230, 8992], [8112, 8214, 8005, 8021, 8229]],
  bruiser: [[8010, 8005, 8437], [8008, 9923, 8369, 8230, 8021]],
  tank: [[8437, 8439, 8465], [8351, 8010, 8230]],
  enchanter: [[8214, 8465], [8351, 8229]],
};
// builds of one family want the same runes; U.GG's most played page belongs to the main build's family
const FAMILY = { lethality: 'burst', crit: 'attacks', onhit: 'attacks', ap: 'magic', burn: 'magic', apbruiser: 'magic', bruiser: 'front', tank: 'front', enchanter: 'enchanter' };
// Only used when a style is played too little to fill six slots from its own games.
const FILLERS = {
  lethality: [6694, 3814, 6696, 3026, 6698, 3156],
  crit: [3031, 3036, 3072, 3026, 3046],
  onhit: [3153, 3302, 3091, 3124, 3026],
  ap: [3089, 3157, 3135, 4645, 3102],
  burn: [6653, 3116, 3157, 3135, 3089],
  apbruiser: [4633, 3157, 3116, 4629, 3102],
  bruiser: [6333, 3053, 3071, 6610, 3026],
  tank: [3143, 4401, 6665, 3075, 3065],
  enchanter: [3107, 3504, 6617, 3222, 3190],
};

// The main build keeps every item of its own kind and every defensive one. Another kind's damage item goes when
// nearly nobody buys it together with this core, or when it deals the wrong damage and no set says otherwise.
function belongs(st, kind, id, core, everyone) {
  const p = profile(st, id);
  if (!p) return true;
  if (MAGIC.has(kind) ? p.ap : kind === 'tank' || kind === 'enchanter' ? p.tank || p.enchanter : p[kind]) return true;
  const t = st.items[id].tags || [];
  const ap = t.includes('SpellDamage');
  const ad = t.includes('Damage') || t.includes('CriticalStrike');
  if (!ap && !ad) return true;
  const big = core.filter((x) => profile(st, x));
  const having = everyone.filter((s) => s.ids.includes(id));
  const all = total(having, 'games');
  if (all >= 100) return total(having.filter((s) => s.ids.some((x) => big.includes(x))), 'games') >= all * 0.2;
  if (MAGIC.has(kind)) return ap;
  if (PHYSICAL.has(kind)) return ad;
  return true;
}

function fits(st, kind, id, bought, critCore) {
  if (bought.has(id)) return true;
  const p = profile(st, id);
  if (!p) return false;
  if (MAGIC.has(kind)) return p.ap > 0;
  if (kind === 'tank' || kind === 'enchanter') return p[kind] > 0;
  if (kind === 'bruiser') return p.bruiser > 0 || p.tank > 0;
  const t = st.items[id].tags;
  if (AD_DEFENCE.has(id) || (t.includes('Damage') && t.includes('LifeSteal') && !t.includes('SpellDamage') && !p.onhit)) return true;
  if (kind === 'lethality') return p.lethality > 0 || (critCore && p.crit > 0 && !p.onhit);
  return p[kind] > 0;
}

// b / alt: the champion's merged statistics (meta.js) · cores: every first-items set, boots included ·
// sets: every completed three-item set · mainKind: what the main build is
// Returns the same shapes with this style's items, boots, runes and starting items in front. The main build goes
// through here too: U.GG's item lists mix every way to build a champion (Infinity Edge as AP Shaco's fifth item).
export function styleBuild({ st, style, b, alt, cores, sets, mainKind, isBoots }) {
  const { kind } = style;
  const bought = new Set(style.sets.filter((s) => s.games >= style.games * 0.02).flatMap((s) => s.ids));
  const critCore = style.core.some((id) => profile(st, id)?.isCrit);
  const ok = (id) => !style.core.includes(id) && (style.main ? belongs(st, kind, id, style.core, sets) : fits(st, kind, id, bought, critCore));

  // items this style buys around its core, counted from its own sets
  const seen = new Map();
  for (const s of style.sets) for (const id of s.ids) {
    if (style.core.includes(id) || !profile(st, id)) continue;
    const x = seen.get(id) || { id, games: 0, wins: 0 };
    x.games += s.games;
    x.wins += s.wins;
    seen.set(id, x);
  }
  const own = [...seen.values()].sort((x, y) => y.games - x.games);
  const options = b.options.map((slot) => {
    const list = slot.filter((x) => ok(x.id));
    return list.length >= (style.main ? 1 : 2) ? list : [...list, ...own.filter((x) => !list.some((y) => y.id === x.id))];
  });

  // boots bought with this kind of core, then the champion's usual ones
  const mine = cores.filter((s) => kindOf(st, s.ids.filter((id) => !isBoots(id))) === kind);
  const boots = new Map();
  for (const s of mine) for (const id of s.ids.filter(isBoots)) {
    const x = boots.get(id) || { id, games: 0, wins: 0 };
    x.games += s.games;
    x.wins += s.wins;
    boots.set(id, x);
  }
  const usual = alt?.boots || [];
  let bootsList = [...boots.values()].sort((x, y) => y.games - x.games);
  // no attack speed boots on a mage, no magic penetration on an AD build
  const wrong = MAGIC.has(kind) ? 3006 : PHYSICAL.has(kind) ? 3020 : null;
  if (style.main && usual[0]?.id !== wrong) bootsList = usual; // the main build keeps the champion's usual boots
  if (!bootsList.length) bootsList = usual.filter((x) => x.id !== wrong);

  const pages = (alt?.keystones || []).filter((k) => k.page);
  const [made, works] = KEYSTONES[kind];
  const keep = style.main || (FAMILY[mainKind] === FAMILY[kind] && [...made, ...works].includes(b.runes.perks[0]));
  const played = [...pages].sort((x, y) => y.games - x.games);
  const page = keep ? null : played.find((k) => made.includes(k.keystone)) || played.find((k) => works.includes(k.keystone));
  const runes = page ? { key: page.page.perks, primary: page.page.primary, sub: page.page.sub, perks: page.page.perks, games: page.games, wins: page.wins, winRate: page.winRate } : b.runes;

  // an AP build on a champion that usually starts Doran's Blade starts the ring, when people do
  const wantsRing = MAGIC.has(kind);
  const starts = alt?.starting || [];
  const badStart = (ids) => (wantsRing ? ids.some((id) => [1055, 1083, 1086].includes(id)) : PHYSICAL.has(kind) && ids.some((id) => [1056, 1082].includes(id)));
  const goodStarts = starts.filter((s) => !badStart(s.ids));
  const starting = badStart(b.starting.ids) && goodStarts[0] ? { ...goodStarts[0], key: goodStarts[0].ids } : b.starting;

  const first = style.sets.find((s) => s.ids.join() === style.core.join()) || style.sets[0];
  const fillers = FILLERS[kind].filter((id) => st.items[id] && !style.core.includes(id)).map((id) => ({ ids: [id], games: 0, wins: 0 }));
  return {
    b: { ...b, core: style.main && !style.newCore ? b.core : { key: style.core, ids: style.core, games: first?.games || 0, wins: first?.wins || 0 }, options, runes, starting },
    alt: {
      ...alt,
      boots: bootsList.length ? bootsList : usual,
      starting: goodStarts.length ? goodStarts : starts,
      core: (mine.length ? mine : [...style.sets].sort((x, y) => y.games - x.games)).slice(0, 6),
      late: [...(style.main ? (alt?.late || []).map((x) => ({ ...x, ids: x.ids.filter(ok) })).filter((x) => x.ids.length) : []), ...own.map((x) => (style.main ? { ids: [x.id], games: 0, wins: 0 } : { ids: [x.id], games: x.games, wins: x.wins })), ...fillers],
    },
  };
}

// ---------------------------------------------------------------- how a style does in this game
const TXT = {
  en: {
    and: ' and ',
    kinds: { lethality: 'Lethality', crit: 'Crit', onhit: 'On-hit', ap: 'Full AP', burn: 'AP burn', apbruiser: 'AP bruiser', bruiser: 'Bruiser', tank: 'Tank', enchanter: 'Enchanter' },
    mage: 'Battle mage', caster: 'AD caster', lead: (k, item) => `${k}, ${item}`,
    up: (c, d, n) => `Its win rate is ${d} ${d === 1 ? 'point' : 'points'} above the average ${c} build, over ${n} games.`,
    down: (c, d, n) => `Its win rate is ${d} ${d === 1 ? 'point' : 'points'} below the average ${c} build, over ${n} games.`,
    onlyMagic: (l) => `${l} deal physical damage. With magic damage from you, armor alone no longer works against your team.`,
    onlyPhysical: (l) => `${l} deal magic damage. With physical damage from you, magic resist alone no longer works against your team.`,
    sameAD: {
      lethality: (l) => `${l} are physical too. The enemy will buy armor early, and lethality suffers from that first.`,
      crit: (l) => `${l} are physical too, so expect armor. You will need armor penetration by the fourth item.`,
      onhit: (l) => `${l} are physical too, so expect early armor against your attacks.`,
      bruiser: (l) => `${l} are physical too: every armor item they buy also works against you.`,
    },
    sameAP: (l) => `${l} deal magic damage too, so every magic resist item works against your whole team.`,
    lethTanks: (l) => `${l} stack armor, and flat lethality does little against it.`,
    lethSoft: (n, l) => `${n} soft targets and no tank: lethality keeps its full value on ${l}.`,
    apTanks: (l) => `${l} survive a full combo, so your burst has fewer targets.`,
    apSoft: (l) => `No tank on their side: a full combo can kill ${l}.`,
    burnTanks: (l) => `${l} live long enough for the burn to do its full damage.`,
    onhitTanks: (l) => `${l} take a long time to kill, and on-hit damage keeps going for the whole fight.`,
    rare: (c, p) => `Only ${p}% of ${c} builds go this way.`,
    noFrontTank: (l) => `Your team has no tank, so nobody stands in front of ${l}.`,
    noFrontBruiser: 'Your team has no tank, and this build can take the front.',
    noFrontCarry: (l) => `Your team has no tank, so ${l} can walk straight at you.`,
    front: (l) => `${l} can hold the front while you deal damage from behind.`,
    twoTanks: (l) => `${l} already cover the front. Another tank leaves your team short of damage.`,
    fewDamage: (l) => `${l} would be your team's only real damage.`,
    noDamage: 'Nobody else on your team deals real damage, and a tank build adds little.',
    sturdy: (l) => `${l} rely on a quick kill, and this build survives the first combo.`,
    fragile: (l) => `${l} can kill you before your damage adds up.`,
    race: (l) => `${l} can kill you first if they get in range.`,
    serpent: (item, l) => `${item} fits this build and cuts the shields of ${l}.`,
    absorbed: (l) => `Shields from ${l} absorb a good part of the burst.`,
    peel: (l) => `${l} can protect you while you attack.`,
    setup: (l) => `${l} can hold a target in place for your burst.`,
    locked: (l) => `${l} can lock you down, and this build has to stand still to attack.`,
    oneSideAD: (p, l) => `${p}% of their damage is physical, so armor counts against ${l}.`,
    oneSideAP: (p, l) => `${p}% of their damage is magic, so magic resist counts against ${l}.`,
    tempo: (l) => `${l} get stronger later. Lethality peaks at two items, so you can finish earlier.`,
    carries: (l) => `Your shields and healing have a good target in ${l}.`,
    noCarry: 'Your team has no auto-attack carry to protect.',
    answers: {
      heal: (i, l) => `${i} is in the core and cuts the healing of ${l}.`,
      tanks: (i, l) => `${i} is in the core and works against ${l}.`,
      shield: (i, l) => `${i} is in the core and cuts the shields of ${l}.`,
      ap: (i, l) => `${i} is in the core and gives magic resist against ${l}.`,
      ad: (i, l) => `${i} is in the core and gives armor against ${l}.`,
      autos: (i, l) => `${i} is in the core and weakens the attacks of ${l}.`,
      burst: (i, l) => `${i} is in the core and helps you survive ${l}.`,
      cc: (i, l) => `${i} is in the core and shortens the crowd control of ${l}.`,
    },
  },
  ro: {
    and: ' si ',
    kinds: { lethality: 'Lethality', crit: 'Crit', onhit: 'On-hit', ap: 'Full AP', burn: 'AP burn', apbruiser: 'AP bruiser', bruiser: 'Bruiser', tank: 'Tank', enchanter: 'Enchanter' },
    mage: 'Battle mage', caster: 'AD caster', lead: (k, item) => `${k}, ${item}`,
    up: (c, d, n) => `Win rate-ul e cu ${d} ${d === 1 ? 'punct' : 'puncte'} peste build-ul mediu de ${c}, din ${n} meciuri.`,
    down: (c, d, n) => `Win rate-ul e cu ${d} ${d === 1 ? 'punct' : 'puncte'} sub build-ul mediu de ${c}, din ${n} meciuri.`,
    onlyMagic: (l) => `${l} dau damage fizic. Cu damage magic de la tine, armura singura nu mai ajunge contra echipei tale.`,
    onlyPhysical: (l) => `${l} dau damage magic. Cu damage fizic de la tine, magic resist singur nu mai ajunge contra echipei tale.`,
    sameAD: {
      lethality: (l) => `Si ${l} dau damage fizic. Inamicii vor lua armura devreme, iar lethality pierde primul din asta.`,
      crit: (l) => `Si ${l} dau damage fizic, deci vine armura. Iti trebuie penetrare de armura pana la al patrulea item.`,
      onhit: (l) => `Si ${l} dau damage fizic, deci vine armura devreme contra atacurilor tale.`,
      bruiser: (l) => `Si ${l} dau damage fizic: fiecare item de armura al lor merge si contra ta.`,
    },
    sameAP: (l) => `Si ${l} dau damage magic, deci fiecare item cu magic resist merge contra intregii tale echipe.`,
    lethTanks: (l) => `${l} aduna armura, iar lethality face putin contra ei.`,
    lethSoft: (n, l) => `${n} tinte fragile si niciun tank: lethality isi pastreaza valoarea pe ${l}.`,
    apTanks: (l) => `${l} supravietuiesc unui combo complet, deci burst-ul tau are mai putine tinte.`,
    apSoft: (l) => `Niciun tank la ei: un combo complet poate omori ${l}.`,
    burnTanks: (l) => `${l} rezista destul cat burn-ul sa-si faca tot damage-ul.`,
    onhitTanks: (l) => `${l} mor greu, iar damage-ul on-hit continua toata lupta.`,
    rare: (c, p) => `Doar ${p}% din build-urile de ${c} merg asa.`,
    noFrontTank: (l) => `Echipa ta nu are tank, deci nimeni nu sta in fata pentru ${l}.`,
    noFrontBruiser: 'Echipa ta nu are tank, iar build-ul acesta poate sta in fata.',
    noFrontCarry: (l) => `Echipa ta nu are tank, deci drumul spre tine e liber pentru ${l}.`,
    front: (l) => `Cu ${l} in fata, ai timp sa dai damage din spate.`,
    twoTanks: (l) => `${l} acopera deja frontul. Cu inca un tank, echipa ta ramane fara damage.`,
    fewDamage: (l) => `${l} ar fi singurul damage serios al echipei tale.`,
    noDamage: 'Nimeni altcineva din echipa ta nu da damage serios, iar un build de tank adauga putin.',
    sturdy: (l) => `${l} se bazeaza pe un kill rapid, iar build-ul acesta rezista primului combo.`,
    fragile: (l) => `${l} te pot omori inainte sa se adune damage-ul tau.`,
    race: (l) => `${l} te pot omori primii daca ajung la tine.`,
    serpent: (item, l) => `${item} se potriveste in acest build si reduce scuturile de la ${l}.`,
    absorbed: (l) => `Scuturile de la ${l} absorb o buna parte din burst.`,
    peel: (l) => `Ai protectie de la ${l} cat timp ataci.`,
    setup: (l) => `${l} pot tine o tinta pe loc pentru burst-ul tau.`,
    locked: (l) => `${l} te pot bloca, iar build-ul acesta trebuie sa stea pe loc ca sa atace.`,
    oneSideAD: (p, l) => `${p}% din damage-ul lor e fizic, deci armura conteaza contra ${l}.`,
    oneSideAP: (p, l) => `${p}% din damage-ul lor e magic, deci magic resist conteaza contra ${l}.`,
    tempo: (l) => `${l} devin mai puternici tarziu. Lethality are varful la doua iteme, deci poti termina mai devreme.`,
    carries: (l) => `Scuturile si heal-ul tau au o tinta buna: ${l}.`,
    noCarry: 'Echipa ta nu are un carry pe auto-atac de protejat.',
    answers: {
      heal: (i, l) => `${i} e in core si reduce heal-ul de la ${l}.`,
      tanks: (i, l) => `${i} e in core si merge contra ${l}.`,
      shield: (i, l) => `${i} e in core si reduce scuturile de la ${l}.`,
      ap: (i, l) => `${i} e in core si da magic resist contra ${l}.`,
      ad: (i, l) => `${i} e in core si da armura contra ${l}.`,
      autos: (i, l) => `${i} e in core si slabeste atacurile lui ${l}.`,
      burst: (i, l) => `${i} e in core si te ajuta sa supravietuiesti la ${l}.`,
      cc: (i, l) => `${i} e in core si scurteaza crowd control-ul de la ${l}.`,
    },
  },
};

// AP "bruiser" items on a mage, and AD ability items on a marksman, go by the names players use
export function kindName(kind, champ, lang = 'en') {
  const L = TXT[lang] || TXT.en;
  const main = champ?.tags?.[0];
  if (kind === 'apbruiser' && ['Mage', 'Support', 'Marksman'].includes(main)) return L.mage;
  if (kind === 'bruiser' && main === 'Marksman') return L.caster;
  return L.kinds[kind] || kind;
}

const SERPENT = 6695;
const LEAD = 0.5; // ahead by less than this is a tie
const clamp = (x, lo, hi) => Math.max(lo, Math.min(hi, x));

/**
 * Scores every style for this game and orders them best first (by popularity while no team is known).
 * allies / enemies: champion ids, allies without you. Adds name, verdict and reasons to each style.
 */
export function scoreStyles({ st, champ, styles, allies = [], enemies = [], wiki = {}, forms = {}, lang = 'en' }) {
  const L = TXT[lang] || TXT.en;
  const by = (id) => st.champions.find((c) => c.id === id);
  const me = by(champ);
  const fmt = (n) => Number(n).toLocaleString(lang === 'ro' ? 'ro-RO' : 'en-US');
  const item = (id) => st.items[id]?.name || String(id);
  // "Zed, Talon and Lux"
  const names = (ids) => {
    const n = ids.map((id) => by(id)?.name || id);
    return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + L.and + n.at(-1);
  };

  const foe = analyseTeam(st, enemies, wiki, forms);
  const own = analyseTeam(st, allies, wiki);
  const threats = threatLevels(foe);
  const main = (id) => by(id)?.tags?.[0];
  const soft = enemies.filter((id) => !foe.tank.includes(id) && ['Marksman', 'Mage', 'Assassin', 'Support'].includes(main(id)));
  // who really deals your team's damage: an enchanter or a tank hardly counts
  const dealers = own.traits.filter((t) => !t.tank && main(t.id) !== 'Support');
  const adDealers = dealers.filter((t) => t.ap === 0).map((t) => t.id);
  const apDealers = dealers.filter((t) => t.ap === 1).map((t) => t.id);
  const fighters = allies.filter((id) => !own.tank.includes(id) && main(id) === 'Fighter');
  const carries = allies.filter((id) => AUTOS.has(id) && main(id) === 'Marksman');
  const peel = allies.filter((id) => main(id) === 'Support' && !own.tank.includes(id) && (SHIELD.has(id) || HEAL.has(id)));
  const late = enemies.filter((id) => laneFacts(id)?.late >= 5);
  const divers = enemies.filter((id) => ['Fighter', 'Assassin'].includes(main(id)));
  const apFoes = foe.traits.filter((t) => t.ap >= 0.5).map((t) => t.id);
  const adFoes = foe.traits.filter((t) => t.ad >= 0.5).map((t) => t.id);
  const known = enemies.length + allies.length;

  const score = (s) => {
    const k = s.kind;
    const reasons = [];
    const add = (w, key, text) => { if (w) reasons.push({ w, key, text }); };
    const caster = k === 'bruiser' && main(champ) === 'Marksman'; // Ezreal with Trinity Force still fights from range
    const sturdy = k === 'tank' || k === 'apbruiser' || (k === 'bruiser' && !caster);
    const squishyDps = k === 'crit' || k === 'onhit';
    const burst = k === 'lethality' || k === 'ap';

    if (Math.abs(s.delta) >= 0.7) add(clamp(s.delta * 0.6, -2.2, 1.8), 'stats', (s.delta > 0 ? L.up : L.down)(me?.name || champ, Math.abs(s.delta), fmt(s.games)));

    if (!s.main && s.share != null && s.share < 5) add(s.share < 2 ? -0.9 : -0.4, 'rare', L.rare(me?.name || champ, s.share));

    // your team: is your damage type missing, or one more of the same?
    if (dealers.length >= 2 && adDealers.length === dealers.length) {
      const w = dealers.length >= 3 ? 1 : 0.6;
      if (MAGIC.has(k)) add(2.2 * w, 'mix', L.onlyMagic(names(adDealers)));
      else if (PHYSICAL.has(k)) add((k === 'lethality' ? -1.3 : -0.8) * w, 'mix', L.sameAD[k](names(adDealers)));
    } else if (dealers.length >= 2 && apDealers.length === dealers.length) {
      const w = dealers.length >= 3 ? 1 : 0.6;
      if (PHYSICAL.has(k)) add(2.2 * w, 'mix', L.onlyPhysical(names(apDealers)));
      else if (MAGIC.has(k)) add(-1.1 * w, 'mix', L.sameAP(names(apDealers)));
    }

    // your team: who stands in front, who protects you, who sets up kills
    if (allies.length >= 3) {
      if (!own.tank.length && fighters.length < 2) {
        const need = allies.filter((id) => ['Marksman', 'Mage', 'Support'].includes(main(id)));
        if (k === 'tank') add(1.8, 'front', L.noFrontTank(names(need.length ? need : allies)));
        if (sturdy && k !== 'tank') add(1, 'front', L.noFrontBruiser);
        if (squishyDps && divers.length) add(-0.8, 'front', L.noFrontCarry(names(divers)));
      } else if (own.tank.length && (squishyDps || k === 'burn')) add(0.7, 'front', L.front(names(own.tank)));
      if (k === 'tank') {
        // two separate problems: the front is already covered, and too little damage is left
        if (own.tank.length >= 2) add(-1.5, 'spare', L.twoTanks(names(own.tank)));
        if (dealers.length === 1) add(-1.2, 'damage', L.fewDamage(names(dealers.map((t) => t.id))));
        else if (!dealers.length) add(-1.6, 'damage', L.noDamage);
      }
    }
    if (squishyDps && peel.length) add(0.8, 'peel', L.peel(names(peel)));
    if (burst && own.cc.length >= 2) add(0.6, 'setup', L.setup(names(own.cc)));
    if (k === 'enchanter' && allies.length >= 3) add(carries.length ? 1 : -1, 'carry', carries.length ? L.carries(names(carries)) : L.noCarry);

    // their team: how much there is to get through
    const tanks = foe.tank;
    if (tanks.length >= 2) {
      const n = tanks.length - 1;
      if (k === 'lethality') add(-1.2 * n, 'tanks', L.lethTanks(names(tanks)));
      if (k === 'ap') add(-0.8 * n, 'tanks', L.apTanks(names(tanks)));
      if (k === 'burn') add(0.9 * n, 'tanks', L.burnTanks(names(tanks)));
      if (k === 'onhit') add(0.9 * n, 'tanks', L.onhitTanks(names(tanks)));
    } else if (!tanks.length && enemies.length >= 4 && soft.length >= 3) {
      if (k === 'lethality') add(1.5, 'tanks', L.lethSoft(soft.length, names(soft)));
      if (k === 'ap') add(1, 'tanks', L.apSoft(names(soft)));
    }

    // their team: what it does to you
    if (foe.burst.length >= 2) {
      if (sturdy) add((k === 'tank' ? 0.5 : 0.35) * foe.burst.length, 'burst', L.sturdy(names(foe.burst)));
      else if (squishyDps) add(-0.4 * foe.burst.length, 'burst', L.fragile(names(foe.burst)));
      else if (k !== 'enchanter') add(-0.2 * foe.burst.length, 'burst', L.race(names(foe.burst)));
    }
    if (foe.shield.length >= 2) {
      if (k === 'lethality' && st.items[SERPENT] && !s.core.includes(SERPENT)) add(0.25 * foe.shield.length, 'shield', L.serpent(item(SERPENT), names(foe.shield)));
      if (k === 'ap' && foe.shield.length >= 3) add(-0.5, 'shield', L.absorbed(names(foe.shield)));
    }
    if (squishyDps && foe.cc.length >= 3) add(-0.2 * foe.cc.length, 'cc', L.locked(names(foe.cc)));
    if (k === 'tank' && enemies.length >= 4) {
      if (foe.apShare >= 70) add(1, 'side', L.oneSideAP(foe.apShare, names(apFoes)));
      if (foe.apShare <= 30) add(1, 'side', L.oneSideAD(100 - foe.apShare, names(adFoes)));
    }
    if (k === 'lethality' && late.length >= 2) add(0.6, 'tempo', L.tempo(names(late)));

    // answers this core already holds
    for (const t of threats) {
      const id = s.core.find((x) => ANSWERS[t.key].includes(x));
      const who = t.key === 'ap' ? apFoes : t.key === 'ad' ? adFoes : t.champs;
      if (!id || !who.length || reasons.some((r) => r.item === id)) continue;
      if (t.key === 'ad' && k === 'tank') continue; // every tank core has armor
      reasons.push({ w: 0.7, key: `answer-${t.key}`, item: id, text: L.answers[t.key](item(id), names(who)) });
    }
    return { total: reasons.reduce((a, r) => a + r.w, 0), reasons };
  };

  const rated = styles.map((s) => ({ s, ...score(s) }));
  const ranked = known > 0 && styles.length > 1;
  rated.sort((a, b) => (ranked ? b.total - a.total : 0) || (b.s.main ? 1 : 0) - (a.s.main ? 1 : 0) || b.s.games - a.s.games);
  const best = rated[0]?.total ?? 0;
  const clear = best - (rated[1]?.total ?? 0) >= LEAD; // otherwise the first few are equally good
  const verdict = (x, i) => {
    if (!ranked) return null;
    if (i === 0) return clear ? 'best' : 'good';
    const gap = best - x.total;
    return gap <= 1 ? 'good' : gap <= 3 ? 'ok' : 'weak';
  };
  const mainCard = rated.find((x) => x.s.main);
  return rated.map((x, i) => {
    const { sets, newCore, ...s } = x.s;
    const twin = s.lead && mainCard; // the same kind of build as the main one: only what differs is worth saying
    const said = new Set(twin ? mainCard.reasons.map((r) => r.text) : []);
    const mine = x.reasons.filter((r) => !said.has(r.text));
    const name = kindName(s.kind, me, lang);
    // the heaviest reasons, but always one for and one against when both exist
    const sorted = [...mine].sort((a, b) => Math.abs(b.w) - Math.abs(a.w));
    const shown = sorted.slice(0, 3);
    const missing = sorted.find((r) => shown.length === 3 && shown.every((y) => (y.w > 0) !== (r.w > 0)));
    if (missing) shown[2] = missing;
    return {
      ...s,
      name: s.lead ? L.lead(name, item(s.lead)) : name,
      verdict: verdict(x, i),
      score: Math.round(x.total * 10) / 10,
      like: twin && mine.length < x.reasons.length ? kindName(s.kind, me, lang) : null,
      reasons: shown.sort((a, b) => b.w - a.w).map((r) => ({ good: r.w > 0, key: r.key, text: r.text })),
    };
  });
}
