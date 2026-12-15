// A short plan for each of the five lanes: who has the upper hand and when, how your side plays it, what
// to respect, and what is special about exactly this pair. Text holds ability tokens ("{Ahri.E}") that
// the page draws as icons; cooldowns are written in from the current patch.
import { laneFacts } from './matchdb.js';
import { AUTOS } from './champdb.js';
import { LANES } from './roles.js';

const LOW_SAMPLE = 500; // under this a win rate moves by 2 points or more on luck alone
const MIN_GAMES = 30;
// healing that decides a lane, a shorter list than the team-wide one in champdb.js
const LANE_HEAL = new Set(['Aatrox', 'Briar', 'DrMundo', 'Vladimir', 'Warwick', 'Swain', 'Olaf', 'Fiora', 'Illaoi', 'Nasus', 'Sylas', 'Trundle', 'Volibear', 'Zaahen']);

// Who is stronger when. a: your champion, b: theirs. One wording per kind of lane, so five open plans
// don't read like the same paragraph.
const VERDICT = {
  en: {
    solo: {
      ahead: (a, b) => `${a} is stronger than ${b} from the first levels. Push, take the good trades and turn them into plates.`,
      clock: (a, b) => `Time works for ${b}. ${a} has to act early: look for the kill before the first items, then use the lead on plates.`,
      scale: (a, b) => `Time works for ${a}. Give up minions before health: an even lane against ${b} is already a good result.`,
      behind: (a, b) => `${b} has the upper hand over ${a}. Keep the wave near your tower, farm, and fight when your jungler is there.`,
      even: (a, b) => `${a} and ${b} are equally strong, so cooldowns decide. Trade right after a key ability misses.`,
    },
    jungle: {
      ahead: (a, b) => `${a} wins duels against ${b}. Invade after your first clear and take the crab on the side with priority.`,
      clock: (a, b) => `${b} outscales ${a}. Gank often before the second item and trade every lead for a dragon or plates.`,
      scale: (a, b) => `${a} gets stronger than ${b} later. Clear fully, skip the early duels and answer ganks on the other side of the map.`,
      behind: (a, b) => `${b} is stronger in a duel than ${a}. Ward your own buffs, take camps on the far side and fight near your laners.`,
      even: (a, b) => `${a} and ${b} are even. The lane with priority decides the crab, so check your lanes before you walk to the river.`,
    },
    adc: {
      ahead: (a, b) => `${a} beat ${b} in lane. Take the push, reach level 2 first and keep them away from minions.`,
      clock: (a, b) => `${b} scale better than ${a}. Force the lane: win level 2, then take the first tower early.`,
      scale: (a, b) => `${a} outscale ${b}. Let the wave come to your tower, stay healthy and wait for two items.`,
      behind: (a, b) => `${b} are stronger in lane than ${a}. Farm near your tower and fight only after their main ability is gone.`,
      even: (a, b) => `${a} and ${b} are even. The first pair to hit level 2 gets the trade: that is the first wave plus three melee minions.`,
    },
    support: {
      ahead: (a, b) => `${a} controls this lane against ${b}. Stand forward, hold the brush and start the fight at level 2.`,
      clock: (a, b) => `${b} is worth more later than ${a}. Make things happen now: engage early and roam to mid after a push.`,
      scale: (a, b) => `${a} is worth more later than ${b}. Keep your carry alive, ward the river and avoid level 2 fights.`,
      behind: (a, b) => `${b} sets the pace against ${a}. Stay level with your carry and answer their engage instead of starting one.`,
      even: (a, b) => `${a} and ${b} are even. Brush control decides who starts, so place the first ward there.`,
    },
  },
  ro: {
    solo: {
      ahead: (a, b) => `${a} e mai puternic decat ${b} din primele niveluri. Impinge, ia trade-urile bune si transforma-le in plates.`,
      clock: (a, b) => `Timpul lucreaza pentru ${b}. ${a} trebuie sa joace devreme: cauta kill-ul inainte de primele iteme, apoi ia plates.`,
      scale: (a, b) => `Timpul lucreaza pentru ${a}. Renunta la minioni, nu la HP: o linie egala cu ${b} e deja un rezultat bun.`,
      behind: (a, b) => `${b} are avantaj fata de ${a}. Tine wave-ul langa turnul tau, farmeaza si lupta cand vine jungler-ul.`,
      even: (a, b) => `${a} si ${b} sunt la egalitate, deci decid cooldown-urile. Fa trade imediat dupa ce rateaza o abilitate importanta.`,
    },
    jungle: {
      ahead: (a, b) => `${a} castiga duelurile cu ${b}. Invadeaza dupa primul clear si ia crab-ul pe partea cu prioritate.`,
      clock: (a, b) => `${b} scaleaza mai bine decat ${a}. Fa gank des inainte de al doilea item si schimba fiecare avantaj pe dragon sau plates.`,
      scale: (a, b) => `${a} devine mai puternic decat ${b} mai tarziu. Fa clear complet, evita duelurile devreme si raspunde la gank-uri pe partea cealalta a hartii.`,
      behind: (a, b) => `${b} e mai puternic la duel decat ${a}. Pune ward la buff-urile tale, ia campurile de pe partea opusa si lupta langa coechipieri.`,
      even: (a, b) => `${a} si ${b} sunt la egalitate. Linia cu prioritate decide crab-ul, deci uita-te la linii inainte sa intri pe rau.`,
    },
    adc: {
      ahead: (a, b) => `${a} castiga linia contra ${b}. Luati push-ul, faceti primii nivelul 2 si tineti-i departe de minioni.`,
      clock: (a, b) => `${b} scaleaza mai bine decat ${a}. Fortati linia: castigati nivelul 2, apoi luati primul turn devreme.`,
      scale: (a, b) => `${a} scaleaza mai bine decat ${b}. Lasati wave-ul sa vina la turn, pastrati HP-ul si asteptati doua iteme.`,
      behind: (a, b) => `${b} sunt mai puternici pe linie decat ${a}. Farmati langa turn si luptati doar dupa ce si-au folosit abilitatea principala.`,
      even: (a, b) => `${a} si ${b} sunt la egalitate. Cine face primul nivelul 2 castiga trade-ul: primul wave plus trei minioni melee.`,
    },
    support: {
      ahead: (a, b) => `${a} controleaza linia contra ${b}. Stai in fata, tine tufisul si porneste lupta la nivelul 2.`,
      clock: (a, b) => `${b} conteaza mai mult tarziu decat ${a}. Joaca acum: intra devreme si fa roam la mid dupa un push.`,
      scale: (a, b) => `${a} conteaza mai mult tarziu decat ${b}. Tine-ti carry-ul in viata, pune ward pe rau si evita luptele la nivelul 2.`,
      behind: (a, b) => `${b} da ritmul contra ${a}. Stai la nivel cu carry-ul tau si raspunde la engage-ul lor.`,
      even: (a, b) => `${a} si ${b} sunt la egalitate. Controlul tufisului decide cine porneste, deci pune acolo primul ward.`,
    },
  },
};

