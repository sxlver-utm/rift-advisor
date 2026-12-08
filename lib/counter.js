// Adapts a meta build to the enemy team composition and produces tips (English / Romanian).
import { traits } from './champdb.js';

// Item ids (verified in Data Dragon 16.23). Names come from Data Dragon at runtime.
const I = {
  morello: 3165, mortal: 3033, chempunk: 6609, thornmail: 3075,
  ldr: 3036, cleaver: 3071, serylda: 6694, voidStaff: 3135, liandry: 6653, cryptbloom: 3137, botrk: 3153,
  serpent: 6695, banshee: 3102, maw: 3156, mercurial: 3139, wits: 3091, steraks: 3053, fon: 4401, kaenic: 2504,
  spirit: 3065, zhonya: 3157, ga: 3026, dd: 6333, randuin: 3143, frozen: 3110, edge: 3814, shieldbow: 6673,
  locket: 3190, mikael: 3222, redemption: 3107, knightsVow: 3109, zeke: 3050, jaksho: 6665,
  steelcaps: 3047, mercury: 3111, qss: 3140,
};

// Items sharing a unique passive cannot be combined.
const GROUPS = [
  [I.ldr, I.mortal, I.serylda], // Last Whisper
  [I.voidStaff, I.cryptbloom], // Blight
  [I.maw, I.steraks, I.shieldbow], // Lifeline
  [I.banshee, I.edge], // Annul
  [I.mercurial, I.qss], // Quicksilver
  [3074, 3748, 6698], // Hydra
  [3078, 3100, 6662, 3508], // Spellblade
];

