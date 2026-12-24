// Automated checks for Rift Advisor. Usage:
//   node scripts/test.mjs            quick: unit tests + API edge cases + 25 champions
//   node scripts/test.mjs --full     every champion x several rank selections x both languages
// Needs the server running (npm start). Exit code 1 when anything fails.
import http from 'node:http';
import { loadStatic } from '../lib/ddragon.js';
import { trimGame, summarize, isRemake } from '../lib/games.js';
import { patterns } from '../lib/coach.js';
import { analyseTeam, adaptBuild, itemConflicts } from '../lib/counter.js';
import { kindOf, scoreStyles } from '../lib/styles.js';
import { isNewer } from '../lib/selfupdate.js';
import { champSelectFromSession } from '../lib/lcu.js';
import { getTierList, TIERS } from '../lib/meta.js';
import { changeKind } from '../lib/patchkind.js';
import { parseNotes } from '../lib/extras.js';
import { planLanes } from '../lib/matchplan.js';
import { laneFacts, knownChampions } from '../lib/matchdb.js';
import { championDetail } from '../lib/ddragon.js';
import { execFileSync } from 'node:child_process';

const BASE = process.env.RIFT_URL || 'http://localhost:5177';
const FULL = process.argv.includes('--full');
let failed = 0;
let passed = 0;
const ok = (cond, msg) => {
  if (cond) passed++;
  else {
    failed++;
    console.log(`  ✗ ${msg}`);
  }
};
const get = async (path, opts) => {
  const r = await fetch(BASE + path, opts);
  let body = null;
  try {
    body = await r.json();
  } catch {}
  return { status: r.status, body };
};
async function pool(items, n, fn) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) await fn(items[i++]);
  }));
}

