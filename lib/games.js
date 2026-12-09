// Game insights from the League client's local match history (no Riot API key needed).
// Games are synced while the client is running and stored in data/games/, so insights work offline later.
import fs from 'node:fs/promises';
import path from 'node:path';
import { DATA_DIR } from './paths.js';
import { loadStatic } from './ddragon.js';
import { readLockfile, lcuGet, readMe, findClient } from './lcu.js';
import { analyseTeam, threatItems } from './counter.js';

const DIR = path.join(DATA_DIR, 'games');
const SR_QUEUES = new Set([400, 420, 430, 440, 480, 490, 700]); // draft, solo, blind, flex, swiftplay, quickplay, clash
const QUEUE_NAMES = { 400: 'Normal Draft', 420: 'Ranked Solo/Duo', 430: 'Normal Blind', 440: 'Ranked Flex', 480: 'Swiftplay', 490: 'Quickplay', 700: 'Clash' };

export const syncState = { running: false, lastSync: null, lastError: null, me: null, stored: 0 };

// ---------- sync ----------
const trimTimeline = (tl, ids) => {
  const frames = tl?.frames || [];
  const at = (min) => {
    const f = frames[Math.min(min, frames.length - 1)];
    if (!f) return null;
    const o = {};
    for (const id of ids) {
      const p = f.participantFrames?.[id];
      if (p) o[id] = [(p.minionsKilled || 0) + (p.jungleMinionsKilled || 0), p.totalGold || 0, p.xp || 0, p.level || 0];
    }
    return o;
  };
  const deaths = [];
  for (const f of frames) for (const e of f.events || []) {
    if (e.type === 'CHAMPION_KILL') deaths.push({ t: Math.round((e.timestamp || 0) / 1000), victim: e.victimId, killer: e.killerId, assists: e.assistingParticipantIds || [], x: e.position?.x, y: e.position?.y });
  }
  return frames.length ? { m10: at(10), m15: at(15), m20: at(20), deaths } : null;
};

function trimGame(g, tl) {
  const ident = new Map((g.participantIdentities || []).map((p) => [p.participantId, p.player || {}]));
  const players = (g.participants || []).map((p) => {
    const s = p.stats || {};
    const who = ident.get(p.participantId) || {};
    return {
      id: p.participantId,
      team: p.teamId,
      puuid: who.puuid || null,
      name: who.gameName ? `${who.gameName}#${who.tagLine}` : who.summonerName || '',
      champKey: p.championId,
      spells: [p.spell1Id, p.spell2Id],
      lane: p.timeline?.lane || null,
      role: p.timeline?.role || null,
      win: !!s.win,
      k: s.kills || 0, d: s.deaths || 0, a: s.assists || 0,
      dmg: s.totalDamageDealtToChampions || 0,
      taken: s.totalDamageTaken || 0,
      mitigated: s.damageSelfMitigated || 0,
      gold: s.goldEarned || 0,
      cs: (s.totalMinionsKilled || 0) + (s.neutralMinionsKilled || 0),
      vision: s.visionScore || 0,
      wards: s.wardsPlaced || 0,
      wardsKilled: s.wardsKilled || 0,
      pinks: s.visionWardsBoughtInGame || 0,
      obj: s.damageDealtToObjectives || 0,
      turrets: s.damageDealtToTurrets || 0,
      cc: s.timeCCingOthers || 0,
      heal: s.totalHeal || 0,
      level: s.champLevel || 0,
      items: [s.item0, s.item1, s.item2, s.item3, s.item4, s.item5, s.item6].filter((x) => x),
      perks: [s.perk0, s.perk1, s.perk2, s.perk3, s.perk4, s.perk5].filter(Boolean),
      firstBlood: !!s.firstBloodKill,
      multikill: s.largestMultiKill || 0,
    };
  });
  return {
    gameId: g.gameId,
    created: g.gameCreation,
    duration: g.gameDuration,
    queueId: g.queueId,
    mapId: g.mapId,
    version: g.gameVersion,
    players,
    timeline: tl ? trimTimeline(tl, players.map((p) => String(p.id))) : null,
  };
}