const TXT = {
  en: {
    and: (a, b) => `${a} and ${b}`,
    s: (n) => `${n} s`,
    blocks: (a, b) => `${a} stops the attacks of ${b}: use it when the trade starts.`,
    blocked: (b, a) => `${b} stops the attacks of ${a}: wait until it ends before you commit.`,
    wall: (a, b) => `${a} can stop ${b}, so keep it for that.`,
    walled: (b, a, cd) => `${b} can stop ${a}: wait until it has been used, then you have ${cd}.`,
    shield: (a, b) => `${a} is your answer to ${b}. Do not spend it on anything smaller.`,
    shielded: (b, a) => `Wait for ${b} to be used before you throw ${a}.`,
    ground: (a, b) => `${a} shuts down ${b}: cast it where they want to land.`,
    grounded: (b, a) => `${b} shuts down ${a}: go in after it is gone.`,
    interrupt: (a, b) => `Keep ${a} for ${b}: it is a channel, and crowd control ends it.`,
    outrange: (a, b, dash) => `${a} has the longer range: hit every time ${b} walks up for a minion${dash ? `, and stay out of ${dash} range` : ''}.`,
    outranged: (a, b, dash) => `${b} has the longer range. ${dash ? `Trade in one go with ${dash} and leave` : `${a} has no dash to get close, so use the brush and let the wave come to you`}.`,
    theirSix: (r, a) => `Level 6 changes this lane: ${r} gives them an all-in that ${a} cannot match. Be healthy or be gone.`,
    ourSix: (r, b) => `Level 6 is your moment: ${r} is an all-in that ${b} cannot match.`,
    heal: (b) => `${b} heals a lot in long fights: buy Grievous Wounds on an early trip to base.`,
    follow: (s, sup) => `Your signal to fight is ${s}: when ${sup} lands it, hit the same target.`,
    followLate: (s, sup) => `Trade short until level 6. From then on ${s} from ${sup} is your signal to fight.`,
    noEngage: (sup) => `${sup} does not start fights, so trade short and back off together.`,
    gank: (lane, setup, target, free) => `First ganks: ${lane}. ${setup ? `${setup} holds the target` : `You bring the crowd control`}${free ? `, and ${target} has no dash to leave with` : `. Make ${target} use the dash first`}.`,
    cover: (jg, lane, ally, foe) => `Expect ${jg || 'their jungler'} ${lane}: the early levels are hardest there, with ${ally} against ${foe}. Be near for the counter-gank.`,
    lane: { top: 'top', mid: 'mid', bot: 'bot' },
  },
  ro: {
    and: (a, b) => `${a} si ${b}`,
    s: (n) => `${n} s`,
    blocks: (a, b) => `${a} opreste atacurile lui ${b}: foloseste-l cand incepe trade-ul.`,
    blocked: (b, a) => `${b} opreste atacurile lui ${a}: asteapta sa se termine inainte sa intri.`,
    wall: (a, b) => `${a} poate opri ${b}, deci pastreaza-l pentru asta.`,
    walled: (b, a, cd) => `${b} poate opri ${a}: asteapta sa fie folosit, apoi ai ${cd}.`,
    shield: (a, b) => `${a} e raspunsul tau la ${b}. Nu-l consuma pe ceva mai mic.`,
    shielded: (b, a) => `Asteapta sa fie folosit ${b} inainte sa arunci ${a}.`,
    ground: (a, b) => `${a} opreste ${b}: pune-l unde vor sa ajunga.`,
    grounded: (b, a) => `${b} opreste ${a}: intra dupa ce a fost folosit.`,
    interrupt: (a, b) => `Pastreaza ${a} pentru ${b}: e o canalizare si orice CC o opreste.`,
    outrange: (a, b, dash) => `${a} are raza mai mare: loveste de fiecare data cand ${b} vine dupa un minion${dash ? ` si stai in afara razei lui ${dash}` : ''}.`,
    outranged: (a, b, dash) => `${b} are raza mai mare. ${dash ? `Fa tot trade-ul dintr-o data cu ${dash} si pleaca` : `${a} nu are dash ca sa se apropie, deci foloseste tufisul si lasa wave-ul sa vina la tine`}.`,
    theirSix: (r, a) => `Nivelul 6 schimba linia: ${r} le da un all-in pe care ${a} nu-l poate egala. Ai HP mult sau da back.`,
    ourSix: (r, b) => `Nivelul 6 e momentul tau: ${r} e un all-in pe care ${b} nu-l poate egala.`,
    heal: (b) => `${b} se vindeca mult in luptele lungi: ia Grievous Wounds la un back devreme.`,
    follow: (s, sup) => `Semnalul tau de lupta e ${s}: cand ${sup} il nimereste, loveste aceeasi tinta.`,
    followLate: (s, sup) => `Faceti trade-uri scurte pana la 6. De atunci, ${s} de la ${sup} e semnalul tau de lupta.`,
    noEngage: (sup) => `${sup} nu porneste lupte, deci faceti trade-uri scurte si retrageti-va impreuna.`,
    gank: (lane, setup, target, free) => `Primele gank-uri: ${lane}. ${setup ? `${setup} tine tinta` : `CC-ul vine de la tine`}${free ? `, iar ${target} nu are dash ca sa scape` : `. Fa-l intai pe ${target} sa-si foloseasca dash-ul`}.`,
    cover: (jg, lane, ally, foe) => `Asteapta-te la ${jg || 'jungler-ul lor'} pe ${lane}: acolo primele niveluri sunt cele mai grele, cu ${ally} contra ${foe}. Fii aproape pentru counter-gank.`,
    lane: { top: 'top', mid: 'mid', bot: 'bot' },
  },
};