// ---------------------------------------------------------------- unit: game insights with a synthetic game
async function unitInsights(st) {
  console.log('• insights engine (synthetic game)');
  const ids = ['Ahri', 'LeeSin', 'Garen', 'Jinx', 'Thresh', 'Zed', 'Vi', 'DrMundo', 'Caitlyn', 'Soraka'];
  const keys = ids.map((id) => st.champions.find((c) => c.id === id).key);
  const lanes = [['MIDDLE', 'SOLO'], ['JUNGLE', 'NONE'], ['TOP', 'SOLO'], ['BOTTOM', 'DUO_CARRY'], ['BOTTOM', 'DUO_SUPPORT']];
  const participants = ids.map((_, i) => ({
    participantId: i + 1,
    teamId: i < 5 ? 100 : 200,
    championId: keys[i],
    spell1Id: 4,
    spell2Id: i % 5 === 1 ? 11 : 14,
    timeline: { lane: lanes[i % 5][0], role: lanes[i % 5][1] },
    stats: {
      win: i < 5, kills: [9, 4, 2, 8, 1, 3, 5, 1, 4, 0][i], deaths: [2, 3, 6, 4, 5, 7, 4, 5, 6, 3][i], assists: [8, 12, 5, 7, 16, 4, 6, 7, 5, 9][i],
      totalDamageDealtToChampions: [28000, 14000, 12000, 30000, 6000, 18000, 15000, 11000, 22000, 5000][i], goldEarned: [13000, 10500, 9800, 14000, 7500, 11000, 10000, 9500, 12000, 7000][i],
      totalMinionsKilled: [210, 40, 180, 240, 30, 190, 35, 170, 220, 20][i], neutralMinionsKilled: [8, 160, 4, 10, 0, 6, 150, 2, 6, 0][i],
      visionScore: [22, 35, 14, 20, 70, 18, 30, 12, 19, 60][i], damageDealtToObjectives: [6000, 22000, 9000, 12000, 2000, 4000, 18000, 5000, 9000, 1000][i],
      totalDamageTaken: 20000, damageSelfMitigated: 9000, timeCCingOthers: [20, 15, 10, 5, 60, 8, 25, 18, 4, 40][i], visionWardsBoughtInGame: i % 5 === 4 ? 8 : 1,
      item0: 3157, item1: 3020, item2: 0,
    },
  }));
  const game = { gameId: 123, gameCreation: Date.now(), gameDuration: 1800, queueId: 420, mapId: 11, gameVersion: '16.23.1', participants, participantIdentities: participants.map((p) => ({ participantId: p.participantId, player: { puuid: `p${p.participantId}`, gameName: `Player${p.participantId}`, tagLine: 'EUW' } })) };
  const tl = { frames: Array.from({ length: 31 }, (_, m) => ({ participantFrames: Object.fromEntries(participants.map((p) => [String(p.participantId), { minionsKilled: m * 7, jungleMinionsKilled: 0, totalGold: 500 + m * (p.participantId === 1 ? 420 : 380), xp: m * 400, level: 1 + Math.floor(m / 2) }])), events: [] })) };
  const trimmed = trimGame(game, tl);
  ok(trimmed.players.length === 10, 'trimGame keeps 10 players');
  ok(trimmed.timeline?.m10?.['1']?.[0] === 70, 'timeline CS at 10');
  for (const lang of ['en', 'ro']) {
    const s = summarize(trimmed, 'p1', st, {}, lang);
    ok(s && s.champ === 'Ahri' && s.pos === 'mid', `summary finds the player (${lang})`);
    ok(s.impact >= 0 && s.impact <= 100, `impact in 0-100 (${s?.impact})`);
    ok(new Set(s.players.map((p) => p.place)).size === 10, 'places 1..10 are unique');
    ok(s.opponent?.champ === 'Zed', 'lane opponent detected');
    ok(Array.isArray(s.coach.moments) && s.compare.length > 0, 'coaching and comparison');
    ok(s.metrics.kp === Math.round(((9 + 8) / 24) * 100), `kill participation ${s.metrics.kp}`);
    ok(s.metrics.gold15Diff === 15 * 40, 'gold diff at 15');
  }
  ok(!isRemake(trimmed), 'a normal game is not a remake');
  const early = { ...game, gameDuration: 320, participants: participants.map((p) => ({ ...p, stats: { ...p.stats, gameEndedInEarlySurrender: true } })) };
  ok(isRemake(trimGame(early, null)), "Riot's flag marks a remake");
  const ff = { ...game, gameDuration: 915, participants: participants.map((p) => ({ ...p, stats: { ...p.stats, gameEndedInEarlySurrender: false, gameEndedInSurrender: true } })) };
  ok(!isRemake(trimGame(ff, null)), 'a surrender at 15 still counts');
  ok(isRemake({ duration: 131 }) && !isRemake({ duration: 913 }), 'games saved without the flag are told apart by length');
  const sup = summarize(trimmed, 'p5', st, {}, 'en');
  ok(sup.pos === 'support', 'support detected');
  const a = analyseTeam(st, ['DrMundo', 'Soraka', 'Warwick']);
  ok(a.heal.length === 3, 'team analysis: healers');
}

// ---------------------------------------------------------------- self-update
function unitSelfUpdate() {
  console.log('• self-update');
  ok(isNewer('2.0.2', '2.0.1') && isNewer('v2.1.0', '2.0.9') && isNewer('3.0.0', '2.99.99'), 'version comparison: newer');
  ok(!isNewer('2.0.1', '2.0.1') && !isNewer('2.0.0', '2.0.1') && !isNewer('v1.9.9', '2.0.0'), 'version comparison: not newer');
  // every PowerShell script must parse (a syntax error in the updater would break updates for everyone)
  for (const f of ['apply-update.ps1', 'install.ps1', 'install-desktop.ps1', 'uninstall.ps1']) {
    let errors = 'error';
    try {
      errors = execFileSync('powershell', ['-NoProfile', '-Command', `$e=$null; [void][System.Management.Automation.Language.Parser]::ParseFile('${new URL(`./${f}`, import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')}', [ref]$null, [ref]$e); $e.Count`], { encoding: 'utf8', windowsHide: true }).trim();
    } catch {}
    ok(errors === '0', `${f} parses (${errors} errors)`);
  }
}