const TXT = {
  en: {
    arch: { ap: 'Mage (AP)', apbruiser: 'AP bruiser', adc: 'Marksman (crit)', onhit: 'On-hit', lethality: 'Lethality / AD assassin', bruiser: 'Bruiser / fighter', tank: 'Tank', enchanter: 'Enchanter support' },
    why: {
      heal: 'heavy enemy healing - get Grievous Wounds early',
      tanks: 'several tanks - armor / magic penetration',
      shield: "lots of shields - Serpent's Fang cuts them",
      ap: 'enemy deals a lot of magic damage - magic resist',
      ad: 'enemy deals a lot of physical damage - armor',
      autos: 'several auto-attack / crit carries',
      burst: 'burst / assassins - defensive item with an active',
      cc: 'lots of crowd control - tenacity / cleanse',
    },
    bootsAP: (p, cc) => `${p}% of enemy damage is magic${cc ? ' and they have a lot of CC' : ''} - Mercury's Treads (MR + tenacity)`,
    bootsAD: (n) => `enemy is almost full AD with ${n} auto-attack carries - Plated Steelcaps`,
    bootsCC: (b) => `very heavy CC: consider Mercury's Treads instead of ${b}`,
    rNull: 'With Sorcery secondary, Nullifying Orb protects you from magic burst.',
    rBone: 'Against AD: Bone Plating / Second Wind from Resolve.',
    rUnfl: 'Heavy enemy CC: Unflinching (Resolve) is a good pick.',
    rCut: 'Against healing: Cut Down / Coup de Grace help finish sustain targets.',
    sAP: '3rd shard: Health (+65) - you face many mages; Tenacity if they have lots of CC.',
    sAD: '3rd shard: Health / Armor against an almost full AD team.',
    tBurst: (n, l) => `${n} burst threats (${l}). Don't face-check bushes and save Flash for them.`,
    tCC: (l) => `Lots of CC (${l}). Stand behind minions against skillshots and don't engage first unless you're the tank.`,
    tHeal: (l) => `Heavy healing on ${l} - buy the anti-heal component (~800g) early and focus them in fights.`,
    tTank: (n, l) => `They have ${n} tanks (${l}). Hit what's safely in range, but look for angles on their carries.`,
    tAutos: (l) => `Many auto-attack carries (${l}): armor, Randuin's and Frozen Heart on your tank are very efficient.`,
    tFullAP: 'Their team is almost full AP - a single magic resist item will nearly double your survivability.',
    tFullAD: 'Their team is almost full AD - armor is extremely efficient; your tank can go full armor.',
    tScale: (l) => `${l} scale very well - play aggressive early and close the game before 30-35 minutes.`,
    archTip: {
      ap: 'As a mage: farm safely, poke before objectives and stay behind your frontline.',
      apbruiser: "As an AP bruiser: go in after the enemy tank has used its CC and win the long fights with sustain.",
      adc: "As an ADC: positioning is everything - hit the closest safe target, don't chase their carry.",
      onhit: 'As an on-hit champion: you win extended fights; avoid short burst trades.',
      lethality: 'As a lethality champion: look for picks on isolated targets, avoid open 5v5 front-to-back fights.',
      bruiser: 'As a bruiser: split push with TP and join fights from the flank after enemies use their abilities.',
      tank: "As a tank: engage on their carries, and when you can't, peel for your ADC.",
      enchanter: 'As an enchanter: stay next to your carry, save shields/heals for enemy burst and keep vision up.',
    },
  },
  ro: {
    arch: { ap: 'Mage (AP)', apbruiser: 'AP bruiser', adc: 'Marksman (crit)', onhit: 'On-hit', lethality: 'Lethality / asasin AD', bruiser: 'Bruiser / fighter', tank: 'Tank', enchanter: 'Support enchanter' },
    why: {
      heal: 'inamicii au mult heal - Grievous Wounds devreme',
      tanks: 'multe tancuri - penetrare de armura / magie',
      shield: "scuturi multe - Serpent's Fang le reduce",
      ap: 'echipa adversa face mult damage magic - magic resist',
      ad: 'echipa adversa face mult damage fizic - armura',
      autos: 'multi carry pe auto-atac / crit',
      burst: 'asasini / burst - item defensiv cu activ',
      cc: 'mult crowd control - tenacitate / cleanse',
    },
    bootsAP: (p, cc) => `${p}% din damage-ul inamic e magic${cc ? ' si au mult CC' : ''} - Mercury's Treads (MR + tenacitate)`,
    bootsAD: (n) => `echipa e aproape doar AD, cu ${n} carry pe auto-atac - Plated Steelcaps`,
    bootsCC: (b) => `foarte mult CC: ia in calcul Mercury's Treads in loc de ${b}`,
    rNull: 'Cu Sorcery secundar, Nullifying Orb te protejeaza de burst-ul magic.',
    rBone: 'Contra AD: Bone Plating / Second Wind din Resolve.',
    rUnfl: 'Mult CC inamic: Unflinching (Resolve) e o alegere buna.',
    rCut: 'Contra heal: Cut Down / Coup de Grace te ajuta sa termini tintele cu sustain.',
    sAP: 'Al 3-lea shard: Health (+65) - joci contra multor magi; Tenacity daca au mult CC.',
    sAD: 'Al 3-lea shard: Health / Armor contra unei echipe aproape doar AD.',
    tBurst: (n, l) => `${n} amenintari de burst (${l}). Nu intra in tufisuri fara vizibilitate si pastreaza Flash-ul pentru ei.`,
    tCC: (l) => `Mult CC (${l}). Stai in spatele minionilor contra skillshot-urilor si nu intra primul in lupta daca nu esti tank.`,
    tHeal: (l) => `Heal mare la ${l} - cumpara devreme componenta anti-heal (~800g) si focuseaza-i in lupte.`,
    tTank: (n, l) => `Au ${n} tancuri (${l}). Loveste ce e in siguranta, dar cauta unghiuri spre carry-ii lor.`,
    tAutos: (l) => `Multi carry pe auto-atac (${l}): armura, Randuin's si Frozen Heart pe tank-ul vostru sunt foarte eficiente.`,
    tFullAP: 'Echipa lor e aproape full AP - un singur item cu magic resist iti dubleaza aproape supravietuirea.',
    tFullAD: 'Echipa lor e aproape full AD - armura e extrem de eficienta; tank-ul vostru poate face full armor.',
    tScale: (l) => `${l} scaleaza foarte bine - jucati agresiv devreme si terminati jocul inainte de minutul 30-35.`,
    archTip: {
      ap: 'Ca mage: farmeaza in siguranta, fa poke inainte de obiective si stai in spatele frontline-ului.',
      apbruiser: 'Ca AP bruiser: intra dupa ce tank-ul inamic si-a folosit CC-ul si castiga luptele lungi cu sustain.',
      adc: 'Ca ADC: pozitionarea e totul - loveste tinta cea mai apropiata in siguranta, nu alerga dupa carry-ul lor.',
      onhit: 'Ca on-hit: castigi luptele lungi; evita trade-urile scurte de burst.',
      lethality: 'Ca lethality: cauta pick-uri pe tinte izolate, evita luptele 5v5 frontale.',
      bruiser: 'Ca bruiser: split push cu TP si intra in lupte din flanc dupa ce inamicii isi folosesc abilitatile.',
      tank: 'Ca tank: initiaza pe carry-ii lor, iar cand nu poti, protejeaza-ti ADC-ul (peel).',
      enchanter: 'Ca enchanter: stai langa carry, pastreaza scuturile/heal-urile pentru burst-ul inamic si pune vision.',
    },
  },
};

