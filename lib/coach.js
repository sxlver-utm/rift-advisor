// Coaching after a game. Every sentence is tied to something that happened in that game: who, when, where.
//  1. candidates(): everything notable the kill timeline and the stats can prove, each with a weight
//  2. coachGame(): picks the few strongest, pushing down topics the last games already talked about
//  3. patterns(): what repeats across games is said once, in its own panel
import { traits } from './champdb.js';
import { threatItems } from './counter.js';

const MAP_MID = 14800; // x + y on the river line; a smaller sum is the blue half
const PITS = [['dragon', 9866, 4414], ['baron', 5007, 10471]];
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
const sum = (a) => a.reduce((x, y) => x + y, 0);
const mean = (a) => (a.length ? sum(a) / a.length : 0);

// Kills, deaths and assists of one player, with the champions involved.
export function eventsFor(game, me, ps) {
  const champ = (id) => ps.find((p) => p.id === id)?.champ || null;
  const all = game.timeline?.deaths || [];
  const out = [];
  for (const e of all) {
    const type = e.victim === me.id ? 'death' : e.killer === me.id ? 'kill' : e.assists.includes(me.id) ? 'assist' : null;
    if (!type) continue;
    const foe = type === 'death' ? champ(e.killer) : champ(e.victim); // null: executed by a tower, minions or monsters
    const deep = e.x == null ? null : (me.team === 100 ? e.x + e.y : 2 * MAP_MID - e.x - e.y) > MAP_MID + 1200;
    const pit = e.x == null ? null : PITS.find(([, x, y]) => Math.hypot(e.x - x, e.y - y) < 1700)?.[0] || null;
    // nobody else of my team died or got a kill around it: I was on my own
    const mates = new Set(ps.filter((p) => p.team === me.team && p.id !== me.id).map((p) => p.id));
    const alone = !all.some((o) => o !== e && Math.abs(o.t - e.t) <= 15 && (mates.has(o.victim) || mates.has(o.killer) || o.assists.some((a) => mates.has(a))));
    out.push({ type, t: e.t, x: e.x, y: e.y, foe, with: e.assists.filter((a) => a !== me.id).map(champ).filter(Boolean), n: type === 'death' ? (foe ? 1 : 0) + e.assists.length : 1, deep, pit, alone });
  }
  return out;
}

function most(list, key) {
  const by = new Map();
  for (const x of list) if (x[key]) by.set(x[key], [...(by.get(x[key]) || []), x]);
  return [...by.entries()].sort((a, b) => b[1].length - a[1].length)[0] || [null, []];
}

