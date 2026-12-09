// Benchmark for lane detection in champion select. Usage: node scripts/eval-roles.mjs [teams=4000]
// Draws realistic teams from this patch's ranked lane data (Emerald+), shuffles them into pick order,
// and scores each method: % of champions on the right lane, and % of teams fully right.
// Scenarios: full enemy team, partial team (3 of 5 known, as when importing mid-draft), and an
// allied team in blind pick (no assigned lanes, but summoner spells visible).
import { loadStatic } from '../lib/ddragon.js';
import { getTierList, getRoleShares, laneGames, getPatches, TIERS, DEFAULT_TIERS } from '../lib/meta.js';
import { assignLanes, LANES } from '../lib/roles.js';

const N = Number(process.argv[2]) || 4000;
const st = await loadStatic();
const byKey = new Map(st.champions.map((c) => [c.key, c]));
const [patch] = await getPatches();
const truth = await laneGames(patch, ['emerald_plus']);

// seeded RNG so runs are comparable
let seed = 42;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const pool = Object.fromEntries(LANES.map((l) => [l, Object.entries(truth).filter(([k, r]) => byKey.has(Number(k)) && r[l] > 0).map(([k, r]) => [byKey.get(Number(k)).id, r[l]])]));
const draw = (list, taken) => {
  const cand = list.filter(([id]) => !taken.has(id));
  let x = rnd() * cand.reduce((a, [, g]) => a + g, 0);
  for (const [id, g] of cand) if ((x -= g) <= 0) return id;
  return cand[cand.length - 1][0];
};
// typical spell pairs per lane (approximate ranked frequencies)
const SPELLS = {
  top: [[[4, 12], 0.62], [[4, 14], 0.2], [[4, 6], 0.1], [[12, 14], 0.08]],
  jungle: [[[4, 11], 0.92], [[6, 11], 0.08]],
  mid: [[[4, 14], 0.45], [[4, 12], 0.33], [[4, 21], 0.12], [[4, 1], 0.05], [[4, 3], 0.05]],
  adc: [[[4, 7], 0.7], [[4, 21], 0.12], [[4, 1], 0.1], [[4, 6], 0.08]],
  support: [[[4, 14], 0.55], [[4, 3], 0.35], [[4, 7], 0.05], [[4, 21], 0.05]],
};
const pickSpells = (lane) => { let x = rnd(); for (const [s, p] of SPELLS[lane]) if ((x -= p) <= 0) return s; return SPELLS[lane][0][0]; };
const team = () => {
  const taken = new Set();
  const t = LANES.map((l) => { const id = draw(pool[l], taken); taken.add(id); return { champion: id, lane: l, spells: pickSpells(l) }; });
  for (let i = t.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [t[i], t[j]] = [t[j], t[i]]; }
  return t;
};

// methods
const tagsOf = (id) => st.champions.find((c) => c.id === id)?.tags || [];
const oldGuess = (members) => { // the original app: first class tag -> lane, first free lane otherwise
  const free = [...LANES];
  return members.map((m) => {
    const pref = { Marksman: 'adc', Support: 'support', Tank: 'top', Fighter: 'top', Mage: 'mid', Assassin: 'mid' }[tagsOf(m.champion)[0]];
    const lane = free.includes(pref) ? pref : free[0];
    free.splice(free.indexOf(lane), 1);
    return lane;
  });
};
const tl = await getTierList([...TIERS]);
const allShares = tl.champRoleShares;
const newShares = await getRoleShares(DEFAULT_TIERS);
const argmax = (shares) => (members) => members.map((m) => LANES.reduce((a, l) => ((shares[m.champion]?.[l] || 0) > (shares[m.champion]?.[a] || 0) ? l : a), 'top'));
const solve = (shares, useSpells) => (members) => assignLanes(members.map((m) => ({ champion: m.champion, tags: tagsOf(m.champion), smite: useSpells ? m.spells.includes(11) : null, spells: useSpells ? m.spells : [] })), shares);

const methods = {
  'class tags (original)': oldGuess,
  'own top lane, independent': argmax(allShares),
  'team solve, all ranks (v2.1)': solve(allShares, false),
  'team solve, your ranks + prev patch': solve(newShares, false),
};
function run(label, size, methodsHere) {
  const score = Object.fromEntries(Object.keys(methodsHere).map((k) => [k, { champ: 0, team: 0 }]));
  let champs = 0;
  for (let i = 0; i < N; i++) {
    const members = team().slice(0, size);
    champs += members.length;
    for (const [k, fn] of Object.entries(methodsHere)) {
      const got = fn(members);
      const ok = members.filter((m, j) => got[j] === m.lane).length;
      score[k].champ += ok;
      score[k].team += ok === members.length ? 1 : 0;
    }
  }
  console.log(`\n${label} (${N} teams, patch ${patch.replace('_', '.')}, Emerald+)`);
  for (const [k, v] of Object.entries(score)) console.log(`  ${k.padEnd(38)} ${((v.champ / champs) * 100).toFixed(1).padStart(5)}% champions   ${((v.team / N) * 100).toFixed(1).padStart(5)}% teams fully right`);
}
run('Full enemy team', 5, methods);
run('Partial enemy team (3 known)', 3, methods);
run('Allied team in blind pick (spells visible)', 5, { ...methods, 'team solve + summoner spells': solve(newShares, true) });