// Work out the kind of build the champion uses from its meta items and class.
export function archetype(st, build, champ) {
  const ids = [...new Set([...(build.core?.ids || []), ...(build.items || [])])];
  const tags = ids.flatMap((id) => st.items[id]?.tags || []);
  const n = (t) => tags.filter((x) => x === t).length;
  const main = champ?.tags?.[0];
  const supportItems = [3504, 6616, 6617, 6620, 6621, 3107, 3222, 4005, 2065, 3190, 3050, 3109];
  const sup = ids.filter((id) => supportItems.includes(id)).length;
  if (sup >= 2) return n('Health') >= 3 && n('Armor') + n('SpellBlock') >= 2 ? 'tank' : 'enchanter';
  const dmg = n('Damage') + n('CriticalStrike') + n('SpellDamage') + n('AttackSpeed');
  if (n('Armor') + n('SpellBlock') >= 3 && dmg <= 2) return 'tank';
  if (main === 'Marksman' && n('SpellDamage') < 4) return n('CriticalStrike') >= 2 ? 'adc' : 'onhit';
  if (n('SpellDamage') >= 2 && n('SpellDamage') >= n('Damage')) {
    const fighter = ['Fighter', 'Tank'].includes(main) || (main === 'Assassin' && n('Health') >= 2);
    return fighter && n('Health') >= 2 ? 'apbruiser' : 'ap';
  }
  if (n('CriticalStrike') >= 3) return 'adc';
  if (n('ArmorPenetration') >= 2 && n('Health') <= 1) return 'lethality';
  if (n('AttackSpeed') >= 2 && n('OnHit') >= 1) return 'onhit';
  return 'bruiser';
}

// For each threat: item ids per archetype.
const RESPONSES = {
  heal: { ap: [I.morello], apbruiser: [I.morello], adc: [I.mortal], onhit: [I.mortal], lethality: [I.chempunk], bruiser: [I.chempunk], tank: [I.thornmail], enchanter: [I.morello] },
  tanks: { ap: [I.voidStaff, I.liandry], apbruiser: [I.liandry, I.voidStaff], adc: [I.ldr], onhit: [I.botrk, I.ldr], lethality: [I.serylda], bruiser: [I.cleaver, I.serylda], tank: [], enchanter: [] },
  shield: { lethality: [I.serpent] },
  ap: { ap: [I.banshee], apbruiser: [I.banshee, I.kaenic], adc: [I.maw, I.mercurial], onhit: [I.wits], lethality: [I.maw], bruiser: [I.maw, I.spirit], tank: [I.fon, I.kaenic, I.spirit], enchanter: [I.locket, I.mikael] },
  ad: { ap: [I.zhonya], apbruiser: [I.zhonya], adc: [I.ga], onhit: [I.dd], lethality: [I.dd], bruiser: [I.dd], tank: [I.frozen, I.thornmail], enchanter: [I.knightsVow, I.zeke] },
  autos: { tank: [I.randuin, I.frozen], bruiser: [I.dd], apbruiser: [I.zhonya], ap: [I.zhonya], enchanter: [I.knightsVow] },
  burst: { ap: [I.zhonya, I.banshee], apbruiser: [I.zhonya], adc: [I.shieldbow, I.ga], onhit: [I.ga], lethality: [I.edge], bruiser: [I.steraks], enchanter: [I.locket, I.redemption] },
  cc: { adc: [I.mercurial], onhit: [I.mercurial], bruiser: [I.steraks], enchanter: [I.mikael] },
};

export function analyseTeam(st, enemyIds, wiki = {}) {
  const champs = enemyIds.map((id) => st.champions.find((c) => c.id === id)).filter(Boolean);
  const t = champs.map((c) => traits(c, wiki[c.id]));
  const sum = (k) => t.reduce((a, x) => a + x[k], 0);
  const n = champs.length || 1;
  const ids = (k) => t.filter((x) => x[k]).map((x) => x.id);
  return {
    count: champs.length,
    ad: Math.round(sum('ad') * 10) / 10,
    ap: Math.round(sum('ap') * 10) / 10,
    apShare: Math.round((sum('ap') / n) * 100),
    heal: ids('heal'), shield: ids('shield'), cc: ids('cc'), burst: ids('burst'), autos: ids('autos'), tank: ids('tank'),
    traits: t,
  };
}

