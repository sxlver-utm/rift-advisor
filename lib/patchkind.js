// Is a patch change a buff, a nerf or an adjustment? Riot's notes don't say it in a fixed place, so it is
// read from the numbers: every "before ⇒ after" line goes up or down, and costs and cooldowns count in reverse.
const LOWER_IS_BETTER = /cooldown|\bcosts?\b|\bprice\b|cast time|channel time|wind-?up|recharge|\bdelay\b|self[- ]slow/i;
const NOT_A_COST = /refund|reduction|restor|regen|return|haste/i; // "Cooldown Refund" going up is a buff
const STAT = /((?:bonus|base|max(?:imum)?|missing|current)\s+)?\b(ad|ap|hp|health|armor|mr|magic resist\w*|mana|as|attack speed|lethality)\b/gi;
const LEVEL = 11; // "480 + 23.5 / Level" is compared at a mid-game level

const numbers = (s) => (s.match(/\d*\.?\d+/g) || []).map(Number);

// "80 / 120 (+80% AP)" -> { '': [80, 120], ap: [80] }: the base values and each scaling are compared separately
function terms(text) {
  const growth = text.match(/^\s*(\d*\.?\d+)\s*\+\s*(\d*\.?\d+)\s*\/\s*level/i);
  if (growth) return { '': [Number(growth[1]) + Number(growth[2]) * (LEVEL - 1)] };
  const out = {};
  const add = (part) => {
    const n = numbers(part);
    if (!n.length) return;
    const key = (part.match(STAT) || []).join(' ').toLowerCase().replace(/\s+/g, ' ');
    out[key] = [...(out[key] || []), ...n];
  };
  text.replace(/\(([^)]*)\)/g, (_, inner) => { add(inner); return ' '; }).split(/\s\+\s/).forEach(add);
  return out;
}

// 1 = the numbers went up, -1 = down, 0 = the same, null = some up and some down
function direction(from, to) {
  const a = terms(from), b = terms(to);
  let up = false, down = false;
  for (const key of new Set([...Object.keys(a), ...Object.keys(b)])) {
    if (!key && !(a[key] && b[key])) continue; // Riot sometimes leaves out a base value that didn't change
    const x = a[key] || [0], y = b[key] || [0];
    // a different number of ranks: one value stands for all of them, otherwise compare the first and last rank
    const pairs = x.length === y.length ? x.map((v, i) => [v, y[i]])
      : x.length === 1 ? y.map((v) => [x[0], v])
      : y.length === 1 ? x.map((v) => [v, y[0]])
      : [[x[0], y[0]], [x.at(-1), y.at(-1)]];
    for (const [p, q] of pairs) { if (q > p) up = true; else if (q < p) down = true; }
  }
  return up && down ? null : up ? 1 : down ? -1 : 0;
}

export function changeKind(entry, isItem = false) {
  let buffs = 0, nerfs = 0, mixed = 0;
  for (const g of entry.groups) {
    for (const l of g.lines) {
      if (!l.to) continue;
      const label = l.label || '';
      // "Mana" under an ability is its cost; under Base Stats or on an item it is a stat
      const cost = (LOWER_IS_BETTER.test(label) && !NOT_A_COST.test(label)) || (/^(mana|energy)$/i.test(label) && !isItem && !/base stats/i.test(g.title));
      const d = direction(l.from, l.to);
      if (d === null) mixed++;
      else if (d) (d > 0) !== cost ? buffs++ : nerfs++;
    }
  }
  if (mixed) return 'adjust';
  // one small trade-off doesn't hide a clear direction
  if (buffs && buffs >= nerfs * 2) return 'buff';
  if (nerfs && nerfs >= buffs * 2) return 'nerf';
  return 'adjust';
}
