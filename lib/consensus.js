// Combines U.GG (popularity + win rate, very large samples) with coachless.gg (WPA = win probability added)
// into one recommended build, and produces a side-by-side comparison of both sources.
const isBoots = (st, id) => !!st.items[id]?.tags?.includes('Boots') && id !== 1001;
const isLegendary = (st, id) => {
  const it = st.items[id];
  return !!it && !isBoots(st, id) && !(it.tags || []).includes('Consumable') && (it.gold >= 2200 || (it.depth >= 3 && !it.into?.length));
};

export function combine(st, build, cl, { conflicts = () => false, lang = 'en' } = {}) {
  const T = lang === 'ro'
    ? { swap: (a, b, w) => `${a} are un impact mai mare decat ${b} in ambele surse (+${w}% sanse de victorie pe coachless)`, rune: (k, w, d) => `Pe coachless, ${k} castiga ${w}% (+${d}% fata de pagina populara) - merita incercat.` }
    : { swap: (a, b, w) => `${a} has more impact than ${b} in both sources (+${w}% win probability on coachless)`, rune: (k, w, d) => `On coachless, ${k} wins ${w}% (+${d}% over the popular page) - worth trying.` };
  const out = { items: [...build.items], changes: [], itemSources: {}, compare: null, runeAdvice: null };
  if (!cl?.builds?.length) return out;

  const pop = cl.builds.find((b) => b.mostPopular) || [...cl.builds].sort((a, b) => b.games - a.games)[0];
  // per-item coachless stats (largest sample across its builds)
  const clStat = new Map();
  for (const b of cl.builds) for (const [blk, list] of Object.entries(b.blocks)) for (const i of list) {
    if (i.wpa == null) continue;
    const cur = clStat.get(i.id);
    if (!cur || i.games > cur.games) clStat.set(i.id, { wpa: i.wpa, games: i.games, block: blk });
  }
  const clCore = [pop.firstItem, pop.secondItem, ...(pop.blocks.core || []).filter((i) => isLegendary(st, i.id)).map((i) => i.id)].filter((id, i, a) => id && a.indexOf(id) === i);
  const clBoots = (pop.blocks.core || []).filter((i) => isBoots(st, i.id)).sort((a, b) => b.games - a.games)[0]?.id || null;
  const lateMap = new Map();
  for (const i of [...(pop.blocks.next || []), ...(pop.blocks.situational || [])]) {
    if (!isLegendary(st, i.id) || clCore.includes(i.id)) continue;
    const cur = lateMap.get(i.id);
    if (!cur || i.games > cur.games) lateMap.set(i.id, i);
  }
  const clLate = [...lateMap.values()];

  // which source recommends each item of our build
  const clSet = new Set([...clCore, ...clLate.map((i) => i.id), clBoots].filter(Boolean));
  for (const id of [build.boots, ...build.items].filter(Boolean)) out.itemSources[id] = clSet.has(id) ? ['ugg', 'coachless'] : ['ugg'];

  // late slots: let a clearly better item (by both sources) replace a weaker one
  const core = new Set(build.core?.ids || []);
  const uggOpt = new Map();
  for (const slot of build.options || []) for (const o of slot) if (!uggOpt.has(o.id) || o.games > uggOpt.get(o.id).games) uggOpt.set(o.id, o);
  const score = (id) => {
    const u = uggOpt.get(id);
    const c = clStat.get(id);
    const uggPart = u && u.games >= 500 ? (u.winRate - build.winRate) * 0.5 : 0;
    const clPart = c && c.games >= 1500 ? c.wpa : 0;
    return { total: uggPart + clPart, both: !!(u && u.games >= 500 && c && c.games >= 1500), c };
  };
  const lateIdx = out.items.map((id, i) => (core.has(id) ? -1 : i)).filter((i) => i >= 0);
  const candidates = [...new Set([...clLate.map((i) => i.id), ...uggOpt.keys()])].filter((id) => isLegendary(st, id) && !out.items.includes(id));
  let best = null;
  for (const id of candidates) {
    const s = score(id);
    if (!s.both) continue;
    for (const i of lateIdx) {
      const cur = score(out.items[i]);
      const gain = s.total - cur.total;
      const others = out.items.filter((_, j) => j !== i);
      if (gain >= 1.2 && !others.some((x) => conflicts(x, id)) && (!best || gain > best.gain)) best = { i, id, gain, wpa: s.c.wpa };
    }
  }
  if (best) {
    const from = out.items[best.i];
    out.items[best.i] = best.id;
    out.itemSources[best.id] = ['ugg', 'coachless'];
    out.changes.push({ slot: best.i, from, to: best.id, source: 'consensus', reason: T.swap(st.items[best.id].name, st.items[from]?.name || from, Math.round(best.wpa * 10) / 10) });
  }

  // rune advice: a different keystone that clearly outperforms on a decent sample
  const alt = cl.builds.filter((b) => b.keystone !== pop.keystone && b.games >= Math.max(8000, pop.games * 0.08)).sort((a, b) => b.winRate - a.winRate)[0];
  if (alt && alt.winRate - pop.winRate >= 1.2) {
    const name = st.runes.flatMap((t) => t.slots.flat()).find((r) => r.id === alt.keystone)?.name || alt.keystone;
    out.runeAdvice = T.rune(name, alt.winRate, Math.round((alt.winRate - pop.winRate) * 10) / 10);
  }

  // side-by-side comparison
  const uggCore = build.core?.ids || [];
  const agree = (a, b) => (a.length ? Math.round((a.filter((x) => b.includes(x)).length / a.length) * 100) : 0);
  const uggAll = [...uggCore, ...build.items];
  out.compare = {
    patch: cl.patch,
    fetchedAt: cl.fetchedAt,
    agreement: agree([...new Set(uggAll)], [...clCore, ...clLate.map((i) => i.id)]),
    ugg: { keystone: build.runes?.perks?.[0]?.id, sub: build.runes?.sub?.id, core: uggCore, boots: build.boots, spells: build.spells?.ids || [], starter: build.starting?.ids || [], winRate: build.winRate, games: build.games },
    coachless: {
      keystone: pop.keystone,
      sub: pop.runes.sub,
      core: clCore.slice(0, 3),
      boots: clBoots,
      spells: cl.spells?.[0]?.ids || [],
      starter: pop.starter,
      winRate: pop.winRate,
      games: pop.games,
      late: clLate.sort((a, b) => b.games - a.games).slice(0, 6).map((i) => ({ id: i.id, wpa: i.wpa, games: i.games })),
      builds: cl.builds.map((b) => ({ keystone: b.keystone, first: b.firstItem, second: b.secondItem, winRate: b.winRate, games: b.games, popular: b.mostPopular })),
    },
  };
  return out;
}