// ---------------------------------------------------------------- item rules
function unitItems(st) {
  console.log('• item rules');
  const clash = itemConflicts(st);
  ok(clash(3053, 3156), "Sterak's Gage and Maw share Lifeline (read from item data)");
  ok(clash(3078, 3100), 'Trinity Force and Lich Bane share Spellblade');
  ok(!clash(3031, 3036), 'Infinity Edge and Lord Dominik are compatible');
  // a bruiser that already owns Spirit Visage keeps it against an AP team, and gets no AP items
  const base = { role: 'top', games: 100000, core: { ids: [6631, 3153], games: 50000 }, items: [6631, 3153, 6333, 3065, 3053], boots: 3047, options: [[{ id: 6333, games: 20000 }], [{ id: 3065, games: 9000 }, { id: 6653, games: 8000 }], [{ id: 3053, games: 7000 }]], situationalPool: [{ id: 3071, games: 6000 }], runes: {} };
  const out = adaptBuild({ st, champ: 'Warwick', build: base, enemies: ['Malphite', 'Amumu', 'Syndra', 'Lux', 'Brand'] });
  ok(out.items.includes(3065), 'an item that already answers the enemy team is never swapped out');
  ok(!out.changes.some((c) => (st.items[c.to]?.tags || []).includes('SpellDamage') && !(st.items[c.to]?.tags || []).includes('Damage')), 'no AP items suggested for an AD build');
  // upgraded boots count as their family: Armored Advance is not "swapped" for Plated Steelcaps
  const ad = adaptBuild({ st, champ: 'Garen', build: { ...base, boots: 3174 }, enemies: ['Zed', 'Draven', 'Jinx', 'Talon', 'Darius'] });
  ok(ad.boots === 3174 && !ad.bootsReason, 'upgraded Steelcaps are kept against an AD team');
}

// ---------------------------------------------------------------- ways to build a champion
function unitStyles(st) {
  console.log('• ways to build');
  const is = (want, ids, sturdy) => ok(kindOf(st, ids, sturdy) === want && kindOf(st, [...ids].reverse(), sturdy) === want, `${ids.map((id) => st.items[id]?.name).join(' + ')}: expected ${want}, got ${kindOf(st, ids, sturdy)}`);
  is('lethality', [6697, 6676, 3031]); // Hubris, Collector, Infinity Edge
  is('crit', [6676, 3031, 3036]); // Collector, Infinity Edge, Lord Dominik's
  is('onhit', [6672, 3124, 3302]); // Kraken, Guinsoo's, Terminus
  is('ap', [6655, 4645, 3157]); // Luden's, Shadowflame, Zhonya's
  is('burn', [2503, 6653, 4005]); // Blackfire, Liandry's, Mandate
  is('bruiser', [3078, 3161, 6333]); // Trinity Force, Shojin, Death's Dance
  is('tank', [3068, 3110, 3075]); // Sunfire, Frozen Heart, Thornmail
  is('enchanter', [3504, 3222, 6617]); // Ardent, Mikael's, Moonstone
  is('tank', [3190, 3222], true); // Locket, Mikael's on Leona
  ok(kindOf(st, []) === null && kindOf(st, [3006]) === null, 'no items: no kind');

  const style = (kind, core, main = false) => ({ id: kind, kind, core, main, games: 9000, share: main ? 60 : 20, winRate: 53, delta: 0, low: false, sets: [] });
  const shaco = [style('lethality', [3142, 6676, 3814], true), style('burn', [2503, 6653, 4005])];
  const rank = (allies, enemies, lang = 'en', styles = shaco, champ = 'Shaco') => scoreStyles({ st, champ, styles, allies, enemies, lang });
  const AD = ['Riven', 'Zed', 'Jinx', 'Leona'];
  const AP = ['Mordekaiser', 'Ahri', 'Karthus', 'Leona'];
  const tanky = ['Malphite', 'Rammus', 'Ahri', 'Caitlyn', 'Braum'];
  const soft = ['Teemo', 'Nidalee', 'Lux', 'Jinx', 'Soraka'];
  for (const lang of ['en', 'ro']) {
    const a = rank(AD, tanky, lang);
    ok(a[0].id === 'burn' && a[0].verdict === 'best', `an all-physical team against tanks wants the AP build (${lang})`);
    ok(a[0].reasons.some((r) => r.good && r.text.includes('Riven')) && a[0].reasons.some((r) => r.good && r.text.includes('Malphite')), `the reasons name both teams (${lang})`);
    ok(a[1].reasons.some((r) => !r.good && r.text.includes('Malphite')), `lethality is told about the tanks (${lang})`);
    ok(!/undefined|NaN|null/.test(JSON.stringify([a, rank(AP, soft, lang)].flat().map((s) => [s.name, s.reasons]))), `no broken text (${lang})`);
  }
  ok(rank(AP, soft)[0].id === 'lethality', 'an all-magic team against soft targets wants the physical build');
  const none = rank([], []);
  ok(none[0].main && none.every((s) => s.verdict === null && !s.reasons.length), 'no teams known: the main build first, no verdicts');
  ok(rank([], ['Darius']).every((s) => s.verdict !== 'best'), 'nothing to tell them apart: no best build');
  const malph = [style('tank', [3068, 3110, 3075], true), style('ap', [3118, 4646, 4645])];
  ok(rank(['Kindred', 'Zoe', 'Ezreal', 'Lux'], ['Darius', 'Vi', 'Zed', 'Draven', 'Pyke'], 'en', malph, 'Malphite')[0].id === 'tank', 'a team without a front line wants the tank');
  ok(rank(['Ornn', 'Sejuani', 'Ezreal', 'Leona'], soft, 'en', malph, 'Malphite')[0].id === 'ap', 'a team with three tanks wants damage');
}