export async function syncGames({ count = 30 } = {}) {
  if (syncState.running) return syncState;
  const { lock } = await findClient();
  if (!lock) return syncState;
  syncState.running = true;
  try {
    const me = await readMe();
    if (!me) throw new Error('League client not reachable');
    syncState.me = me;
    const list = await lcuGet(lock, `/lol-match-history/v1/products/lol/current-summoner/matches?begIndex=0&endIndex=${count}`, 8000);
    const games = list?.games?.games || [];
    await fs.mkdir(DIR, { recursive: true });
    const have = new Set((await fs.readdir(DIR)).map((f) => f.replace('.json', '')));
    for (const g of games) {
      if (have.has(String(g.gameId)) || !SR_QUEUES.has(g.queueId)) continue;
      try {
        const full = await lcuGet(lock, `/lol-match-history/v1/games/${g.gameId}`, 8000);
        const tl = await lcuGet(lock, `/lol-match-history/v1/game-timelines/${g.gameId}`, 8000).catch(() => null);
        const trimmed = trimGame(full, tl);
        trimmed.owner = me.puuid;
        await fs.writeFile(path.join(DIR, `${g.gameId}.json`), JSON.stringify(trimmed));
      } catch {}
    }
    await fs.writeFile(path.join(DIR, '_me.json'), JSON.stringify(me)).catch(() => {});
    syncState.lastError = null;
  } catch (e) {
    syncState.lastError = String(e.message || e);
  } finally {
    syncState.running = false;
    syncState.lastSync = new Date().toISOString();
  }
  return syncState;
}

async function loadAll() {
  let files = [];
  try {
    files = (await fs.readdir(DIR)).filter((f) => /^\d+\.json$/.test(f));
  } catch {
    return [];
  }
  const games = await Promise.all(files.map((f) => fs.readFile(path.join(DIR, f), 'utf8').then(JSON.parse).catch(() => null)));
  return games.filter(Boolean).sort((a, b) => b.created - a.created);
}
async function storedMe() {
  if (syncState.me) return syncState.me;
  try {
    return JSON.parse(await fs.readFile(path.join(DIR, '_me.json'), 'utf8'));
  } catch {
    return null;
  }
}

// ---------- analysis ----------
// The LCU match history only has the legacy timeline lane/role, which is unreliable (top laners tagged
// JUNGLE, whole teams tagged NONE/SUPPORT...). So roles are assigned per team: each of the 5 positions
// goes to exactly one player, scored from hard signals (Smite, support item) and soft hints
// (legacy lane, champion's usual roles, CS).
const POSITIONS = ['top', 'jungle', 'mid', 'adc', 'support'];
const SUP_ITEMS = new Set([3865, 3866, 3867, 3869, 3870, 3871, 3876, 3877]);
const PERMS = (function perm(a) {
  if (a.length <= 1) return [a];
  return a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r]));
})([0, 1, 2, 3, 4]);

function roleFit(p, pos, champRoles, st, maxCs) {
  const smite = p.spells.includes(11);
  const supItem = p.items.some((i) => SUP_ITEMS.has(i));
  let s = 0;
  if (pos === 'jungle') s += smite ? 100 : -40;
  else if (smite) s -= 60;
  if (pos === 'support') s += supItem ? 80 : 0;
  else if (supItem) s -= 50;
  const lane = p.lane === 'MID' ? 'MIDDLE' : p.lane;
  const role = String(p.role || '').replace('DUO_', '');
  if (lane === 'TOP' && pos === 'top') s += 8;
  if (lane === 'MIDDLE' && pos === 'mid') s += 8;
  if (lane === 'JUNGLE' && pos === 'jungle') s += 4;
  if (lane === 'BOTTOM' && role === 'CARRY' && pos === 'adc') s += 10;
  if (lane === 'BOTTOM' && role === 'SUPPORT' && pos === 'support') s += 10;
  if (lane === 'BOTTOM' && (pos === 'adc' || pos === 'support')) s += 3;
  const id = st.champions.find((c) => c.key === p.champKey)?.id;
  const sh = laneShares?.[id];
  if (sh) {
    // real lane shares (log-likelihood; a constant per player does not change the assignment)
    s += 9 * Math.log((sh[pos] || 0) + 0.02);
  } else {
    const usual = champRoles?.[id] || [];
    const idx = usual.indexOf(pos);
    if (idx >= 0) s += [30, 18, 10, 6, 4][idx] || 3;
  }
  if (pos === 'support' && maxCs) s += 15 * (1 - p.cs / maxCs);
  if (pos === 'adc' && p.spells.includes(7)) s += 4; // Heal
  if (pos === 'support' && (p.spells.includes(3) || p.spells.includes(7))) s += 3; // Exhaust / Heal
  if (pos === 'top' && p.spells.includes(12)) s += 6; // Teleport
  if (pos === 'mid' && p.spells.includes(12)) s += 2;
  return s;
}