// Every notable fact about the game. family: facts about the same thing, only one of them is used.
function candidates(c) {
  const { game, me, opp, ps, teams, mins, st, lang, history, events } = c;
  const ro = lang === 'ro';
  const say = (en, rox) => (ro ? rox : en);
  const num = (n) => Math.round(n).toLocaleString(ro ? 'ro-RO' : 'en-US');
  const name = (id) => st.champions.find((x) => x.id === id)?.name || id;
  const times = (l) => l.map((e) => clock(e.t)).join(', ');
  const x = (n) => (n === 1 ? say('once', 'o data') : n === 2 ? say('twice', 'de doua ori') : say(`${n} times`, `de ${n} ori`));
  const X = (n) => x(n)[0].toUpperCase() + x(n).slice(1);
  // "3 of your 5 deaths", "all 4 deaths"
  const part = (n, all, what, whatRo) => (n === all ? say(`all ${n} of your ${what}`, `toate cele ${n} ${whatRo}`) : say(`${n} of your ${all} ${what}`, `${n} din cele ${all} ${whatRo}`));
  const Part = (...a) => part(...a)[0].toUpperCase() + part(...a).slice(1);
  const out = [];
  const add = (tone, topic, family, weight, head, text, goal = null, ev = []) => out.push({ tone, topic, family, weight, head, text, goal, ev: ev.map((e) => e.t) });

  const jungle = me.pos === 'jungle';
  const deaths = events.filter((e) => e.type === 'death');
  const kills = events.filter((e) => e.type === 'kill');
  const tl = game.timeline;
  const at = (min, p, i) => (mins >= min ? tl?.[`m${min}`]?.[p.id]?.[i] ?? null : null);
  const gap = (min) => (opp && at(min, me, 1) != null && at(min, opp, 1) != null ? at(min, me, 1) - at(min, opp, 1) : null);
  const teamGap = (min) => (mins >= min && tl?.[`m${min}`] ? sum(ps.map((p) => (at(min, p, 1) || 0) * (p.team === me.team ? 1 : -1))) : null);
  const foe = opp ? name(opp.champ) : '';

  // ---- deaths: who
  const [killer, byKiller] = most(deaths, 'foe');
  if (byKiller.length >= 3 && byKiller.length / deaths.length >= 0.4) {
    const k = name(killer), n = byKiller.length;
    add('bad', 'nemesis', 'who', 55 + n * 8,
      say(`${k} killed you ${n} times`, `${k} te-a omorat de ${n} ori`),
      say(`${k} got ${part(n, deaths.length, 'deaths')}: ${times(byKiller)}.`, `${k} te-a omorat in ${part(n, deaths.length, '', 'morti ale tale')}: ${times(byKiller)}.`),
      say(`Once an enemy has killed you twice, as ${k} did by ${clock(byKiller[1].t)}, fight them only with a teammate in range.`, `Dupa ce un inamic te omoara de doua ori, cum a facut ${k} pana la ${clock(byKiller[1].t)}, lupta cu el doar langa un coechipier.`), byKiller);
  }
  const duels = deaths.filter((e) => e.foe && e.n === 1);
  if (duels.length >= 2) {
    const who = [...new Set(duels.map((e) => name(e.foe)))].join(', ');
    add('bad', 'duels', 'who', 38 + duels.length * 8,
      say(`${duels.length} lost 1v1s`, `${duels.length} lupte 1v1 pierdute`),
      say(`You lost ${duels.length} fights one against one (${who}): ${times(duels)}.`, `Ai pierdut ${duels.length} lupte unu la unu (${who}): ${times(duels)}.`),
      say('Before a 1v1, compare levels and items on the scoreboard. If either is behind, keep farming.', 'Inainte de un 1v1, compara nivelul si itemele in tabela. Daca esti in urma la unul din ele, farmeaza mai departe.'), duels);
  }
  // ---- deaths: how
  const gang = deaths.filter((e) => e.n >= 3);
  if (gang.length >= 2 && gang.length / deaths.length >= 0.4) add('bad', 'outnumbered', 'how', 36 + gang.length * 8,
    say(`${gang.length} deaths to three or more enemies`, `${gang.length} morti contra trei sau mai multi`),
    say(`In ${part(gang.length, deaths.length, 'deaths')} at least three enemies were on you: ${times(gang)}.`, `La ${part(gang.length, deaths.length, '', 'morti')} au fost cel putin trei inamici pe tine: ${times(gang)}.`),
    say('Count the enemies on the minimap before you go in. With three missing, wait for your team.', 'Numara inamicii de pe minimap inainte sa intri. Daca lipsesc trei, asteapta-ti echipa.'), gang);
  const caught = deaths.filter((e) => e.alone && e.n >= 2);
  if (caught.length >= 2) add('bad', 'caught', 'how', 40 + caught.length * 8,
    say(`Caught alone ${x(caught.length)}`, `Fara ajutor ${x(caught.length)}`),
    say(`${X(caught.length)}, two or more enemies killed you with no teammate in the fight: ${times(caught)}.`, `${X(caught.length)} te-au omorat doi sau mai multi inamici, fara niciun coechipier in lupta: ${times(caught)}.`),
    say('Enter the enemy side of the map only when you can see at least three enemies somewhere else.', 'Intra in partea lor de harta doar cand vezi cel putin trei inamici in alta parte.'), caught);
  const deep = deaths.filter((e) => e.deep);
  if (deep.length >= 3 && deep.length / deaths.length >= 0.6) add('bad', 'deep', 'how', 34 + deep.length * 7,
    say(`${deep.length} deaths on the enemy half`, `${deep.length} morti in jumatatea lor`),
    say(`${Part(deep.length, deaths.length, 'deaths')} were on the enemy half of the map: ${times(deep)}.`, `${Part(deep.length, deaths.length, '', 'morti')} au fost in jumatatea lor de harta: ${times(deep)}.`),
    say('After you win a fight on their side, take one thing (a tower, a camp or a ward) and leave.', 'Dupa o lupta castigata in partea lor, ia un singur lucru (un turn, o tabara sau un ward) si pleaca.'), deep);
  for (const pit of ['dragon', 'baron']) {
    const there = deaths.filter((e) => e.pit === pit);
    const P = pit === 'dragon' ? say('dragon', 'dragon') : say('Baron', 'Baron');
    if (there.length >= 2) add('bad', `pit-${pit}`, 'how', 40 + there.length * 9,
      say(`${there.length} deaths around ${P}`, `${there.length} morti langa ${P}`),
      say(`You died ${x(there.length)} around the ${P} pit: ${times(there)}.`, `Ai murit ${x(there.length)} langa groapa de la ${P}: ${times(there)}.`),
      say(`Get to ${P} 40 seconds early and place a ward, so the enemy has to walk into you.`, `Ajungi la ${P} cu 40 de secunde mai devreme si pui un ward, ca inamicii sa vina ei spre tine.`), there);
  }
  // ---- deaths: when
  let streak = [];
  for (let i = 0; i < deaths.length; i++) {
    const run = deaths.filter((e) => e.t >= deaths[i].t && e.t <= deaths[i].t + 300);
    if (run.length > streak.length) streak = run;
  }
  if (streak.length >= 3) add('bad', 'streak', 'when', 44 + streak.length * 8,
    say(`${streak.length} deaths in ${Math.ceil((streak.at(-1).t - streak[0].t) / 60)} minutes`, `${streak.length} morti in ${Math.ceil((streak.at(-1).t - streak[0].t) / 60)} minute`),
    say(`You died ${streak.length} times between ${clock(streak[0].t)} and ${clock(streak.at(-1).t)}.`, `Ai murit de ${streak.length} ori intre ${clock(streak[0].t)} si ${clock(streak.at(-1).t)}.`),
    jungle ? say('After two quick deaths, do a full clear before the next fight.', 'Dupa doua morti rapide, fa un clear complet inainte de urmatoarea lupta.') : say('After two quick deaths, farm two waves before the next fight.', 'Dupa doua morti rapide, farmeaza doua wave-uri inainte de urmatoarea lupta.'), streak);
  const early = deaths.filter((e) => e.t < 600);
  if (early.length >= 2) add('bad', 'early', 'when', 40 + early.length * 8,
    say(`${early.length} deaths before 10 minutes`, `${early.length} morti inainte de minutul 10`),
    say(`You died ${x(early.length)} before 10:00 (${early.map((e) => `${clock(e.t)}${e.foe ? ` ${name(e.foe)}` : ''}`).join(', ')}).`, `Ai murit ${x(early.length)} inainte de 10:00 (${early.map((e) => `${clock(e.t)}${e.foe ? ` ${name(e.foe)}` : ''}`).join(', ')}).`),
    jungle ? say('Finish your first full clear before you look for a fight.', 'Termina primul clear complet inainte sa cauti o lupta.') : say('Until your first item, trade only with your wave behind you.', 'Pana la primul item, fa trade doar cu wave-ul tau in spate.'), early);
  const last = deaths.at(-1);
  const left = last ? Math.round(game.duration - last.t) : null;
  if (!me.win && last && mins >= 25 && left <= 75) add('bad', 'final', 'when', 52,
    say(`Died at ${clock(last.t)}, lost ${left} seconds later`, `Mort la ${clock(last.t)}, pierdut dupa ${left} ${left < 20 ? '' : 'de '}secunde`),
    say(`You died at ${clock(last.t)}${last.foe ? ` to ${name(last.foe)}` : ''} and the game was over ${left} seconds later.`, `Ai murit la ${clock(last.t)}${last.foe ? ` la ${name(last.foe)}` : ''}, iar meciul s-a terminat dupa ${left} ${left < 20 ? '' : 'de '}secunde.`),
    say('After 25 minutes one death can cost the game: stay within reach of your team until the next objective.', 'Dupa minutul 25 o moarte poate costa meciul: ramai aproape de echipa pana la urmatorul obiectiv.'), [last]);

  // ---- gold against the same role
  const g10 = gap(10), g15 = gap(15), g20 = gap(20);
  const lv = opp && at(15, me, 3) != null ? at(15, me, 3) - at(15, opp, 3) : 0;
  const levels = (n) => (n ? say(` and ${n} ${n === 1 ? 'level' : 'levels'}`, n === 1 ? ' si un nivel' : ` si ${n} niveluri`) : '');
  if (g15 != null && g15 <= -900) add('bad', 'behind', 'gold', 40 + Math.min(30, -g15 / 70),
    say(`${num(-g15)} gold behind ${foe} at 15`, `${num(-g15)} gold in urma lui ${foe} la 15`),
    say(`At 15:00 ${foe} was ${num(-g15)} gold${levels(Math.max(0, -lv))} ahead of you${g10 != null ? `; at 10:00 the gap was ${g10 <= 0 ? num(-g10) : `${num(g10)} in your favour`}` : ''}.`, `La 15:00 ${foe} avea ${num(-g15)} gold${levels(Math.max(0, -lv))} in plus fata de tine${g10 != null ? `; la 10:00 diferenta era ${g10 <= 0 ? num(-g10) : `${num(g10)} in favoarea ta`}` : ''}.`),
    jungle ? say(`When ${foe} shows on one side of the map, take camps or an objective on the other.`, `Cand ${foe} apare intr-o parte a hartii, ia tabere sau un obiectiv in cealalta.`) : say(`Against ${foe}, keep the wave near your tower until your first item.`, `Contra lui ${foe}, tine wave-ul langa turnul tau pana la primul item.`));
  if (g15 != null && g15 >= 900) add('good', 'ahead', 'gold', 36 + Math.min(34, g15 / 70),
    say(`${num(g15)} gold ahead of ${foe} at 15`, `${num(g15)} gold peste ${foe} la 15`),
    say(`At 15:00 you were ${num(g15)} gold${levels(Math.max(0, lv))} ahead of ${foe}.`, `La 15:00 aveai ${num(g15)} gold${levels(Math.max(0, lv))} in plus fata de ${foe}.`));
  else if (g15 != null && g15 >= 300) add('good', 'edge', 'gold', 26,
    say(`${num(g15)} gold ahead of ${foe} at 15`, `${num(g15)} gold peste ${foe} la 15`),
    say(`You left the early game ${num(g15)} gold ahead of ${foe}.`, `Ai iesit din primele 15 minute cu ${num(g15)} gold peste ${foe}.`));
  if (g10 != null && g20 != null && g10 <= -300 && g20 - g10 >= 1500) add('good', 'recovered', 'gold', 62,
    say(`Came back against ${foe}`, `Ai revenit contra lui ${foe}`),
    say(`You were ${num(-g10)} gold behind ${foe} at 10:00 and ${g20 >= 0 ? `${num(g20)} ahead` : `only ${num(-g20)} behind`} at 20:00.`, `Erai cu ${num(-g10)} gold in urma lui ${foe} la 10:00 si ${g20 >= 0 ? `cu ${num(g20)} in fata` : `doar cu ${num(-g20)} in urma`} la 20:00.`));
  const t15 = teamGap(15);
  if (t15 != null && t15 >= 2500 && !me.win) {
    const after = deaths.filter((e) => e.t > 900);
    add('bad', 'thrown', 'team', 50 + Math.min(20, t15 / 400),
      say(`Lost from ${num(t15)} gold ahead`, `Pierdut de la ${num(t15)} gold avans`),
      say(`Your team led by ${num(t15)} gold at 15:00 and still lost. You died ${after.length ? x(after.length) : 'zero times'} after that.`, `Echipa ta avea ${num(t15)} gold avans la 15:00 si tot a pierdut. Dupa aceea ai murit ${after.length ? x(after.length) : 'de zero ori'}.`),
      say('With a lead at 15, play the next dragon as five before anyone looks for kills.', 'Cu avans la 15, jucati urmatorul dragon in cinci inainte sa caute cineva kill-uri.'), after);
  }
  if (t15 != null && t15 <= -2500 && me.win) add('good', 'teamback', 'team', 60 + Math.min(20, -t15 / 400),
    say(`Won from ${num(-t15)} gold behind`, `Castigat de la ${num(-t15)} gold in urma`),
    say(`Your team was ${num(-t15)} gold behind at 15:00 and won.`, `Echipa ta era cu ${num(-t15)} gold in urma la 15:00 si a castigat.`));

  // ---- kills
  let run = [], best = [];
  for (const e of events) {
    if (e.type === 'death') run = [];
    else if (e.type === 'kill') { run = [...run, e]; if (run.length > best.length) best = run; }
  }
  if (best.length >= 4) add('good', 'spree', 'kills', 34 + best.length * 5,
    say(`${best.length} kills without dying`, `${best.length} kill-uri fara moarte`),
    say(`You got ${best.length} kills in a row without dying, from ${clock(best[0].t)} to ${clock(best.at(-1).t)}.`, `Ai luat ${best.length} kill-uri la rand fara sa mori, de la ${clock(best[0].t)} la ${clock(best.at(-1).t)}.`), null, best);
  const solo = kills.filter((e) => !e.with.length);
  if (solo.length >= 3) {
    const [v, on] = most(solo, 'foe');
    add('good', 'solo', 'kills', 34 + solo.length * 5,
      say(`${solo.length} solo kills`, `${solo.length} kill-uri solo`),
      say(`${Part(solo.length, kills.length, 'kills')} were solo${on.length >= 2 ? `, ${on.length} of them on ${name(v)}` : ''}.`, `${Part(solo.length, kills.length, '', 'kill-uri')} au fost solo${on.length >= 2 ? `, ${on.length} dintre ele pe ${name(v)}` : ''}.`), null, solo);
  }
  const [prey, onPrey] = most(kills, 'foe');
  if (onPrey.length >= 4) add('good', 'prey', 'kills', 36 + onPrey.length * 6,
    say(`Killed ${name(prey)} ${onPrey.length} times`, `${name(prey)} omorat de ${onPrey.length} ori`),
    say(`${name(prey)} died to you ${onPrey.length} times: ${times(onPrey)}.`, `${name(prey)} a murit la tine de ${onPrey.length} ori: ${times(onPrey)}.`), null, onPrey);

  // ---- being there
  const team = (tl?.deaths || []).filter((e) => ps.find((p) => p.id === e.victim)?.team !== me.team && e.killer);
  const teamEarly = team.filter((e) => e.t < 900);
  const mineEarly = events.filter((e) => e.type !== 'death' && e.t < 900);
  if (teamEarly.length >= 5 && mineEarly.length / teamEarly.length >= 0.6) add('good', 'earlymap', 'kp', 50,
    say(`In ${mineEarly.length} of ${teamEarly.length} early kills`, `La ${mineEarly.length} din ${teamEarly.length} kill-uri timpurii`),
    say(`Before 15:00 you were part of ${mineEarly.length} of your team's ${teamEarly.length} kills.`, `Inainte de 15:00 ai participat la ${mineEarly.length} din cele ${teamEarly.length} kill-uri ale echipei.`), null, mineEarly);
  const teamK = teams[me.team].k;
  if (me.pos !== 'top' && mins >= 18 && teamK >= 12 && me.m.kp < 0.35) add('bad', 'absent', 'kp', 34 + (0.35 - me.m.kp) * 120,
    say(`In ${me.k + me.a} of your team's ${teamK} kills`, `La ${me.k + me.a} din ${teamK} kill-uri ale echipei`),
    say(`Your team got ${teamK} kills and you were in ${me.k + me.a} of them${opp && opp.m.kp > me.m.kp + 0.1 ? `. ${foe} was in ${Math.round(opp.m.kp * 100)}% of theirs` : ''}.`, `Echipa ta a luat ${teamK} kill-uri, iar tu ai participat la ${me.k + me.a}${opp && opp.m.kp > me.m.kp + 0.1 ? `. ${foe} a fost la ${Math.round(opp.m.kp * 100)}% din ale lor` : ''}.`),
    jungle ? say('Look at the map after every camp and walk to the lane where the enemy is pushed up.', 'Uita-te pe harta dupa fiecare tabara si mergi pe linia unde inamicul e avansat.') : say('Push your wave, then walk to the next fight with it crashing into their tower.', 'Impinge wave-ul, apoi mergi la urmatoarea lupta cat timp el loveste turnul lor.'));

  if (teamK >= 8 && me.m.kp >= 0.45) add('good', 'present', 'kp', 24 + me.m.kp * 20,
    say(`In ${me.k + me.a} of your team's ${teamK} kills`, `La ${me.k + me.a} din ${teamK} kill-uri ale echipei`),
    say(`You were part of ${me.k + me.a} of your team's ${teamK} kills (${Math.round(me.m.kp * 100)}%).`, `Ai participat la ${me.k + me.a} din cele ${teamK} kill-uri ale echipei (${Math.round(me.m.kp * 100)}%).`));

  // ---- objectives (jungle)
  if (jungle && opp && mins >= 18) {
    if (me.obj >= 15000 && me.obj >= opp.obj * 1.8) add('good', 'objectives', 'obj', 40 + Math.min(20, (me.obj / Math.max(1, opp.obj)) * 4),
      say(`${num(me.obj)} damage to objectives`, `${num(me.obj)} damage la obiective`),
      say(`You dealt ${num(me.obj)} damage to towers and epic monsters; ${foe} dealt ${num(opp.obj)}.`, `Ai dat ${num(me.obj)} damage in turnuri si monstri epici; ${foe} a dat ${num(opp.obj)}.`));
    else if (opp.obj >= 12000 && me.obj < opp.obj * 0.6) add('bad', 'objlost', 'obj', 50,
      say(`${foe} took the objectives`, `${foe} a luat obiectivele`),
      say(`${foe} dealt ${num(opp.obj)} damage to towers and epic monsters, you dealt ${num(me.obj)}.`, `${foe} a dat ${num(opp.obj)} damage in turnuri si monstri epici, tu ai dat ${num(me.obj)}.`),
      say('Path so your clear ends next to the pit 30 seconds before the next dragon or grubs spawn.', 'Alege ruta astfel incat clear-ul sa se termine langa groapa cu 30 de secunde inainte de dragon sau grubs.'));
  }

  // ---- against yourself: earlier games on the same champion and role
  const past = history.filter((h) => h.champ === me.champ && h.pos === me.pos && h.mins >= 15);
  if (past.length >= 5 && mins >= 15) {
    const C = name(me.champ);
    const record = (key, value, en, rox, w = 46) => {
      if (past.every((h) => value > h[key])) add('good', `best-${key}`, 'record', w + Math.min(14, past.length / 2),
        say(`Your best ${en} on ${C}`, `Cel mai bun ${rox} al tau pe ${C}`),
        say(`${key === 'dpm' ? num(value) : value.toFixed(1)} ${en} is your best in ${past.length + 1} games on ${C}. Your average was ${key === 'dpm' ? num(mean(past.map((h) => h[key]))) : mean(past.map((h) => h[key])).toFixed(1)}.`, `${key === 'dpm' ? num(value) : value.toFixed(1)} ${rox} e cel mai bun rezultat al tau din ${past.length + 1} meciuri pe ${C}. Media ta era ${key === 'dpm' ? num(mean(past.map((h) => h[key]))) : mean(past.map((h) => h[key])).toFixed(1)}.`));
    };
    record('csm', me.m.csm, 'CS per minute', 'CS pe minut');
    record('dpm', me.m.dpm, 'damage per minute', 'damage pe minut', 48);
    record('kda', me.m.kda, 'KDA', 'KDA', 44);
    const avg = mean(past.map((h) => h.csm));
    if (me.pos !== 'support' && me.m.csm < avg * 0.8) add('bad', 'cs', 'cs', 36 + (1 - me.m.csm / avg) * 60,
      say(`${me.m.csm.toFixed(1)} CS per minute, below your ${avg.toFixed(1)}`, `${me.m.csm.toFixed(1)} CS pe minut, sub media ta de ${avg.toFixed(1)}`),
      say(`You farmed ${me.m.csm.toFixed(1)} CS per minute. Your average on ${C} is ${avg.toFixed(1)}, so this game was about ${num((avg - me.m.csm) * mins)} CS short.`, `Ai farmat ${me.m.csm.toFixed(1)} CS pe minut. Media ta pe ${C} e ${avg.toFixed(1)}, deci au lipsit cam ${num((avg - me.m.csm) * mins)} CS.`),
      jungle ? say('Clear the camps on your way to every fight and recall.', 'Curata taberele din drum spre fiecare lupta si recall.') : say('Catch the side wave before every recall.', 'Ia wave-ul de pe margine inainte de fiecare recall.'));
  }
  if (mins >= 25 && me.d <= 2) add('good', 'alive', 'when', 44 + (2 - me.d) * 8,
    say(`${me.d === 0 ? 'No deaths' : `${me.d} ${me.d === 1 ? 'death' : 'deaths'}`} in ${Math.round(mins)} minutes`, `${me.d === 0 ? 'Nicio moarte' : me.d === 1 ? 'O moarte' : `${me.d} morti`} in ${Math.round(mins)} minute`),
    say(`You died ${me.d ? x(me.d) : 'zero times'} in ${Math.round(mins)} minutes. The game average was ${mean(ps.map((p) => p.d)).toFixed(1)} deaths per player.`, `Ai murit ${me.d ? x(me.d) : 'de zero ori'} in ${Math.round(mins)} minute. Media meciului a fost ${mean(ps.map((p) => p.d)).toFixed(1)} morti de jucator.`));

  // ---- items: judged by what the enemies really did, only in games long enough to buy an answer
  if (mins >= 22) {
    const foes = ps.filter((p) => p.team !== me.team);
    const owns = (threat) => threatItems(threat, st).some((id) => me.items.includes(id));
    const healer = [...foes].sort((a, b) => b.heal - a.heal)[0];
    if (healer && healer.heal / mins >= 600 && !owns('heal') && me.pos !== 'support') add('bad', 'antiheal', 'items', 46 + Math.min(20, healer.heal / mins / 60),
      say(`No anti-heal against ${name(healer.champ)}`, `Fara anti-heal contra ${name(healer.champ)}`),
      say(`${name(healer.champ)} healed ${num(healer.heal)} and you finished without Grievous Wounds.`, `${name(healer.champ)} s-a vindecat ${num(healer.heal)}, iar tu ai terminat fara Grievous Wounds.`),
      say(`Against ${name(healer.champ)}, buy the anti-heal component (about 800 gold) right after your first item.`, `Contra ${name(healer.champ)}, ia componenta anti-heal (cam 800 gold) imediat dupa primul item.`));
    const dmg = foes.map((p) => ({ p, ap: p.dmg * traits(st.champions.find((x) => x.id === p.champ) || { id: p.champ }).ap }));
    const ap = sum(dmg.map((d) => d.ap)) / Math.max(1, sum(foes.map((p) => p.dmg)));
    const gapItem = (threat, share, what, whatRo, resist, resistRo) => {
      const lead = [...dmg].sort((a, b) => (threat === 'ap' ? b.ap - a.ap : b.p.dmg - b.ap - (a.p.dmg - a.ap)))[0].p;
      add('bad', `no-${threat}`, 'items', 36 + share * 20,
        say(`No ${resist} against ${Math.round(share * 100)}% ${what} damage`, `Fara ${resistRo} contra ${Math.round(share * 100)}% damage ${whatRo}`),
        say(`About ${Math.round(share * 100)}% of their damage was ${what}, most of it from ${name(lead.champ)}, and you had no ${resist} item.`, `Cam ${Math.round(share * 100)}% din damage-ul lor a fost ${whatRo}, cel mai mult de la ${name(lead.champ)}, iar tu nu aveai niciun item cu ${resistRo}.`),
        say(`Put one ${resist} item in your first three when ${name(lead.champ)} gets ahead.`, `Pune un item cu ${resistRo} in primele trei cand ${name(lead.champ)} ia avans.`));
    };
    if (ap >= 0.55 && !owns('ap')) gapItem('ap', ap, 'magic', 'magic', 'magic resist', 'magic resist');
    if (ap <= 0.25 && !owns('ad')) gapItem('ad', 1 - ap, 'physical', 'fizic', 'armor', 'armura');
  }
  return out;
}