const NO_FACTS = { early: 3, late: 3, flags: {}, unknown: true };
const facts = (id) => laneFacts(id) || NO_FACTS;
const token = (id, slot) => `{${id}.${slot}}`;
// the first slot of a flag; "active" leaves out passives, which nobody can hold back for a moment
const slot = (id, flag, active = true) => (facts(id).flags[flag] || []).find((s) => !active || s !== 'P') || null;
const tk = (id, flag, active) => { const s = slot(id, flag, active); return s && token(id, s); };

function phase(a, b) {
  const early = a.early - b.early, late = a.late - b.late;
  if (late >= 1 && early < 1) return 'scale';
  if (late <= -1 && early > -1) return 'clock';
  if (early >= 1) return 'ahead';
  if (early <= -1) return 'behind';
  return 'even';
}

// What is true of exactly this pair, most useful first.
function edges(a, b, role, ctx) {
  const { L, name, cd, ranged } = ctx;
  const out = [];
  const add = (x) => x && out.push(x);
  const A = facts(a), B = facts(b);
  const ai = tk(a, 'i'), bi = tk(b, 'i');
  if (ai && tk(b, 'c')) add(L.interrupt(ai, tk(b, 'c')));
  if (tk(a, 's') && bi) add(L.shield(tk(a, 's'), bi));
  if (tk(a, 'w') && tk(b, 'p')) add(L.wall(tk(a, 'w'), tk(b, 'p')));
  if (tk(b, 'w') && tk(a, 'p')) add(L.walled(tk(b, 'w'), tk(a, 'p'), cd(b, slot(b, 'w'))));
  if (tk(a, 'b') && AUTOS.has(b)) add(L.blocks(tk(a, 'b'), name(b)));
  if (tk(b, 'b') && AUTOS.has(a)) add(L.blocked(tk(b, 'b'), name(a)));
  if (tk(b, 's') && ai) add(L.shielded(tk(b, 's'), ai));
  if (tk(a, 'g') && tk(b, 'd')) add(L.ground(tk(a, 'g'), tk(b, 'd')));
  if (tk(b, 'g') && tk(a, 'd')) add(L.grounded(tk(b, 'g'), tk(a, 'd')));
  if (role !== 'jungle' && role !== 'support') {
    if (ranged(a) && !ranged(b)) add(L.outrange(name(a), name(b), tk(b, 'd')));
    if (!ranged(a) && ranged(b)) add(L.outranged(name(a), name(b), tk(a, 'd')));
  }
  if (!A.unknown && !B.unknown && (role === 'top' || role === 'mid')) {
    if (B.flags[6] && !A.flags[6]) add(L.theirSix(token(b, 'R'), name(a)));
    if (A.flags[6] && !B.flags[6]) add(L.ourSix(token(a, 'R'), name(b)));
  }
  if (LANE_HEAL.has(b) && !/anti-heal/i.test(laneFacts(b)?.vs.en || '')) add(L.heal(name(b)));
  return out.slice(0, 2);
}