// ---------------------------------------------------------------- champion select lanes
async function unitChampSelectLanes(st) {
  console.log('• champion select lanes');
  const shares = (await getTierList([...TIERS]).catch(() => null))?.champRoleShares || {};
  ok(Object.keys(shares).length > 100, 'role shares available for most champions');
  const key = (id) => st.champions.find((c) => c.id === id)?.key;
  const read = (enemies, mine = [{ id: 'Ahri', pos: '' }]) => champSelectFromSession({
    localPlayerCellId: 0,
    myTeam: mine.map((m, i) => ({ cellId: i, championId: key(m.id), assignedPosition: m.pos, spell1Id: m.smite ? 11 : 4, spell2Id: 14 })),
    theirTeam: enemies.map((id, i) => ({ cellId: 5 + i, championId: key(id), assignedPosition: '' })),
  }, st, shares);
  const lanes = (r) => Object.fromEntries(r.enemies.map((e) => [e.champion, e.role]));
  // enemies arrive in pick order; every lane must be used once and the obvious lanes respected
  const a = lanes(read(['Senna', 'Yasuo', 'Ezreal', 'LeeSin', 'Ornn']));
  ok(a.Senna === 'support' && a.Ezreal === 'adc' && a.LeeSin === 'jungle' && a.Ornn === 'top' && a.Yasuo === 'mid', `Senna/Ezreal comp: ${JSON.stringify(a)}`);
  const b = lanes(read(['Thresh', 'Jinx', 'Graves', 'Syndra', 'Darius']));
  ok(b.Thresh === 'support' && b.Jinx === 'adc' && b.Graves === 'jungle' && b.Syndra === 'mid' && b.Darius === 'top', `standard comp: ${JSON.stringify(b)}`);
  ok(new Set(Object.values(lanes(read(['Swain', 'Pantheon', 'Sett', 'Seraphine', 'Brand'])))).size === 5, 'flex comp uses each lane once');
  // the client's assigned position and Smite win over statistics
  const c = read([], [{ id: 'Ahri', pos: 'utility' }, { id: 'Garen', pos: '', smite: true }]);
  ok(c.me.role === 'support' && c.me.roleSource === 'client', 'assigned position is kept');
  ok(c.allies[0].role === 'jungle', 'Smite means jungle');
}