function assignPositions(players, champRoles, st) {
  const out = new Map();
  const byTeam = {};
  for (const p of players) (byTeam[p.team] ||= []).push(p);
  for (const team of Object.values(byTeam)) {
    if (team.length !== 5) {
      for (const p of team) {
        const fits = POSITIONS.map((pos) => [pos, roleFit(p, pos, champRoles, st, 0)]).sort((a, b) => b[1] - a[1]);
        out.set(p, fits[0][0]);
      }
      continue;
    }
    const maxCs = Math.max(1, ...team.map((p) => p.cs));
    const fit = team.map((p) => POSITIONS.map((pos) => roleFit(p, pos, champRoles, st, maxCs)));
    let best = null;
    let bestScore = -Infinity;
    for (const perm of PERMS) {
      let s = 0;
      for (let i = 0; i < 5; i++) s += fit[i][perm[i]];
      if (s > bestScore) (bestScore = s), (best = perm);
    }
    team.forEach((p, i) => out.set(p, POSITIONS[best[i]]));
  }
  return out;
}

// Role-aware weights for the impact score (each metric is compared with the game average).
const WEIGHTS = {
  top: { kp: 0.15, dmg: 0.25, gold: 0.15, obj: 0.15, tank: 0.1, deaths: 0.2 },
  jungle: { kp: 0.3, dmg: 0.15, gold: 0.1, obj: 0.2, vision: 0.1, deaths: 0.15 },
  mid: { kp: 0.2, dmg: 0.3, gold: 0.15, obj: 0.1, vision: 0.05, deaths: 0.2 },
  adc: { kp: 0.2, dmg: 0.35, gold: 0.15, obj: 0.1, deaths: 0.2 },
  support: { kp: 0.3, vision: 0.3, cc: 0.15, dmg: 0.05, tank: 0.05, deaths: 0.15 },
};
const TARGET_CS = { top: 7, jungle: 5.6, mid: 7.2, adc: 7.6, support: 1.2 };
const TARGET_VISION = { top: 0.75, jungle: 1.05, mid: 0.8, adc: 0.75, support: 2.1 };

function scoreGame(game, st, champRoles) {
  const mins = Math.max(1, game.duration / 60);
  const positions = assignPositions(game.players, champRoles, st);
  const ps = game.players.map((p) => ({ ...p, pos: positions.get(p), champ: st.champions.find((c) => c.key === p.champKey)?.id || String(p.champKey) }));
  const teams = {};
  for (const p of ps) {
    const t = (teams[p.team] ||= { k: 0, d: 0, dmg: 0, gold: 0, obj: 0, taken: 0, vision: 0, cc: 0 });
    t.k += p.k; t.d += p.d; t.dmg += p.dmg; t.gold += p.gold; t.obj += p.obj; t.taken += p.taken + p.mitigated; t.vision += p.vision; t.cc += p.cc;
  }
  for (const p of ps) {
    const t = teams[p.team];
    p.m = {
      kp: t.k ? (p.k + p.a) / t.k : 0,
      dmg: t.dmg ? p.dmg / t.dmg : 0,
      gold: t.gold ? p.gold / t.gold : 0,
      obj: t.obj ? p.obj / t.obj : 0,
      tank: t.taken ? (p.taken + p.mitigated) / t.taken : 0,
      vision: p.vision / mins,
      cc: t.cc ? p.cc / t.cc : 0,
      deaths: p.d,
      csm: p.cs / mins,
      kda: (p.k + p.a) / Math.max(1, p.d),
      dpm: p.dmg / mins,
      eff: t.gold && p.gold ? p.dmg / t.dmg / (p.gold / t.gold) : 0,
    };
  }
  const avg = (k) => ps.reduce((a, p) => a + p.m[k], 0) / ps.length || 1e-9;
  const avgs = Object.fromEntries(['kp', 'dmg', 'gold', 'obj', 'tank', 'vision', 'cc', 'deaths'].map((k) => [k, avg(k)]));
  for (const p of ps) {
    const w = WEIGHTS[p.pos] || WEIGHTS.mid;
    let s = 0;
    for (const [k, wk] of Object.entries(w)) {
      const rel = k === 'deaths' ? (avgs.deaths + 1) / (p.m.deaths + 1) : p.m[k] / (avgs[k] || 1e-9);
      s += wk * Math.min(2.5, rel);
    }
    p.impact = Math.round(Math.max(0, Math.min(100, s * 50 + (p.win ? 4 : -4))));
  }
  const order = [...ps].sort((a, b) => b.impact - a.impact);
  order.forEach((p, i) => (p.place = i + 1));
  return { ps, teams, mins };
}

