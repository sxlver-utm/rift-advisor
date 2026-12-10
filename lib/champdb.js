// Hand-curated champion traits used to analyse an enemy team composition.
// Data Dragon tags alone are misleading (e.g. Kayle, Kai'Sa, tanks dealing magic damage),
// so we keep explicit lists. Anything missing falls back to Data Dragon tags/info.

const set = (s) => new Set(s.split(/\s+/).filter(Boolean));

// Mostly magic damage.
export const AP = set(`
Ahri Akali Amumu Anivia Annie AurelionSol Aurora Azir Bard Blitzcrank Brand Braum Cassiopeia Chogath Diana
Ekko Elise Evelynn Fiddlesticks Fizz Galio Gragas Gwen Heimerdinger Hwei Ivern Janna Karma Karthus Kassadin
Kennen Leblanc Leona Lillia Lissandra Lulu Lux Malphite Malzahar Maokai Mel Milio Mordekaiser Morgana Nami
Nautilus Neeko Nidalee Nunu Orianna Rakan Rammus Rell Renata Rumble Ryze Sejuani Seraphine Singed Sona Soraka
Swain Sylas Syndra TahmKench Taliyah Taric Teemo Thresh Veigar Velkoz Vex Viktor Vladimir Xerath Yuumi Zac
Ziggs Zilean Zoe Zyra Alistar Locke
`);

// Significant mixed damage (counts half AD, half AP).
export const MIXED = set(`
Kayle Kaisa Corki KogMaw Varus Shaco Jax Volibear Shen Ornn Udyr Katarina TwistedFate Shyvana Ezreal Smolder
Warwick Sion DrMundo Skarner Belveth Gwen Kindred Nilah
`);

// Heavy healing / sustain -> anti-heal is valuable.
export const HEAL = set(`
Aatrox Briar DrMundo Sylas Vladimir Soraka Warwick Swain Olaf Yuumi Fiora Illaoi Nasus Sona Nami Renekton
Trundle Fiddlesticks Gwen Kayn Viego Volibear Udyr Zac Samira Milio Nidalee Maokai Seraphine Aphelios
Belveth Yorick Irelia Darius Zaahen Ambessa Senna
`);

// Big shields for self or allies -> Serpent's Fang etc.
export const SHIELD = set(`
Morgana Milio Janna Karma Seraphine Taric Lulu Orianna Sett Mordekaiser Yasuo Rakan Renata Lux Shen Ivern
Riven Rell Skarner Sion Camille Urgot Nilah Sona Lissandra Braum Rumble Sejuani Ambessa Diana Yone
`);

// Lots of hard crowd control.
export const CC = set(`
Alistar Amumu Anivia Annie Ashe Bard Blitzcrank Braum Cassiopeia Galio Gragas Leona Lissandra Malphite
Malzahar Maokai Morgana Nautilus Neeko Ornn Poppy Pyke Rakan Rammus Rell Sejuani Seraphine Sion Skarner
Thresh Vi Warwick Zac Zyra Lux Nami JarvanIV Hwei Lillia Fiddlesticks Kennen Swain Velkoz Varus Yasuo
Zilean Taric MonkeyKing Nunu Mel Leblanc Ahri Renata KSante Camille Jhin Elise TwistedFate Xerath
Aurora Volibear Sett Shen Lulu Janna Briar Ambessa Rumble Gnar LeeSin Pantheon Hecarim RekSai Kled Locke
`);

// Burst / assassins -> defensive actives (Zhonya, GA, Edge of Night...).
export const BURST = set(`
Akali Evelynn Fizz Kassadin Katarina Khazix Leblanc Naafiri Nocturne Pyke Qiyana Rengar Shaco Talon Zed Kayn
Diana Ekko Elise Veigar Syndra Annie Nidalee Viego Briar Yone Lux Brand Vex Ambessa Camille Hwei Mel Locke Pantheon Jayce LeeSin
`);

// Auto-attack / crit / attack-speed reliant.
export const AUTOS = set(`
Aphelios Ashe Caitlyn Draven Jinx Kaisa Kalista KogMaw Lucian MissFortune Samira Sivir Tristana Twitch Varus
Vayne Xayah Zeri Yunara Smolder Jhin Nilah MasterYi Tryndamere Yasuo Yone Jax Fiora Belveth Kayle Warwick
Kindred Shyvana XinZhao Viego Akshan Quinn Gwen Corki Senna Graves Ezreal Irelia Udyr
`);

// Real tanks (lots of HP + resistances) -> armor/magic penetration, % health damage.
export const TANK = set(`
Chogath DrMundo Malphite Maokai Ornn Rammus Sejuani Sion TahmKench Zac Amumu Nautilus Leona Alistar Braum
Poppy KSante Shen Skarner Rell Taric Galio Volibear Nunu Gragas Thresh Blitzcrank Singed Udyr
`);

// Champions that become something else during the game. Until the player says which form it is, the
// lists above apply (they cover every form).
export const FORMS = {
  Kayn: {
    red: { heal: true, burst: false }, // Rhaast: drains in long fights
    blue: { heal: false, burst: true }, // Shadow Assassin: almost no healing
  },
};

// Classify one champion. Curated lists win; the LoL Wiki profile (official ratings/damage type)
// fills the gaps (e.g. brand-new champions), and Data Dragon tags are the last resort.
export function traits(champ, wiki = null, form = null) {
  const id = champ.id;
  const tags = champ.tags || [];
  let ap;
  if (AP.has(id)) ap = 1;
  else if (MIXED.has(id)) ap = 0.5;
  else if (wiki?.adaptive) ap = wiki.adaptive === 'Magic' ? 1 : 0;
  else if (!champ.info) ap = 0;
  else if (champ.info.magic > champ.info.attack + 1) ap = 1;
  else if (Math.abs(champ.info.magic - champ.info.attack) <= 1 && tags.includes('Mage')) ap = 0.5;
  else ap = 0;
  const known = AP.has(id) || MIXED.has(id) || HEAL.has(id) || CC.has(id) || TANK.has(id) || BURST.has(id) || AUTOS.has(id);
  return {
    id,
    ap,
    ad: 1 - ap,
    heal: HEAL.has(id),
    shield: SHIELD.has(id),
    cc: CC.has(id) || (!known && wiki?.control >= 3),
    burst: BURST.has(id) || tags[0] === 'Assassin' || (!known && wiki?.tags?.includes('Burst') && wiki?.damage >= 3),
    autos: AUTOS.has(id) || tags[0] === 'Marksman',
    tank: TANK.has(id) || (tags[0] === 'Tank' && (champ.info?.defense ?? 0) >= 6) || (!known && wiki?.toughness >= 3),
    ...FORMS[id]?.[form],
  };
}