// ---------------------------------------------------------------- API edge cases
async function apiEdges() {
  console.log('• API edge cases');
  const cases = [
    ['/%', 400], ['/%E0%A4%A', 400], ['/..%2fserver.js', 403], ['/api/build?champ=', 400], ['/api/build?champ=Foo', 404],
    ['/api/champion?id=../../x', 404], ['/api/matchups?champ=Ahri', 400], ['/api/build?champ=Ahri&tiers=constructor&role=__proto__&fast=1', 200],
    ['/api/matchplan', 200], ['/api/matchplan?allies=top:Foo,__proto__:Ahri,mid:Ahri&enemies=mid:Zed,constructor:Vi&fast=1', 200],
    ['/api/build?champ=Varus&role=adc&fast=1&style=nope&allies=Foo,__proto__,Garen,Garen,Varus', 200],
    ['/api/tierlist?tiers=toString', 200], ['/api/build?champ=Ahri&fast=1&enemies=' + Array(40).fill('Zed').join(','), 200],
  ];
  for (const [path, want] of cases) {
    const r = await get(path);
    ok(r.status === want, `${path.slice(0, 60)} -> ${r.status} (want ${want})`);
  }
  const post = await get('/api/update', { method: 'POST' });
  ok(post.status === 403, 'POST without header is refused');
  ok((await get('/api/lite?on=1', { method: 'POST' })).status === 403 && (await get('/api/lite?on=1')).status === 405, 'light mode only changes from the app');
  // fetch() won't send a custom Host header, so use the raw http module
  const evil = await new Promise((resolve) => {
    const u = new URL(BASE);
    http.get({ host: u.hostname, port: u.port, path: '/api/status', headers: { Host: 'evil.example' } }, (r) => { r.resume(); resolve(r.statusCode); }).on('error', () => resolve(0));
  });
  ok(evil === 421, `foreign Host header is refused (${evil})`);
}