function tipsFor(me, opp, game, st, lang, enemies) {
  const ro = lang === 'ro';
  const tips = [];
  const add = (prio, en, rox) => tips.push({ prio, text: ro ? rox : en });
  const pos = me.pos || 'mid';
  const t = TARGET_CS[pos];
  if (pos !== 'support' && me.m.csm < t - 0.8) {
    const lost = Math.round((t - me.m.csm) * (game.duration / 60) * 21);
    add(3, `You averaged ${me.m.csm.toFixed(1)} CS/min; ${t} is a good target for ${pos}. That's about ${lost.toLocaleString()} gold left on the map.`, `Ai avut ${me.m.csm.toFixed(1)} CS/min; ${t} e o tinta buna pe ${pos}. Asta inseamna ~${lost.toLocaleString()} gold ramas pe harta.`);
  }
  if (me.d >= 7 || (me.m.deaths >= 5 && me.m.deaths > 1.6 * (me.k + 1))) add(3, `You died ${me.d} times. Look at when you died: most deaths come from overextending without vision or fighting while behind.`, `Ai murit de ${me.d} ori. Verifica momentele: majoritatea mortilor vin din overextend fara vision sau lupte cand esti in urma.`);
  const tv = TARGET_VISION[pos];
  if (me.m.vision < tv * 0.75) add(pos === 'support' ? 3 : 2, `Vision score ${me.m.vision.toFixed(2)}/min (target ~${tv}). You bought ${me.pinks} control wards — buy one every back and use your trinket on cooldown.`, `Vision ${me.m.vision.toFixed(2)}/min (tinta ~${tv}). Ai cumparat ${me.pinks} control ward-uri — ia unul la fiecare back si foloseste trinket-ul cand e disponibil.`);
  if (pos !== 'top' && me.m.kp < 0.4 && game.duration > 1200) add(2, `Kill participation ${Math.round(me.m.kp * 100)}%. Rotate to fights and objectives more — your team fought without you.`, `Kill participation ${Math.round(me.m.kp * 100)}%. Roteste mai des la lupte si obiective — echipa ta a luptat fara tine.`);
  if (['mid', 'adc'].includes(pos) && me.m.dmg < 0.18) add(2, `Only ${Math.round(me.m.dmg * 100)}% of your team's damage. As a carry you should be around 25-30%: position to hit safely for longer in fights.`, `Doar ${Math.round(me.m.dmg * 100)}% din damage-ul echipei. Ca un carry ar trebui sa fii pe la 25-30%: pozitioneaza-te ca sa lovesti mai mult in lupte.`);
  if (pos === 'jungle' && me.m.obj < 0.2) add(2, `Low objective damage (${Math.round(me.m.obj * 100)}% of your team). Track dragon/grubs/herald timers and set up vision 1 minute before.`, `Damage mic la obiective (${Math.round(me.m.obj * 100)}% din echipa). Urmareste timer-ele de dragon/grubs/herald si pune vision cu 1 minut inainte.`);
  if (me.m.eff && me.m.eff < 0.7 && pos !== 'support' && pos !== 'top') add(1, `Your damage was low for the gold you had (efficiency ${me.m.eff.toFixed(2)}). Use your gold advantage to force fights instead of farming side lanes.`, `Damage-ul a fost mic pentru gold-ul avut (eficienta ${me.m.eff.toFixed(2)}). Foloseste avantajul de gold ca sa fortezi lupte.`);
  // lane phase vs opponent
  const tl = game.timeline;
  if (tl?.m10 && opp && tl.m10[me.id] && tl.m10[opp.id]) {
    const csd = tl.m10[me.id][0] - tl.m10[opp.id][0];
    const gd = (tl.m15?.[me.id]?.[1] ?? tl.m10[me.id][1]) - (tl.m15?.[opp.id]?.[1] ?? tl.m10[opp.id][1]);
    if (csd <= -12 || gd <= -900) add(3, `You were behind your lane opponent (${csd > 0 ? '+' : ''}${csd} CS at 10, ${gd > 0 ? '+' : ''}${gd} gold at 15). Play safer early and trade only when their key ability is down.`, `Ai fost in urma adversarului de pe linie (${csd > 0 ? '+' : ''}${csd} CS la 10, ${gd > 0 ? '+' : ''}${gd} gold la 15). Joaca mai sigur devreme si fa trade doar cand abilitatea lor cheie e pe cooldown.`);
    else if (csd >= 15 || gd >= 1200) add(1, `Strong lane: ${csd > 0 ? '+' : ''}${csd} CS at 10, ${gd > 0 ? '+' : ''}${gd} gold at 15. Turn that lead into objectives (plates, dragons) next time.`, `Linie puternica: ${csd > 0 ? '+' : ''}${csd} CS la 10, ${gd > 0 ? '+' : ''}${gd} gold la 15. Transforma avantajul in obiective (plates, dragoni).`);
  }
  // build review against the enemy team
  const a = analyseTeam(st, enemies);
  const bought = new Set(me.items);
  const checks = [
    ['heal', a.heal.length >= 2, a.heal],
    ['ap', a.apShare >= 60, []],
    ['ad', a.apShare <= 30 && a.count >= 4, []],
    ['tanks', a.tank.length >= 2, a.tank],
    ['burst', a.burst.length >= 3, a.burst],
  ];
  for (const [threat, active, champs] of checks) {
    if (!active) continue;
    const answer = threatItems(threat, st);
    if (!answer.some((id) => bought.has(id))) {
      const names = champs.map((id) => st.champions.find((c) => c.id === id)?.name || id).join(', ');
      const what = { heal: ro ? 'anti-heal' : 'anti-heal (Grievous Wounds)', ap: ro ? 'magic resist' : 'magic resist', ad: ro ? 'armura' : 'armor', tanks: ro ? 'penetrare' : 'penetration', burst: ro ? 'un item defensiv cu activ' : 'a defensive item with an active' }[threat];
      add(2, `The enemy team had ${({ heal: 'heavy healing', ap: 'mostly magic damage', ad: 'mostly physical damage', tanks: 'several tanks', burst: 'a lot of burst' })[threat]}${names ? ` (${names})` : ''}, but you didn't buy ${what}.`, `Echipa adversa avea ${({ heal: 'mult heal', ap: 'mai ales damage magic', ad: 'mai ales damage fizic', tanks: 'multe tancuri', burst: 'mult burst' })[threat]}${names ? ` (${names})` : ''}, dar nu ai cumparat ${what}.`);
    }
  }
  return tips.sort((x, y) => y.prio - x.prio).slice(0, 6);
}