// history: earlier games, oldest first, as returned in `memory`.
export function coachGame(c) {
  const events = eventsFor(c.game, c.me, c.ps);
  const { me, mins } = c;
  const recent = c.history.slice(-5);
  const scored = candidates({ ...c, events }).map((x) => {
    const said = recent.filter((h) => h.topics.includes(x.topic)).length;
    const near = recent.filter((h) => h.families.includes(x.family) && !h.topics.includes(x.topic)).length;
    return { ...x, score: x.weight * 0.62 ** said * 0.9 ** near };
  }).sort((a, b) => b.score - a.score);
  const picks = [];
  const take = (tone, n) => {
    for (const x of scored) {
      if (picks.filter((p) => p.tone === tone).length >= n) break;
      if (x.tone === tone && !picks.some((p) => p.family === x.family)) picks.push(x);
    }
  };
  take(me.win ? 'good' : 'bad', 2);
  take(me.win ? 'bad' : 'good', 1);
  const lead = picks[0] || null;
  return {
    headline: lead?.head || null,
    moments: picks.map((p) => ({ tone: p.tone, topic: p.topic, text: p.text, ev: p.ev })),
    goal: picks.find((p) => p.goal)?.goal || null,
    events: events.map((e) => ({ type: e.type, t: e.t, x: e.x, y: e.y, foe: e.foe, with: e.with })),
    memory: {
      champ: me.champ, pos: me.pos, mins, win: me.win, d: me.d, pinks: me.pinks,
      csm: me.m.csm, dpm: me.m.dpm, kda: me.m.kda, kp: me.m.kp, obj: me.m.obj, vision: me.m.vision, dmg: me.m.dmg,
      g15: mins >= 15 && c.opp ? (c.game.timeline?.m15?.[me.id]?.[1] ?? NaN) - (c.game.timeline?.m15?.[c.opp.id]?.[1] ?? NaN) : NaN,
      deaths: events.filter((e) => e.type === 'death').map((e) => ({ foe: e.foe, n: e.n, t: e.t })),
      topics: picks.map((p) => p.topic), families: picks.map((p) => p.family),
    },
  };
}