// ---------------------------------------------------------------- champion sweep
async function sweep(st) {
  const selections = FULL ? ['', 'iron,bronze,silver', 'gold,platinum,emerald', 'master,grandmaster,challenger', 'diamond'] : ['', 'gold,platinum'];
  const champs = FULL ? st.champions : st.champions.filter((_, i) => i % 7 === 0);
  console.log(`• build sweep: ${champs.length} champions x ${selections.length} rank selections`);
  const t0 = Date.now();
  let n = 0;
  await pool(champs.flatMap((c, i) => selections.map((sel, j) => [c, sel, (i + j) % 2 ? 'ro' : 'en'])), 4, async ([c, sel, lang]) => {
    const r = await get(`/api/build?champ=${c.id}&tiers=${sel}&lang=${lang}&fast=1&cl=0&enemies=top:Darius,jungle:Vi,mid:Syndra,adc:Caitlyn,support:Lulu`);
    n++;
    if (r.status !== 200) return ok(false, `${c.id} [${sel}] HTTP ${r.status} ${r.body?.error || ''}`);
    const b = r.body;
    const count = b.items.length + (b.boots ? 1 : 0);
    ok(count === 6 || (count === 5 && !b.boots), `${c.id} [${sel}] build has ${count} items`);
    ok(new Set(b.items).size === b.items.length, `${c.id} duplicate items`);
    ok(b.items.every((id) => st.items[id]), `${c.id} unknown item id`);
    ok(b.games > 0 && b.winRate > 30 && b.winRate < 70, `${c.id} sane win rate ${b.winRate}`);
    ok(b.runes?.perks?.length === 6, `${c.id} 6 runes`);
    ok(b.skills?.order?.length >= 15, `${c.id} skill order`);
    ok(b.tips?.general?.length > 0, `${c.id} tips`);
    ok(b.changes.every((x) => x.from !== x.to && b.items.includes(x.to)), `${c.id} swap replaces an item with itself`);
    ok(!b.changes.some((x) => b.items.filter((i) => i === x.to).length > 1), `${c.id} swap duplicates an item`);
  });
  // every other way to build a champion is a full page of its own
  let alts = 0;
  await pool(champs, 4, async (c) => {
    const q = `/api/build?champ=${c.id}&fast=1&cl=0&allies=Garen,Jinx&enemies=top:Darius,jungle:Vi,mid:Syndra,adc:Caitlyn,support:Lulu`;
    const main = (await get(q)).body;
    ok(main?.styles?.length >= 1 && main.styles.filter((s) => s.main).length === 1, `${c.id} has one main way to build`);
    ok(new Set(main.styles.map((s) => s.id)).size === main.styles.length, `${c.id} style ids are unique`);
    ok((await get(`${q}&style=nope`)).body.style === main.style, `${c.id} an unknown style falls back to the main build`);
    for (const s of main.styles.filter((x) => !x.main)) {
      const b = (await get(`${q}&style=${s.id}`)).body;
      alts++;
      ok(b.style === s.id && s.core.every((id) => b.metaItems.includes(id)), `${c.id} ${s.id}: the page shows its core`);
      ok(b.items.length + (b.boots ? 1 : 0) >= (b.boots ? 6 : 5) && new Set(b.items).size === b.items.length, `${c.id} ${s.id}: full build, no duplicates`);
      ok(b.runes?.perks?.length === 6, `${c.id} ${s.id}: 6 runes`);
    }
  });
  console.log(`  ${alts} other ways to build`);
  console.log(`  ${n} builds in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  for (const sel of ['', 'gold', 'master,grandmaster,challenger']) {
    const r = await get(`/api/tierlist?tiers=${sel}`);
    ok(r.status === 200 && Object.values(r.body.roles).every((l) => l.length >= 10), `tier list [${sel}]`);
  }
}

// ---------------------------------------------------------------- unit: buffs and nerfs in the patch notes
function unitPatchKinds() {
  console.log('• patch notes: buff / nerf / adjustment');
  const kind = (lines, title = 'Q', item = false) => changeKind({ groups: [{ title, lines: lines.map(([label, from, to]) => ({ label, from, to })) }] }, item);
  const is = (want, got, what) => ok(got === want, `${what}: expected ${want}, got ${got}`);
  is('buff', kind([['Damage', '80 / 120 (+80% AP)', '80 / 125 (+100% AP)']]), 'damage up');
  is('nerf', kind([['Damage', '20 / 40 (+70% AD)', '20 / 40 (+60% AD)']]), 'ratio down');
  is('buff', kind([['On-Hit Damage', '30 / 65 (+60% AP)', '30 / 65 (+60% AP) (+30% bonus AD)']]), 'new ratio');
  is('buff', kind([['Damage', '120 / 200 (+35% AP)', '(+40% AP)']]), 'unchanged base left out');
  is('nerf', kind([['Cooldown', '15', '17 / 16 / 15']]), 'cooldown up');
  is('buff', kind([['Cooldown Refund', '10%', '20%']]), 'cooldown refund up');
  is('buff', kind([['Mana', '45 / 50 / 55', '45']], 'W - Path Maker'), 'ability mana cost down');
  is('buff', kind([['Mana', '480 + 23.5 / Level', '420 + 40 / Level']], 'Base Stats'), 'mana growth up');
  is('buff', kind([['Mana', '300', '400']], '', true), 'item mana up');
  is('nerf', kind([['Total Cost', '2800', '2900']], '', true), 'item price up');
  is('adjust', kind([['Shield', '75 / 115 + 50% AP', '75 / 110 + 60% AP']]), 'base down, ratio up');
  is('adjust', kind([['Damage', '10', '20'], ['Cooldown', '5', '6']]), 'one buff, one nerf');
  is('adjust', changeKind({ groups: [{ title: 'Q', lines: [{ text: 'Bug Fix: something' }] }] }), 'text only');
  const notes = parseNotes(`<h2 id="patch-champions">x</h2><div class="patch-change-block"><img src="/img/champion/Gnar.png"><h3>Gnar</h3><h4>Q - Boomerang Throw</h4><p>/ Boulder Toss</p><ul><li>Damage: 5 ⇒ 6</li></ul></div>
    <h2 id="patch-items">x</h2><div class="patch-change-block"><h3>Iceborn Gauntlet</h3><ul><li>Ability Haste: 15 ⇒ 20</li></ul></div>`);
  ok(notes.champions.Gnar?.groups[0]?.title === 'Q - Boomerang Throw / Boulder Toss', 'ability heading with a second line is read');
  ok(notes.champions.Gnar?.kind === 'buff' && notes.items['Iceborn Gauntlet']?.kind === 'buff', 'item change without a heading is read');
}

// ---------------------------------------------------------------- unit: Kayn's form decides whether he heals
function unitKaynForm(st) {
  console.log('• Kayn forms');
  const team = ['Mordekaiser', 'Kayn', 'Velkoz', 'Jinx', 'Lux'];
  const a = (form) => analyseTeam(st, team, {}, form ? { Kayn: form } : {});
  ok(a().heal.includes('Kayn'), 'no form yet: Kayn counts as healing');
  ok(a('red').heal.includes('Kayn') && !a('red').burst.includes('Kayn'), 'red Kayn heals and is no assassin');
  ok(!a('blue').heal.includes('Kayn') && a('blue').burst.includes('Kayn'), 'blue Kayn is an assassin without healing');
  ok(analyseTeam(st, ['Kayn', 'Soraka'], {}, { Kayn: 'blue' }).heal.join() === 'Soraka', 'other healers still count');
}

// ---------------------------------------------------------------- unit: coaching says what happened, and varies
function unitCoach(st) {
  console.log('• coaching');
  const ids = ['Udyr', 'Garen', 'Ahri', 'Jinx', 'Thresh', 'LeeSin', 'Darius', 'Zed', 'Caitlyn', 'Soraka'];
  const pos = ['jungle', 'top', 'mid', 'adc', 'support'];
  const ev = (t, victim, killer, assists = []) => ({ t, victim, killer, assists, x: 11000, y: 11000 });
  const game = (deaths, win = false) => {
    const players = ids.map((id, i) => ({ id: i + 1, team: i < 5 ? 100 : 200, puuid: `p${i + 1}`, name: id, champKey: st.champions.find((c) => c.id === id).key, spells: i % 5 === 0 ? [11, 4] : [4, 14], lane: null, role: null, win: i < 5 ? win : !win, k: deaths.filter((d) => d.killer === i + 1).length, d: deaths.filter((d) => d.victim === i + 1).length, a: 0, dmg: 15000, taken: 20000, mitigated: 9000, gold: 11000, cs: 150, vision: 20, pinks: 0, obj: 8000, cc: 10, heal: 4000, items: [] }));
    const at = Object.fromEntries(players.map((p) => [p.id, [70, 5000, 5000, 9]]));
    return { gameId: 1, created: 1, duration: 1800, queueId: 420, mapId: 11, players, timeline: { m10: at, m15: at, m20: at, deaths } };
  };
  const roles = Object.fromEntries(ids.map((id, i) => [id, [pos[i % 5]]]));
  const darius = [ev(400, 1, 7), ev(700, 1, 7), ev(1500, 1, 7), ev(1100, 8, 1)];
  for (const lang of ['en', 'ro']) {
    const c = summarize(game(darius), 'p1', st, roles, lang).coach;
    const m = c.moments.find((x) => x.topic === 'nemesis');
    ok(m?.text.includes('Darius') && m.text.includes('6:40') && m.text.includes('25:00'), `names the killer and the times (${lang}): ${m?.text}`);
    ok(m?.ev.join() === '400,700,1500' && c.goal, `points at those deaths and gives a goal (${lang})`);
    ok(!JSON.stringify(c).match(/undefined|NaN|null gold/), `no broken text (${lang})`);
  }
  // the same game over and over: the topics have to rotate
  const history = [];
  const leads = [];
  for (let i = 0; i < 6; i++) {
    const s = summarize(game([ev(300, 1, 7), ev(420, 1, 7), ev(540, 1, 7, [8, 9]), ev(1500, 1, 7, [8, 9]), ev(1770, 1, 7, [6, 8])]), 'p1', st, roles, 'en', history);
    history.push(s.memory);
    leads.push(s.coach.moments[0].topic);
  }
  ok(new Set(leads).size >= 3, `repeated games get different coaching (${leads.join(', ')})`);
  const calm = summarize(game([]), 'p1', st, roles, 'en').coach;
  ok(Array.isArray(calm.moments) && calm.events.length === 0, 'a game without kills does not break');
  const noTimeline = game([]);
  noTimeline.timeline = null;
  ok(summarize(noTimeline, 'p1', st, roles, 'en').coach.events.length === 0, 'a game without a timeline does not break');
  ok(patterns([], st).length === 0 && patterns(history, st).some((p) => p.champ === 'Darius'), 'patterns need enough games');
}

// ---------------------------------------------------------------- unit: lane plans
async function unitMatchPlans(st) {
  console.log('• lane matchups');
  const ids = new Set(st.champions.map((c) => c.id));
  ok(knownChampions().every((id) => ids.has(id)), 'every champion in the lane notes exists');
  const missing = [...ids].filter((id) => !laneFacts(id));
  if (missing.length) console.log(`  (no lane notes yet for: ${missing.join(', ')})`); // a new champion is not a failure
  const tokens = (t) => [...t.matchAll(/\{[^}]*\}/g)].map((m) => m[0]);
  for (const id of knownChampions()) {
    const f = laneFacts(id);
    const all = [f.as.en, f.as.ro, f.vs.en, f.vs.ro];
    ok(f.early >= 1 && f.early <= 5 && f.late >= 1 && f.late <= 5 && all.every((t) => t?.length > 20), `${id}: complete lane notes`);
    ok(all.flatMap(tokens).every((t) => /^\{[PQWER](:cd)?\}$/.test(t)), `${id}: ability tokens`);
    for (const k of ['as', 'vs']) ok(tokens(f[k].en).sort().join() === tokens(f[k].ro).sort().join(), `${id}: EN and RO (${k}) name the same abilities`);
  }
  const allies = { top: 'Garen', jungle: 'LeeSin', mid: 'Yasuo', adc: 'Jinx', support: 'Thresh' };
  const enemies = { top: 'Darius', jungle: 'Nunu', mid: 'Syndra', adc: 'Draven', support: 'Morgana' };
  for (const lang of ['en', 'ro']) {
    const details = Object.fromEntries(await Promise.all([...Object.values(allies), ...Object.values(enemies)].map(async (id) => [id, await championDetail(id, lang)])));
    const p = planLanes({ st, allies, enemies, details, lang, matchups: { mid: { list: [{ champion: 'Syndra', winRate: 49.2, games: 4000 }] } } });
    ok(p.lanes.length === 5 && p.lanes.every((l) => l.verdict && l.points.some((x) => x.kind === 'as') && l.points.some((x) => x.kind === 'vs')), `five full plans (${lang})`);
    ok(new Set(p.lanes.map((l) => l.verdict)).size === 5, `every lane gets its own verdict (${lang})`);
    ok(!/undefined|NaN|null|:cd|\? s/.test(p.lanes.flatMap((l) => [l.verdict, ...l.points.map((x) => x.text)]).join(' ')), `no broken text (${lang})`);
    const mid = p.lanes.find((l) => l.role === 'mid');
    ok(mid.winRate === 49.2 && mid.points.some((x) => x.kind === 'edge' && x.text.includes('{Yasuo.W}') && x.text.includes('{Syndra.R}')), `Wind Wall is kept for Syndra's ultimate (${lang})`);
    ok(p.lanes.find((l) => l.role === 'jungle').points.some((x) => x.kind === 'gank'), `the jungler gets a first gank (${lang})`);
    ok(p.abilities.Yasuo?.W?.image, `mentioned abilities come with their icon (${lang})`);
    const half = planLanes({ st, allies: { top: 'Garen' }, enemies: { mid: 'Syndra' }, details, lang });
    ok(half.lanes[0].points.length === 1 && !half.lanes[0].verdict && half.lanes[2].points[0].kind === 'vs' && !half.lanes[4].points.length, `half-known lanes (${lang})`);
  }
  const unknown = { ...st, champions: [...st.champions, { id: 'Newbie', name: 'Newbie', range: 125 }] };
  const n = planLanes({ st: unknown, allies: { top: 'Newbie', support: 'Newbie' }, enemies: { top: 'Darius', adc: 'Jinx' }, details: {}, lang: 'en' });
  ok(n.lanes[0].ally === 'Newbie' && !n.lanes[0].verdict, 'a champion without notes gets no invented verdict');
}

const st = await loadStatic();
if (!st) {
  console.log('No game data yet - start the server once first.');
  process.exit(1);
}
await unitInsights(st);
await unitChampSelectLanes(st);
unitItems(st);
unitStyles(st);
unitSelfUpdate();
unitPatchKinds();
unitKaynForm(st);
unitCoach(st);
await unitMatchPlans(st);
try {
  await get('/api/status');
} catch {
  console.log(`Server not reachable at ${BASE} - start it with npm start.`);
  process.exit(1);
}
await apiEdges();
await sweep(st);
console.log(`\n${failed ? '✗' : '✓'} ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