function summarize(game, owner, st, champRoles, lang) {
  if (game.mapId && game.mapId !== 11) return null;
  const { ps, teams, mins } = scoreGame(game, st, champRoles);
  const me = ps.find((p) => p.puuid === owner) || ps.find((p) => p.puuid === game.owner);
  if (!me) return null;
  const opp = ps.find((p) => p.team !== me.team && p.pos && p.pos === me.pos) || null;
  const enemies = ps.filter((p) => p.team !== me.team).map((p) => p.champ);
  const tl = game.timeline;
  return {
    gameId: game.gameId,
    created: game.created,
    duration: game.duration,
    queue: QUEUE_NAMES[game.queueId] || `Queue ${game.queueId}`,
    version: game.version,
    win: me.win,
    champ: me.champ,
    pos: me.pos,
    k: me.k, d: me.d, a: me.a,
    cs: me.cs,
    impact: me.impact,
    place: me.place,
    metrics: {
      kp: Math.round(me.m.kp * 100), dmgShare: Math.round(me.m.dmg * 100), goldShare: Math.round(me.m.gold * 100), objShare: Math.round(me.m.obj * 100),
      csm: Math.round(me.m.csm * 10) / 10, visionPm: Math.round(me.m.vision * 100) / 100, kda: Math.round(me.m.kda * 100) / 100, dpm: Math.round(me.m.dpm),
      efficiency: Math.round(me.m.eff * 100) / 100, cs10: tl?.m10?.[me.id]?.[0] ?? null, cs10Opp: opp && tl?.m10?.[opp.id]?.[0],
      gold15Diff: opp && tl?.m15?.[me.id] && tl.m15[opp.id] ? tl.m15[me.id][1] - tl.m15[opp.id][1] : null,
      deaths: me.d, pinks: me.pinks,
    },
    items: me.items,
    opponent: opp ? { champ: opp.champ, k: opp.k, d: opp.d, a: opp.a, impact: opp.impact } : null,
    players: ps.map((p) => ({ champ: p.champ, name: p.name, team: p.team, pos: p.pos, k: p.k, d: p.d, a: p.a, cs: p.cs, dmg: p.dmg, gold: p.gold, vision: p.vision, impact: p.impact, place: p.place, items: p.items, me: p === me, win: p.win })),
    teamKills: { ally: teams[me.team].k, enemy: Object.entries(teams).find(([t]) => Number(t) !== me.team)?.[1]?.k ?? 0 },
    tips: tipsFor(me, opp, game, st, lang, enemies),
    minutes: Math.round(mins),
  };
}