// What repeats over the last games, strongest first. Win counts come from the player's own games.
export function patterns(history, st, lang = 'en', limit = 4) {
  const h = history.slice(-20);
  if (h.length < 6) return [];
  const ro = lang === 'ro';
  const say = (en, rox) => (ro ? rox : en);
  const name = (id) => st.champions.find((x) => x.id === id)?.name || id;
  const out = [];
  const wins = (l) => l.filter((x) => x.win).length;
  const split = (a, b, en, rox, base = 0) => {
    if (a.length < 4 || b.length < 4) return;
    const diff = wins(a) / a.length - wins(b) / b.length;
    if (diff >= 0.25) out.push({ score: 40 + diff * 60 + base, title: say(en[0], rox[0]), text: say(`${en[1]}: won ${wins(a)} of ${a.length}. ${en[2]}: won ${wins(b)} of ${b.length}.`, `${rox[1]}: ${wins(a)} victorii din ${a.length}. ${rox[2]}: ${wins(b)} din ${b.length}.`) });
  };
  split(h.filter((x) => x.d <= 4), h.filter((x) => x.d >= 5), ['Dying less goes with winning', '4 deaths or fewer', '5 or more'], ['Mai putine morti, mai multe victorii', 'Cel mult 4 morti', '5 sau mai multe']);
  split(h.filter((x) => x.g15 > 0), h.filter((x) => x.g15 <= 0), ['Your first 15 minutes', 'Ahead of your opponent at 15:00', 'Behind'], ['Primele 15 minute', 'In fata adversarului la 15:00', 'In urma']);
  split(h.filter((x) => x.kp >= 0.4), h.filter((x) => x.kp < 0.4), ['Being in the fights', 'In 40% or more of your team\'s kills', 'In fewer'], ['Prezenta in lupte', 'La cel putin 40% din kill-urile echipei', 'La mai putine']);

  const deaths = h.flatMap((x) => x.deaths);
  const by = {};
  h.forEach((x, i) => x.deaths.forEach((d) => { if (d.foe) ((by[d.foe] ||= { n: 0, games: new Set() }).n++, by[d.foe].games.add(i)); }));
  const [foe, f] = Object.entries(by).sort((a, b) => b[1].n - a[1].n)[0] || [];
  if (f?.n >= 5 && f.games.size >= 3) out.push({ score: 48 + f.n * 2, champ: foe, title: say(`${name(foe)} kills you most`, `${name(foe)} te omoara cel mai des`), text: say(`${f.n} of your last ${deaths.length} deaths, in ${f.games.size} ${f.games.size === 1 ? 'game' : 'games'}.`, `${f.n} din ultimele ${deaths.length} morti, in ${f.games.size === 1 ? 'un meci' : `${f.games.size} meciuri`}.`) });
  const gang = deaths.filter((d) => d.n >= 3).length;
  if (deaths.length >= 15 && gang / deaths.length >= 0.3) out.push({ score: 40 + (gang / deaths.length) * 40, title: say('Fights where you are outnumbered', 'Lupte in inferioritate'), text: say(`${gang} of your last ${deaths.length} deaths came against three or more enemies.`, `${gang} din ultimele ${deaths.length} morti au fost contra a trei sau mai multi inamici.`) });

  const pinks = sum(h.map((x) => x.pinks));
  if (pinks / h.length < 0.5) out.push({ score: 58, title: say('Control wards', 'Control ward-uri'), text: say(`You bought ${pinks} in your last ${h.length} games. One costs 75 gold: start with one on your first recall.`, `Ai cumparat ${pinks} in ultimele ${h.length} meciuri. Unul costa 75 gold: incepe cu unul la primul recall.`) });

  if (h.length >= 12) {
    const now = h.slice(-5), before = h.slice(0, -5);
    const a = mean(now.map((x) => x.d)), b = mean(before.map((x) => x.d));
    if (Math.abs(a - b) >= 1) out.push({ score: 50 + Math.abs(a - b) * 5, title: a < b ? say('You are dying less', 'Mori mai rar') : say('You are dying more', 'Mori mai des'), text: say(`${a.toFixed(1)} deaths per game in the last 5, ${b.toFixed(1)} in the ${before.length} before.`, `${a.toFixed(1)} morti pe meci in ultimele 5, ${b.toFixed(1)} in cele ${before.length} dinainte.`) });
  }
  return out.sort((x, y) => y.score - x.score).slice(0, limit).map(({ title, text, champ }) => ({ title, text, champ }));
}

// You, the enemy in your role, and your own average on this role.
export function compareRows(me, opp, history) {
  const past = history.filter((h) => h.pos === me.pos && h.mins >= 15);
  const avg = (k) => (past.length >= 3 ? mean(past.map((h) => h[k])) : null);
  const keys = me.pos === 'support' ? ['kp', 'vision', 'kda', 'dmg', 'dpm'] : ['csm', 'kp', 'dmg', 'dpm', 'obj', 'vision'];
  return keys.map((k) => ({ key: k, me: me.m[k], opp: opp ? opp.m[k] : null, avg: avg(k) }));
}