function threatLevels(a) {
  if (!a.count) return [];
  const out = [];
  const scale = 5 / a.count; // normalise when fewer than 5 enemies are known
  const push = (key, score, champs) => score > 0 && out.push({ key, score, champs });
  push('heal', a.heal.length >= 2 ? a.heal.length : a.heal.length * 0.7, a.heal);
  push('tanks', a.tank.length >= 2 ? a.tank.length * 1.1 : 0, a.tank);
  push('shield', a.shield.length >= 3 ? a.shield.length * 0.6 : 0, a.shield);
  push('ap', a.ap * scale >= 3 ? a.ap * scale * 0.8 : 0, []);
  push('ad', a.ad * scale >= 3.5 ? a.ad * scale * 0.8 : 0, []);
  push('autos', a.autos.length >= 2 ? a.autos.length * 0.8 : 0, a.autos);
  push('burst', a.burst.length >= 2 ? a.burst.length * 0.9 : 0, a.burst);
  push('cc', a.cc.length >= 3 ? a.cc.length * 0.6 : 0, a.cc);
  return out.sort((x, y) => y.score - x.score);
}

export const conflicts = (a, b) => a === b || GROUPS.some((g) => g.includes(a) && g.includes(b));

export function adaptBuild({ st, champ, build, enemies = [], detail, matchups: mu = { list: [] }, enemyDetails = {}, enemyRoles = {}, lang = 'en', wiki = {} }) {
  const L = TXT[lang] || TXT.en;
  const matchups = mu?.list || [];
  const me = st.champions.find((c) => c.id === champ);
  const arch = archetype(st, build, me);
  const analysis = analyseTeam(st, enemies, wiki);
  const threats = threatLevels(analysis);
  const name = (id) => st.items[id]?.name || String(id);
  const cname = (id) => st.champions.find((c) => c.id === id)?.name || id;

  const core = build.core?.ids || [];
  const items = [...build.items];
  const changes = [];

  // 1) situational swaps replace the flexible (non-core) slots, last slot first
  const flexSlots = items.map((id, i) => (core.includes(id) ? -1 : i)).filter((i) => i >= 0).reverse();
  const maxSwaps = Math.min(2, flexSlots.length);
  const suggestions = [];
  for (const th of threats) {
    const ids = (RESPONSES[th.key][arch] || []).filter((x) => st.items[x]);
    if (ids.length) suggestions.push({ ids, threat: th.key, champs: th.champs });
  }
  const used = new Set();
  const boots0 = build.boots;
  const covered = new Set(); // threats already answered by an item in the build
  for (const s of suggestions) {
    if (changes.length >= maxSwaps) break;
    const slot = flexSlots[changes.length];
    if (slot === undefined) break;
    // already answered by an item anywhere in the build (including the slot we would replace)
    if (s.ids.some((id) => items.includes(id) || id === boots0)) {
      covered.add(s.threat);
      continue;
    }
    // first candidate that doesn't clash with the rest of the build (the replaced slot doesn't count)
    const others = items.filter((_, i) => i !== slot);
    if (s.ids.some((id) => others.includes(id))) {
      covered.add(s.threat);
      continue;
    }
    const pick = s.ids.find((id) => !others.some((x) => conflicts(x, id)));
    if (!pick) continue;
    const old = items[slot];
    items[slot] = pick;
    used.add(pick);
    changes.push({ slot, from: old, to: pick, threat: s.threat, reason: L.why[s.threat], champs: s.champs.map(cname) });
  }
  const extraSituational = suggestions
    .filter((s) => !covered.has(s.threat))
    .map((s) => ({ id: s.ids.find((id) => !used.has(id) && !items.includes(id)), reason: L.why[s.threat] }))
    .filter((s) => s.id);

  // 2) boots
  let boots = build.boots;
  let bootsReason = null;
  if (boots && analysis.count >= 3) {
    const apHeavy = analysis.apShare >= 60 || (analysis.cc.length >= 3 && analysis.apShare >= 40);
    const adHeavy = analysis.apShare <= 35 && analysis.autos.length >= 2;
    const canSwap = !['adc', 'onhit'].includes(arch);
    if (apHeavy && canSwap && boots !== I.mercury && st.items[I.mercury]) {
      bootsReason = L.bootsAP(analysis.apShare, analysis.cc.length >= 3);
      boots = I.mercury;
    } else if (adHeavy && canSwap && boots !== I.steelcaps && st.items[I.steelcaps]) {
      bootsReason = L.bootsAD(analysis.autos.length);
      boots = I.steelcaps;
    } else if (!canSwap && analysis.cc.length >= 4 && analysis.burst.length >= 2) {
      bootsReason = L.bootsCC(name(boots));
    }
  }

  // 3) rune / shard hints
  const runeTips = [];
  const perkIds = (build.runes?.perks || []).map((p) => p.id);
  const sub = build.runes?.sub?.id;
  const prim = build.runes?.primary?.id;
  if (analysis.apShare >= 60 && sub === 8200 && !perkIds.includes(8224)) runeTips.push(L.rNull);
  if (analysis.apShare <= 30 && analysis.count >= 3 && sub === 8400) runeTips.push(L.rBone);
  if (analysis.cc.length >= 3 && (sub === 8400 || prim === 8400)) runeTips.push(L.rUnfl);
  if (analysis.heal.length >= 2 && prim === 8000) runeTips.push(L.rCut);
  if (analysis.count >= 3) {
    if (analysis.apShare >= 55) runeTips.push(L.sAP);
    else if (analysis.apShare <= 35) runeTips.push(L.sAD);
  }

  // 4) tips
  const list = (ids) => ids.map(cname).join(', ');
  const general = [];
  if (analysis.count) {
    if (analysis.burst.length >= 2) general.push(L.tBurst(analysis.burst.length, list(analysis.burst)));
    if (analysis.cc.length >= 3) general.push(L.tCC(list(analysis.cc)));
    if (analysis.heal.length >= 2) general.push(L.tHeal(list(analysis.heal)));
    if (analysis.tank.length >= 2) general.push(L.tTank(analysis.tank.length, list(analysis.tank)));
    if (analysis.autos.length >= 3) general.push(L.tAutos(list(analysis.autos)));
    if (analysis.apShare >= 65) general.push(L.tFullAP);
    if (analysis.apShare <= 25 && analysis.count >= 3) general.push(L.tFullAD);
    const scalers = ['Kayle', 'Kassadin', 'Veigar', 'Nasus', 'Vayne', 'KogMaw', 'Jinx', 'Smolder', 'Azir', 'AurelionSol', 'Senna', 'Ryze', 'Kayn'];
    const sc = enemies.filter((e) => scalers.includes(e));
    if (sc.length) general.push(L.tScale(list(sc)));
  }
  general.push(L.archTip[arch]);
  const perEnemy = Object.entries(enemyDetails)
    .filter(([, d]) => d?.enemytips?.length)
    .map(([id, d]) => ({ champion: id, tips: d.enemytips.slice(0, 3) }));

  // 5) lane matchup (U.GG matchup data is "vs your lane opponent")
  const laneInfo = [];
  for (const e of enemies) {
    const m = matchups.find((x) => x.champion === e);
    const sameLane = enemyRoles[e] ? enemyRoles[e] === build.role : m && m.games >= 300;
    if (m && sameLane && m.games >= 30) laneInfo.push({ champion: e, winRate: m.winRate, games: m.games });
  }

  const reliable = matchups.filter((m) => m.games >= 200);
  return {
    ...build,
    archetype: arch,
    archetypeName: L.arch[arch],
    metaItems: build.items,
    metaBoots: build.boots,
    items,
    boots,
    bootsReason,
    changes,
    extraSituational,
    analysis: { ...analysis, traits: undefined },
    threats: threats.map((t) => ({ key: t.key, score: Math.round(t.score * 10) / 10, champs: t.champs })),
    runeTips,
    tips: { general, yourChampion: detail?.allytips?.slice(0, 4) || [], perEnemy },
    laneInfo,
    matchupTiers: mu?.tiers || null,
    bestMatchups: [...reliable].sort((a, b) => b.winRate - a.winRate).slice(0, 6),
    worstMatchups: [...reliable].sort((a, b) => a.winRate - b.winRate).slice(0, 6),
  };
}

// Every item (any archetype) that answers a threat - used to review builds after a game.
export function threatItems(threat, st) {
  const extra = { heal: [3123, 3916, 3033, 6609, 3165, 3075], ap: [3111, 4401, 2504, 3065, 3102, 3156, 3091, 3139, 3140, 8020, 6665], ad: [3047, 3157, 3026, 6333, 3110, 3075, 3143, 3742], tanks: [3036, 3033, 3135, 6653, 3071, 6694, 3153, 2520], burst: [3157, 3026, 3102, 3814, 6673, 3053, 3140, 3139] }[threat] || [];
  const ids = new Set(extra);
  for (const list of Object.values(RESPONSES[threat] || {})) for (const id of list) ids.add(id);
  return [...ids].filter((id) => st.items[id]);
}