// lane shares per champion (from meta.getRoleShares); set by getGames, used by roleFit
let laneShares = null;

export async function getGames({ lang = 'en', champRoles = {}, roleShares = null } = {}) {
  if (roleShares && Object.keys(roleShares).length) laneShares = roleShares;
  const st = await loadStatic();
  const me = await storedMe();
  const all = await loadAll();
  const owner = me?.puuid;
  const games = all.map((g) => {
    try {
      return summarize(g, owner || g.owner, st, champRoles, lang);
    } catch {
      return null;
    }
  }).filter(Boolean);
  // trends across games
  const n = games.length;
  const mean = (f) => (n ? games.reduce((a, g) => a + f(g), 0) / n : 0);
  const byChamp = {};
  for (const g of games) {
    const c = (byChamp[g.champ] ||= { champ: g.champ, games: 0, wins: 0, impact: 0, k: 0, d: 0, a: 0 });
    c.games++; c.wins += g.win ? 1 : 0; c.impact += g.impact; c.k += g.k; c.d += g.d; c.a += g.a;
  }
  const champs = Object.values(byChamp).map((c) => ({ ...c, winRate: Math.round((c.wins / c.games) * 100), impact: Math.round(c.impact / c.games), kda: Math.round(((c.k + c.a) / Math.max(1, c.d)) * 100) / 100 })).sort((a, b) => b.games - a.games);
  const roleCount = {};
  for (const g of games) if (g.pos) roleCount[g.pos] = (roleCount[g.pos] || 0) + 1;
  // most frequent focus areas across recent games
  const focus = {};
  for (const g of games.slice(0, 15)) for (const t of g.tips) if (t.prio >= 2) {
    const key = t.text.split(/[.(:;]/)[0].replace(/\d+(\.\d+)?/g, '#').slice(0, 40);
    (focus[key] ||= { text: t.text, count: 0 }).count++;
  }
  return {
    me,
    sync: { ...syncState, me: undefined },
    clientRunning: !!(await readLockfile()),
    summary: n
      ? {
          games: n,
          winRate: Math.round(mean((g) => (g.win ? 100 : 0))),
          impact: Math.round(mean((g) => g.impact)),
          kda: Math.round(mean((g) => g.metrics.kda) * 100) / 100,
          csm: Math.round(mean((g) => g.metrics.csm) * 10) / 10,
          visionPm: Math.round(mean((g) => g.metrics.visionPm) * 100) / 100,
          kp: Math.round(mean((g) => g.metrics.kp)),
          dmgShare: Math.round(mean((g) => g.metrics.dmgShare)),
          mvp: games.filter((g) => g.place === 1).length,
          roles: roleCount,
          champs: champs.slice(0, 8),
          focus: Object.values(focus).filter((f) => f.count >= 2).sort((a, b) => b.count - a.count).slice(0, 3),
          trend: games.slice(0, 20).reverse().map((g) => ({ impact: g.impact, win: g.win, champ: g.champ })),
        }
      : null,
    games,
  };
}

export async function mostPlayed(limit = 6) {
  const st = await loadStatic();
  const all = await loadAll();
  const me = await storedMe();
  const count = {};
  for (const g of all.slice(0, 40)) {
    const p = g.players.find((x) => x.puuid === (me?.puuid || g.owner));
    const id = p && st.champions.find((c) => c.key === p.champKey)?.id;
    if (id) count[id] = (count[id] || 0) + 1;
  }
  return Object.entries(count).sort((a, b) => b[1] - a[1]).slice(0, limit).map(([id]) => id);
}

export { trimGame, summarize };
