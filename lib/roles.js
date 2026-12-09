// Puts the champions of one team on the right lanes.
// The client hides enemy positions (and often allies' in blind/normal games), and picks arrive in pick
// order, not lane order. So every team is solved as a whole: each lane goes to exactly one champion,
// choosing the arrangement whose combined play-rate likelihood is highest. Example: Yasuo + Ezreal +
// Senna + Lee Sin -> Senna stays support because Ezreal can only be ADC, even though Senna also plays ADC.
//
// Role shares come from U.GG's ranked solo data (games per lane, all ranks, current patch), so flex
// picks (Swain, Pantheon, Sett, Seraphine...) follow how they are really played this patch.
// Hard signals beat statistics: an assigned position from the client, and Smite = jungle.

export const LANES = ['top', 'jungle', 'mid', 'adc', 'support'];

const PERMS = (function perm(a) {
  if (a.length <= 1) return [a];
  return a.flatMap((x, i) => perm([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r]));
})([0, 1, 2, 3, 4]);

// Used only for champions with no play-rate data yet (e.g. released today): a rough prior from class.
const TAG_PRIOR = {
  Marksman: { adc: 0.75, mid: 0.1, top: 0.1, support: 0.05 },
  Support: { support: 0.8, mid: 0.1, top: 0.05, jungle: 0.05 },
  Mage: { mid: 0.6, support: 0.2, adc: 0.05, top: 0.1, jungle: 0.05 },
  Assassin: { mid: 0.55, jungle: 0.35, top: 0.1 },
  Fighter: { top: 0.55, jungle: 0.35, mid: 0.1 },
  Tank: { top: 0.45, jungle: 0.25, support: 0.3 },
};

export function priorFromTags(tags = []) {
  const p = { top: 0, jungle: 0, mid: 0, adc: 0, support: 0 };
  const list = tags.length ? tags : ['Fighter'];
  list.forEach((tag, i) => {
    const w = i === 0 ? 0.75 : 0.25;
    for (const [lane, v] of Object.entries(TAG_PRIOR[tag] || TAG_PRIOR.Fighter)) p[lane] += v * w;
  });
  return p;
}

// Soft evidence from summoner spells (log-likelihood nudges, from how often each spell is taken per lane
// in ranked): Teleport is mostly top, Heal mostly ADC, Exhaust mostly support. Smite is a hard signal.
const SPELL_HINTS = {
  12: { top: 1.3, mid: 0.2, jungle: -1.5, adc: -1.2, support: -1.2 }, // Teleport
  7: { adc: 1.3, support: 0.2, top: -1.2, mid: -0.8, jungle: -1.5 }, // Heal
  3: { support: 1.1, mid: 0.1, adc: -0.6, top: -0.6, jungle: -1 }, // Exhaust
  21: { mid: 0.5, adc: 0.4, top: -0.3, support: -0.4, jungle: -1 }, // Barrier
  1: { adc: 0.7, mid: 0.2, top: -0.2, support: -0.5, jungle: -1 }, // Cleanse
  14: { support: 0.3, mid: 0.3, top: 0.1, adc: -0.5, jungle: -0.5 }, // Ignite
  6: { top: 0.4, adc: 0.2, jungle: -0.3, support: -0.3 }, // Ghost
};
// Log-likelihood of a champion on a lane. Rarely-played lanes get a floor so an otherwise impossible
// team (two pure ADCs) still resolves, just with the off-role on the less damaging spot.
function laneScore(entry, laneIdx, shares) {
  const lane = LANES[laneIdx];
  if (entry.fixed) return entry.fixed === lane ? 0 : -1e6;
  let s = Math.log(Math.max(shares?.[lane] ?? 0, 0) + 0.004);
  if (entry.smite != null) s += entry.smite === (lane === 'jungle') ? 2 : -8;
  for (const sp of entry.spells || []) s += SPELL_HINTS[sp]?.[lane] || 0;
  return s;
}

/**
 * entries: [{ champion?, tags?, fixed?: lane, smite?: boolean, spells?: summoner spell ids }]  (at most 5; entries without a champion
 *          and without a fixed lane are ignored)
 * shareMap: { [championId]: { top: 0.81, mid: 0.12, ... } }
 * returns the lane for every entry (same order), or null for ignored entries.
 */
export function assignLanes(entries, shareMap = {}) {
  const idx = entries.map((e, i) => (e && (e.champion || e.fixed) ? i : -1)).filter((i) => i >= 0).slice(0, 5);
  const out = entries.map(() => null);
  if (!idx.length) return out;
  const fit = idx.map((i) => {
    const e = entries[i];
    const sh = (e.champion && shareMap[e.champion]) || priorFromTags(e.tags);
    return LANES.map((_, l) => laneScore(e, l, sh));
  });
  // the arrangement (each lane used once) with the highest combined likelihood. Tested against marginal
  // per-champion decoding for partial teams in scripts/eval-roles.mjs: no measurable difference.
  let best = null;
  let bestScore = -Infinity;
  for (const perm of PERMS) {
    let s = 0;
    for (let k = 0; k < idx.length; k++) s += fit[k][perm[k]];
    if (s > bestScore) (bestScore = s), (best = perm);
  }
  idx.forEach((i, k) => (out[i] = LANES[best[k]]));
  return out;
}

// Turns raw games-per-lane into shares that sum to 1.
export function sharesFromGames(gamesByLane) {
  const sum = Object.values(gamesByLane).reduce((a, b) => a + b, 0);
  if (!sum) return null;
  return Object.fromEntries(LANES.map((l) => [l, Math.round(((gamesByLane[l] || 0) / sum) * 10000) / 10000]));
}