// The lanes a jungler looks at; bot counts as one lane with two champions on each side.
function ganks(allies, enemies, ctx) {
  const { L, name } = ctx;
  const lanes = [['top', ['top']], ['mid', ['mid']], ['bot', ['adc', 'support']]]
    .map(([key, roles]) => ({ key, ally: roles.map((r) => allies[r]).filter(Boolean), foe: roles.map((r) => enemies[r]).filter(Boolean) }))
    .filter((l) => l.ally.length && l.foe.length);
  if (!lanes.length) return [];
  const avg = (ids, k) => ids.reduce((s, id) => s + facts(id)[k], 0) / ids.length;
  for (const l of lanes) {
    l.target = l.foe.find((id) => !facts(id).flags.d && !facts(id).unknown) || l.foe[0];
    l.free = !facts(l.target).flags.d && !facts(l.target).unknown;
    l.setup = l.ally.find((id) => slot(id, 'i') && slot(id, 'i') !== 'R') || null; // ganks start before level 6
    l.edge = avg(l.ally, 'early') - avg(l.foe, 'early');
    l.score = (l.setup ? 1.5 : 0) + (l.free ? 1.2 : 0) + l.edge * 0.3;
  }
  const best = [...lanes].sort((a, b) => b.score - a.score)[0];
  const out = [L.gank(L.lane[best.key], best.setup && tk(best.setup, 'i'), name(best.target), best.free)];
  const weak = lanes.filter((l) => l !== best && l.edge < 0).sort((a, b) => a.edge - b.edge)[0];
  if (weak) out.push(L.cover(enemies.jungle && name(enemies.jungle), L.lane[weak.key], weak.ally.map(name).join(' + '), weak.foe.map(name).join(' + ')));
  return out;
}

/**
 * allies / enemies: { top: 'Garen', ... } (any lane may be missing)
 * details: { [id]: championDetail }   matchups: { [role]: getMatchups() of the ally in that lane }
 */
export function planLanes({ st, allies = {}, enemies = {}, details = {}, matchups = {}, lang = 'en' }) {
  const L = TXT[lang] || TXT.en;
  const V = VERDICT[lang] || VERDICT.en;
  const byId = new Map(st.champions.map((c) => [c.id, c]));
  const name = (id) => byId.get(id)?.name || id;
  const spell = (id, s) => details[id]?.spells?.find((x) => x.key === s);
  const cd = (id, s) => L.s(parseFloat(spell(id, s)?.cooldown) || '?');
  const ctx = { L, name, cd, ranged: (id) => (byId.get(id)?.range || 0) >= 300 };
  const own = (id, text) => text.replace(/\{([PQWER])(:cd)?\}/g, (_, s, c) => (c ? cd(id, s) : token(id, s)));
  const about = (id, side) => {
    const f = laneFacts(id);
    if (f) return own(id, f[side][lang] || f[side].en);
    return (side === 'as' ? details[id]?.allytips : details[id]?.enemytips)?.[0] || null; // Riot's own tip
  };

  const lanes = LANES.map((role) => {
    const a = allies[role] || null, b = enemies[role] || null;
    const points = [];
    const add = (kind, champ, text) => text && points.push({ kind, champ, text });
    let verdict = null;
    if (a && b) {
      const group = role === 'top' || role === 'mid' ? 'solo' : role;
      let fa = facts(a), fb = facts(b), na = name(a), nb = name(b);
      const sa = allies.support, sb = enemies.support;
      if (role === 'adc' && sa && sb) { // the bot lane is judged as a pair
        const pair = (x, y) => ({ early: (facts(x).early + facts(y).early) / 2, late: facts(x).late, unknown: facts(x).unknown });
        [fa, fb, na, nb] = [pair(a, sa), pair(b, sb), L.and(na, name(sa)), L.and(nb, name(sb))];
      }
      if (!fa.unknown && !fb.unknown) verdict = V[role === 'adc' && !(sa && sb) ? 'solo' : group][phase(fa, fb)](na, nb);
    }
    if (a) add('as', a, about(a, 'as'));
    if (b) add('vs', b, about(b, 'vs'));
    if (a && b && a !== b) edges(a, b, role, ctx).forEach((x) => add('edge', null, x));
    if (role === 'adc' && a) {
      const s = allies.support;
      if (s && !facts(s).unknown) add('duo', s, !slot(s, 'i') ? L.noEngage(name(s)) : slot(s, 'i') === 'R' ? L.followLate(tk(s, 'i'), name(s)) : L.follow(tk(s, 'i'), name(s)));
      if (enemies.support) add('vs', enemies.support, about(enemies.support, 'vs'));
    }
    if (role === 'support' && a && enemies.adc) add('vs', enemies.adc, about(enemies.adc, 'vs'));
    if (role === 'jungle' && a) ganks(allies, enemies, ctx).forEach((x, i) => add(i ? 'cover' : 'gank', null, x));
    const m = a && b ? matchups[role]?.list?.find((x) => x.champion === b) : null;
    return { role, ally: a, enemy: b, verdict, points, winRate: m && m.games >= MIN_GAMES ? m.winRate : null, games: m?.games || 0, lowSample: !!m && m.games < LOW_SAMPLE };
  });

  // only the abilities the text mentions
  const abilities = {};
  for (const [, id, s] of JSON.stringify(lanes).matchAll(/\{(\w+)\.([PQWER])\}/g)) {
    const d = details[id];
    const x = s === 'P' ? d?.passive : spell(id, s);
    if (x) (abilities[id] ||= {})[s] = { name: x.name, description: x.description, image: x.image, cooldown: s === 'P' ? null : x.cooldown };
  }
  return { lanes, abilities };
}
