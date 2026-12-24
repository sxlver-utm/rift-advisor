// Rift Advisor - frontend
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// ---------------------------------------------------------------- i18n
const I18N = {
  en: {
    tabBuild: 'Build', tabTier: 'Tier list', tabPatch: 'Patch notes', import: 'Import from client', importTitle: 'Read champion select from the running League client (read-only)',
    yourPick: 'Your pick', enemyTeam: 'Enemy team', dragHint: 'Drag to swap lanes', dragKeys: 'Keyboard: Shift + left or right arrow', clear: 'Clear', auto: 'Auto', add: (r) => `Add ${r}`, pickYours: 'Pick your champion', sources: 'Sources',
    search: 'Search champions', all: 'All', Fighter: 'Fighter', Tank: 'Tank', Mage: 'Mage', Assassin: 'Assassin', Marksman: 'Marksman', Support: 'Support',
    noChamp: 'No champion matches that search.', emptyTitle: 'Who are you playing?',
    emptySub: 'Pick your champion to get the strongest build in the current meta. Add the enemy team and it adapts to your game.',
    popular: 'Popular right now', loadingData: 'Downloading game data. The first start takes a few seconds.', dataFail: 'Game data could not be downloaded. Check your internet connection.', retry: 'Try again',
    loadErr: 'The build could not be loaded', patch: 'Patch', updatedAgo: (t) => `updated ${t}`,
    ago: (m) => (m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`),
    winRate: 'Win rate', games: 'Games', rank: 'Rank', roleShare: 'Played in this role', compare: 'Compare on coachless.gg',
    kaynForm: "Kayn's form", kaynForms: { '': 'No form yet', red: 'Red (Rhaast)', blue: 'Blue (Shadow Assassin)' },
    finalBuild: 'Your build', adaptedNote: (n) => `Adapted to ${n} enemy ${n === 1 ? 'champion' : 'champions'}`, metaNote: 'Current meta. Add enemies to adapt it.',
    stTitle: (c) => `Ways to build ${c}`, stFor: (a, e) => `Ranked for this game: ${[a ? `${a} ${a === 1 ? 'teammate' : 'teammates'}` : '', e ? `${e} ${e === 1 ? 'enemy' : 'enemies'}` : ''].filter(Boolean).join(', ')}`, stAdd: 'Add both teams above to rank them for your game', stAddAllies: 'Add your teammates in the lane row above and the ranking counts your team too.', stWide: 'all ranks', stVerdict: { best: 'Best for this game', good: 'Good here', ok: 'Playable', weak: 'Weak here' }, stMain: 'Most played', stShare: (p) => `${p}% of builds`, stSmall: 'small sample', stFor1: 'For', stAgainst: 'Against', stNote: 'Win rates here count games that reached three finished items, so they run higher than the champion\'s overall rate.', stNeutral: 'Nothing in either team speaks for or against this build.', stLike: (n) => `Otherwise it does the same job as the ${n} build.`, stSkills: 'This is the most played order across all builds. The statistics do not split skills by build.',
    alreadyGood: 'This build already covers the enemy team.', instead: (a, b) => `${a} instead of ${b}`, boots: 'Boots', core: 'Core', then: 'Then', total: 'Full build cost', goldPath: 'Gold spent when each item is done',
    starting: 'Start', coreBuilds: 'Most successful core builds', bootsTitle: 'Boots', noBoots: 'No boots', options: 'Fourth, fifth and sixth item', slotN: (n) => `${n}th item`,
    situational: 'Situational', also: 'Also consider',
    runes: 'Runes', runeAlts: 'Other rune pages', skills: 'Skill order', priority: 'Max order', abilities: 'Abilities', hoverPlay: 'Hover an ability to play its preview.',
    passive: 'Passive', cooldown: 'Cooldown', cost: 'Cost', range: 'Range', spells: 'Summoner spells',
    tips: 'How to win this game', forThisGame: 'For this game', howToPlay: (c) => `Playing ${c}`, vsEach: 'Against each enemy',
    enemyAnalysis: 'Enemy team', physical: 'Physical', magic: 'Magic', balanced: 'No standout threat in this composition.',
    noEnemies: 'Add enemy champions above, or import them from the client, for item swaps and matchup advice.',
    laneMatchup: 'Your lane', vs: 'vs', viewBuild: 'Build', viewCounters: 'Counters', viewTabs: 'Build or counters', ctHard: 'Hardest lane matchups', ctEasy: 'Easiest lane matchups', ctAll: (n) => `Every lane opponent (${n})`, ctOtherHard: 'Hardest from other lanes', ctOtherEasy: 'Easiest from other lanes', ctOtherNote: 'Your win rate when they are on the enemy team in another lane', ctVsAvg: (d) => `${d > 0 ? '+' : ''}${d} vs your average`, ctNote: (c, l, avg) => `${c}'s win rate against each ${l} opponent. ${c} averages ${avg}% across all of them, colours compare to that.`, ctSource: 'Source: U.GG matchups (coachless.gg has no matchup data).', ctSortHard: 'Hardest first', ctSortPlayed: 'Most played', ctPick: 'Set as enemy and show the adapted build', ctEmpty: 'Not enough games in this lane yet.', ctLoadErr: 'Counters could not be loaded', tabCounters: 'Counters', lkSub: 'Look up any champion. Your pick and the lineup stay as they are.', lkTitle: 'Whose counters?', lkPick: 'Pick a champion', lkChange: 'Change champion', lkOpen: (c) => `Show ${c}'s counters`, lkHard: (c) => `Strongest against ${c}`, lkEasy: (c) => `Weakest against ${c}`, lkOtherHard: 'Strongest from other lanes', lkOtherEasy: 'Weakest from other lanes', lkOtherNote: (c) => `${c}'s win rate when they are on the enemy team in another lane`, lkVsAvg: (d) => `${d > 0 ? '+' : ''}${d} vs average`, matchups: 'Lane matchups', easiest: 'Easiest', hardest: 'Hardest', setLane: 'Set as your lane opponent',
    teammates: (r) => `Best ${r} teammates`, popularDuo: 'Most common', profile: 'Champion profile',
    ratings: { damage: 'Damage', toughness: 'Toughness', control: 'Control', mobility: 'Mobility', utility: 'Utility' },
    difficulty: 'Difficulty', damageType: 'Damage', rangeType: 'Range', resource: 'Resource', released: 'Released', lastChanged: 'Last changed',
    patchChanges: (p) => `Changed in patch ${p}`, readNotes: 'Read the patch notes', changedTag: (p) => `Changed in ${p}`, changedNow: 'Changed this patch',
    lowSample: 'Small sample', offRole: 'Rare role', fallbackRank: (r) => `Few ${r} games, broader rank used`,
    tierSub: (p, r) => `Patch ${p} · ${r} · ranked solo/duo, all regions`, champion: 'Champion', pickRate: 'Pick rate', banRate: 'Ban rate', tierEmpty: 'No data for this rank yet.', tierTop: (r) => `Five strongest in ${r}`, sortBy: (c) => `Sort by ${c}: click again to reverse, a third time to reset`,
    patchTitle: (p) => `Patch ${p}`, patchSub: (n) => `${n} champions changed. Click one to open its build.`, patchKinds: { buff: 'Buffs', nerf: 'Nerfs', adjust: 'Adjustments' }, patchMissing: 'The official notes for this patch are not available yet.',
    openBuild: 'Open build', imported: (c, a, n) => `Imported ${c || 'your team'}, ${a} ${a === 1 ? 'teammate' : 'teammates'} and ${n} ${n === 1 ? 'enemy' : 'enemies'}`, itemChoices: 'Item choices', itemChoicesSub: 'what players pick at each step', lanesEstimated: 'enemy lanes worked out from this patch\'s play rates',
    threats: { heal: 'Heavy healing', tanks: 'Tanks', shield: 'Shields', ap: 'Magic damage', ad: 'Physical damage', autos: 'Auto-attackers', burst: 'Burst and assassins', cc: 'Crowd control' },
    roles: { top: 'Top', jungle: 'Jungle', mid: 'Mid', adc: 'ADC', support: 'Support' },
    gamesN: (n) => `${n} games`, skinOf: (n, i) => `Skin ${i} of ${n}`, prevSkin: 'Previous skin', nextSkin: 'Next skin', skinsBtn: 'Skins', skinsTitle: (c, n) => `${c} skins (${n})`, chromasN: (n) => `${n} chromas`, baseColors: 'Original colours', closeSkins: 'Close skins', rarity: { epic: 'Epic', legendary: 'Legendary', mythic: 'Mythic', ultimate: 'Ultimate', transcendent: 'Transcendent', exalted: 'Exalted' }, legacy: 'Legacy',
    refresh: 'Refresh data', refreshing: 'Refreshing all statistics…', newPatch: (v) => `New patch ${v} installed. Data reloaded.`,
    status: (p, s, t) => `Game data ${p} · statistics ${s} · ${t}`,
    removeX: (c) => `Remove ${c}`, change: 'Change',
    tabGames: 'My games', lanes: 'Lane', ranksTitle: 'Ranks to include', presets: 'Presets', useMyRank: 'Use my rank', myRankHint: 'Reads your solo/duo rank from the League client', apply: 'Done',
    allRanks: 'All ranks', ranksN: (n) => `${n} ranks`, noClient: 'Open the League client to read your rank.',
    liteTitle: 'Light mode', liteDesc: 'For playing with the app open. Removes splash art, skins, clips and animations, hides the secondary panels, stops all background work, and closes the server about 3 minutes after the window.', settings: 'Settings', clTitle: 'coachless.gg second opinion', clDesc: 'Compares and combines its builds (win probability added) with U.GG. Slower the first time for each champion.',
    sourcesTitle: 'Sources compared', agreeText: (p) => `${p}% of the items in this build are also recommended by coachless.gg.`, keystone: 'Keystone', coreItems: 'Core', spellsShort: 'Spells', starterShort: 'Start', clLate: 'coachless late items',
    loadingSources: 'Asking coachless.gg for a second opinion…', both: 'Recommended by U.GG and coachless.gg', ugg: 'U.GG', coachless: 'coachless.gg', bestOf: 'Best of both sources',
    abilityClick: 'Click an ability to watch it in a window you can drag and resize.', noVideo: 'No preview clip for this ability.',
    gamesEmptyTitle: 'Your games appear here', gamesEmptyOff: 'Open the League client once. Rift Advisor reads your recent match history from it (read-only) and keeps the games, so insights work later even with the client closed.',
    gamesEmptyOn: 'No Summoner\'s Rift games found in your recent history yet. Play a game and it shows up here automatically.',
    sync: 'Sync now', syncing: 'Syncing…', lastSync: (t) => `Synced ${t}`, clientOff: 'Client closed: showing stored games',
    impact: 'Impact', place: (n) => `#${n} of 10`, gamesPlayed: 'Games', avgImpact: 'Average impact', kpShort: 'Kill participation', csPerMin: 'CS/min', visionPm: 'Vision/min', mvps: 'Best in game',
    impactTrend: 'Impact, last 20 games', yourChamps: 'Your champions', patterns: 'Patterns', patternsSub: 'your last 20 games', noPatterns: 'Patterns appear after 6 games.',
    vsOpp: (c) => `vs ${c}`, scoreboard: 'Scoreboard', coachTips: 'What stood out', momentGood: 'Went well', momentBad: 'Cost you', nextGame: 'Next game', quietGame: 'Nothing in this game stood out from your usual.', mapLabel: (k, d) => `Map of your ${k} kills and ${d} deaths`, evKill: (c, a) => `You killed ${c}${a ? ` with ${a}` : ''}`, evDeath: (c, a) => `${c} killed you${a ? ` with ${a}` : ''}`, evExec: 'You died without an enemy champion', evAssist: (c) => `Assist on ${c}`, legendKill: 'Kills', legendDeath: 'Deaths', legendAssist: 'Assists', cmpYou: 'You', cmpAvg: 'Your usual', cmp: { csm: 'CS per minute', kp: 'Kill participation', dmg: 'Team damage share', dpm: 'Damage per minute', obj: 'Objective damage share', vision: 'Vision per minute', kda: 'KDA' }, duration: (m) => `${m} min`,
    dayRecord: (w, l) => `${w} ${w === 1 ? 'win' : 'wins'}, ${l} ${l === 1 ? 'loss' : 'losses'}`, win: 'Victory', loss: 'Defeat', remake: 'Remake', remakeNote: 'Not counted in your stats', wr: 'WR',
    upd: { title: (v) => `Rift Advisor ${v} is available`, text: 'Your saved games and settings are kept.', now: 'Update now', later: 'Later', working: 'Updating… the app restarts by itself in a few seconds.', done: (v) => `Updated to ${v}`, fail: 'The update failed', kept: 'Your current version was kept and still works.', auto: 'Automatic updates', autoDesc: 'New versions install by themselves when the app opens.' },
    mpTitle: 'Lane matchups', mpHint: 'Add your teammates, then open a lane to see how to play it', mpClear: 'Clear teammates', mpAddAlly: (r) => `Add your ${r}`, mpChangeAlly: (c, r) => `Change teammate: ${c} (${r})`, mpOpen: (r, a, b) => `Open the ${r} plan: ${a || 'no teammate yet'} against ${b || 'no enemy yet'}`, mpPlan: 'See plan', mpNoData: 'No win rate yet', mpWr: (c, n) => `${c} win rate, ${n} games`, mpSmall: 'small sample',
    mpKinds: { as: (c) => `Playing ${c}`, vs: (c) => `Against ${c}`, edge: () => 'In this matchup', duo: (c) => `With ${c}`, gank: () => 'Where to gank first', cover: () => 'Where to expect them' },
    mpNeedAlly: (r) => `Pick your ${r} to get the plan for this lane.`, mpNeedEnemy: (r) => `Pick the enemy ${r} to get the plan for this lane.`, mpNeedBoth: 'Nobody is on this lane yet. Pick both champions, or import them from champion select.', mpAddEnemy: (r) => `Add enemy ${r}`, mpErr: 'The lane plans could not be loaded',
    lcu: { 'riot-only': 'The Riot Client is open, but League is not. Press Play on League of Legends, then import again.', 'not-running': 'League of Legends is not open. Open it, enter champion select, then import.', 'league-starting': 'League is still starting - try again in a few seconds.', 'no-champselect': 'League is open, but you are not in champion select yet. Import during champion select.' },
  },
  ro: {
    tabBuild: 'Build', tabTier: 'Tier list', tabPatch: 'Patch notes', import: 'Importa din client', importTitle: 'Citeste champion select din clientul LoL pornit (doar citire)',
    yourPick: 'Campionul tau', enemyTeam: 'Echipa adversa', dragHint: 'Trage ca sa schimbi linia', dragKeys: 'Tastatura: Shift + sageata stanga sau dreapta', clear: 'Sterge', auto: 'Auto', add: (r) => `Adauga ${r}`, pickYours: 'Alege campionul tau', sources: 'Surse',
    search: 'Cauta campioni', all: 'Toti', Fighter: 'Fighter', Tank: 'Tank', Mage: 'Mage', Assassin: 'Asasin', Marksman: 'Marksman', Support: 'Support',
    noChamp: 'Niciun campion nu se potriveste.', emptyTitle: 'Pe cine joci?',
    emptySub: 'Alege campionul ca sa primesti cel mai bun build din meta-ul curent. Adauga echipa adversa si build-ul se adapteaza meciului tau.',
    popular: 'Populari acum', loadingData: 'Se descarca datele jocului. Prima pornire dureaza cateva secunde.', dataFail: 'Datele jocului nu au putut fi descarcate. Verifica internetul.', retry: 'Incearca din nou',
    loadErr: 'Build-ul nu a putut fi incarcat', patch: 'Patch', updatedAgo: (t) => `actualizat ${t}`,
    ago: (m) => (m < 1 ? 'acum' : m < 60 ? `acum ${m} min` : m < 1440 ? `acum ${Math.round(m / 60)} h` : `acum ${Math.round(m / 1440)} zile`),
    winRate: 'Win rate', games: 'Meciuri', rank: 'Rang', roleShare: 'Jucat pe acest rol', compare: 'Compara pe coachless.gg',
    kaynForm: 'Forma lui Kayn', kaynForms: { '': 'Inca fara forma', red: 'Rosu (Rhaast)', blue: 'Albastru (Shadow Assassin)' },
    finalBuild: 'Build-ul tau', adaptedNote: (n) => `Adaptat la ${n} ${n === 1 ? 'inamic' : 'inamici'}`, metaNote: 'Meta curent. Adauga inamicii ca sa-l adaptezi.',
    stTitle: (c) => `Build-uri pentru ${c}`, stFor: (a, e) => `Ordonate pentru acest meci: ${[a ? `${a} ${a === 1 ? 'coechipier' : 'coechipieri'}` : '', e ? `${e} ${e === 1 ? 'inamic' : 'inamici'}` : ''].filter(Boolean).join(', ')}`, stAdd: 'Adauga ambele echipe mai sus ca sa le ordonezi pentru meciul tau', stAddAllies: 'Adauga coechipierii pe linii, mai sus, iar ordinea tine cont si de echipa ta.', stWide: 'toate rangurile', stVerdict: { best: 'Cel mai bun aici', good: 'Bun aici', ok: 'Merge', weak: 'Slab aici' }, stMain: 'Cel mai jucat', stShare: (p) => `${p}% din build-uri`, stSmall: 'putine meciuri', stFor1: 'Pentru', stAgainst: 'Contra', stNote: 'Win rate-urile de aici numara meciurile ajunse la trei iteme complete, deci sunt mai mari decat cel general al campionului.', stNeutral: 'Nimic din cele doua echipe nu e pentru sau contra acestui build.', stLike: (n) => `In rest face acelasi lucru ca build-ul ${n}.`, stSkills: 'Aceasta e ordinea cea mai jucata din toate build-urile. Statisticile nu separa abilitatile pe build.',
    alreadyGood: 'Build-ul acopera deja echipa adversa.', instead: (a, b) => `${a} in loc de ${b}`, boots: 'Boots', core: 'Core', then: 'Apoi', total: 'Cost total', goldPath: 'Aurul cheltuit cand e gata fiecare item',
    starting: 'Start', coreBuilds: 'Cele mai bune build-uri core', bootsTitle: 'Boots', noBoots: 'Fara boots', options: 'Al patrulea, al cincilea si al saselea item', slotN: (n) => `Item ${n}`,
    situational: 'Situationale', also: 'Ia in calcul si',
    runes: 'Rune', runeAlts: 'Alte pagini de rune', skills: 'Ordinea abilitatilor', priority: 'Ordinea de max', abilities: 'Abilitati', hoverPlay: 'Tine mouse-ul pe o abilitate ca sa vezi clipul.',
    passive: 'Pasiva', cooldown: 'Cooldown', cost: 'Cost', range: 'Raza', spells: 'Summoner spells',
    tips: 'Cum castigi acest meci', forThisGame: 'Pentru acest meci', howToPlay: (c) => `Cum joci ${c}`, vsEach: 'Contra fiecarui inamic',
    enemyAnalysis: 'Echipa adversa', physical: 'Fizic', magic: 'Magic', balanced: 'Nicio amenintare iesita din comun.',
    noEnemies: 'Adauga campionii inamici mai sus, sau importa-i din client, pentru swap-uri de iteme si sfaturi de matchup.',
    laneMatchup: 'Linia ta', vs: 'vs', viewBuild: 'Build', viewCounters: 'Countere', viewTabs: 'Build sau countere', ctHard: 'Cele mai grele meciuri pe linie', ctEasy: 'Cele mai usoare meciuri pe linie', ctAll: (n) => `Toti adversarii de pe linie (${n})`, ctOtherHard: 'Cele mai grele de pe alte linii', ctOtherEasy: 'Cele mai usoare de pe alte linii', ctOtherNote: 'Rata ta de victorie cand ei sunt in echipa adversa, pe alta linie', ctVsAvg: (d) => `${d > 0 ? '+' : ''}${d} fata de media ta`, ctNote: (c, l, avg) => `Rata de victorie a lui ${c} contra fiecarui adversar de ${l}. Media lui ${c} contra tuturor e ${avg}%, culorile compara cu ea.`, ctSource: 'Sursa: meciurile U.GG (coachless.gg nu are date pe meciuri directe).', ctSortHard: 'Cele mai grele primele', ctSortPlayed: 'Cele mai jucate', ctPick: 'Pune-l ca adversar si vezi build-ul adaptat', ctEmpty: 'Inca nu sunt destule meciuri pe aceasta linie.', ctLoadErr: 'Counterele nu au putut fi incarcate', tabCounters: 'Countere', lkSub: 'Cauta orice campion. Alegerea ta si echipele raman neschimbate.', lkTitle: 'Countere pentru cine?', lkPick: 'Alege un campion', lkChange: 'Schimba campionul', lkOpen: (c) => `Arata counterele lui ${c}`, lkHard: (c) => `Cei mai buni contra lui ${c}`, lkEasy: (c) => `Cei mai slabi contra lui ${c}`, lkOtherHard: 'Cei mai buni de pe alte linii', lkOtherEasy: 'Cei mai slabi de pe alte linii', lkOtherNote: (c) => `Rata de victorie a lui ${c} cand ei sunt in echipa adversa, pe alta linie`, lkVsAvg: (d) => `${d > 0 ? '+' : ''}${d} fata de medie`, matchups: 'Matchup-uri pe linie', easiest: 'Cele mai usoare', hardest: 'Cele mai grele', setLane: 'Pune-l ca adversar pe linie',
    teammates: (r) => `Cei mai buni coechipieri ${r}`, popularDuo: 'Cei mai des', profile: 'Profilul campionului',
    ratings: { damage: 'Damage', toughness: 'Rezistenta', control: 'Control', mobility: 'Mobilitate', utility: 'Utilitate' },
    difficulty: 'Dificultate', damageType: 'Damage', rangeType: 'Raza', resource: 'Resursa', released: 'Lansat', lastChanged: 'Ultima modificare',
    patchChanges: (p) => `Modificat in patch ${p}`, readNotes: 'Citeste patch notes', changedTag: (p) => `Modificat in ${p}`, changedNow: 'Modificat in acest patch',
    lowSample: 'Esantion mic', offRole: 'Rol rar', fallbackRank: (r) => `Putine meciuri in ${r}, folosesc un rang mai larg`,
    tierSub: (p, r) => `Patch ${p} · ${r} · ranked solo/duo, toate regiunile`, champion: 'Campion', pickRate: 'Pick rate', banRate: 'Ban rate', tierEmpty: 'Nu exista date pentru acest rang.', tierTop: (r) => `Cei mai puternici cinci pe ${r}`, sortBy: (c) => `Sorteaza dupa ${c}: inca un click inverseaza, al treilea revine la ordinea initiala`,
    patchTitle: (p) => `Patch ${p}`, patchSub: (n) => `${n} campioni modificati. Click pe unul ca sa-i deschizi build-ul.`, patchKinds: { buff: 'Buff-uri', nerf: 'Nerf-uri', adjust: 'Ajustari' }, patchMissing: 'Notele oficiale pentru acest patch nu sunt disponibile inca.',
    openBuild: 'Deschide build-ul', imported: (c, a, n) => `Am importat ${c || 'echipa ta'}, ${a} ${a === 1 ? 'coechipier' : 'coechipieri'} si ${n} ${n === 1 ? 'inamic' : 'inamici'}`, itemChoices: 'Alegeri de iteme', itemChoicesSub: 'ce aleg jucatorii la fiecare pas', lanesEstimated: 'liniile inamicilor deduse din ratele de joc ale patch-ului',
    threats: { heal: 'Heal mare', tanks: 'Tancuri', shield: 'Scuturi', ap: 'Damage magic', ad: 'Damage fizic', autos: 'Auto-atac', burst: 'Burst si asasini', cc: 'Crowd control' },
    roles: { top: 'Top', jungle: 'Jungle', mid: 'Mid', adc: 'ADC', support: 'Support' },
    gamesN: (n) => `${n} meciuri`, skinOf: (n, i) => `Skin ${i} din ${n}`, prevSkin: 'Skin anterior', nextSkin: 'Skin urmator', skinsBtn: 'Skin-uri', skinsTitle: (c, n) => `Skin-urile lui ${c} (${n})`, chromasN: (n) => `${n} chrome`, baseColors: 'Culorile originale', closeSkins: 'Inchide skin-urile', rarity: { epic: 'Epic', legendary: 'Legendar', mythic: 'Mitic', ultimate: 'Ultimate', transcendent: 'Transcendent', exalted: 'Exalted' }, legacy: 'Legacy',
    refresh: 'Actualizeaza datele', refreshing: 'Actualizez toate statisticile…', newPatch: (v) => `Patch nou ${v} instalat. Date reincarcate.`,
    status: (p, s, t) => `Date joc ${p} · statistici ${s} · ${t}`,
    removeX: (c) => `Sterge ${c}`, change: 'Schimba',
    tabGames: 'Meciurile mele', lanes: 'Linie', ranksTitle: 'Rangurile incluse', presets: 'Presetari', useMyRank: 'Rangul meu', myRankHint: 'Citeste rangul tau solo/duo din clientul LoL', apply: 'Gata',
    allRanks: 'Toate rangurile', ranksN: (n) => `${n} ranguri`, noClient: 'Deschide clientul LoL ca sa-ti citesc rangul.',
    liteTitle: 'Mod usor', liteDesc: 'Pentru cand joci cu aplicatia deschisa. Scoate splash-urile, skin-urile, clipurile si animatiile, ascunde panourile secundare, opreste tot ce ruleaza in fundal si inchide serverul la vreo 3 minute dupa fereastra.', settings: 'Setari', clTitle: 'A doua opinie de la coachless.gg', clDesc: 'Compara si combina build-urile lor (win probability added) cu U.GG. Mai lent prima data pentru fiecare campion.',
    sourcesTitle: 'Comparatia surselor', agreeText: (p) => `${p}% din itemele acestui build sunt recomandate si de coachless.gg.`, keystone: 'Keystone', coreItems: 'Core', spellsShort: 'Spells', starterShort: 'Start', clLate: 'Iteme tarzii coachless',
    loadingSources: 'Cer o a doua opinie de la coachless.gg…', both: 'Recomandat de U.GG si coachless.gg', ugg: 'U.GG', coachless: 'coachless.gg', bestOf: 'Ce e mai bun din ambele surse',
    abilityClick: 'Click pe o abilitate ca s-o vezi intr-o fereastra pe care o poti muta si mari.', noVideo: 'Nu exista clip pentru aceasta abilitate.',
    gamesEmptyTitle: 'Meciurile tale apar aici', gamesEmptyOff: 'Deschide clientul LoL o data. Rift Advisor citeste istoricul recent (doar citire) si pastreaza meciurile, ca analiza sa mearga si cu clientul inchis.',
    gamesEmptyOn: 'Nu am gasit inca meciuri pe Summoner\'s Rift in istoricul recent. Joaca un meci si apare aici automat.',
    sync: 'Sincronizeaza', syncing: 'Sincronizez…', lastSync: (t) => `Sincronizat ${t}`, clientOff: 'Client inchis: arat meciurile salvate',
    impact: 'Impact', place: (n) => `#${n} din 10`, gamesPlayed: 'Meciuri', avgImpact: 'Impact mediu', kpShort: 'Kill participation', csPerMin: 'CS/min', visionPm: 'Vision/min', mvps: 'Cel mai bun din meci',
    impactTrend: 'Impact, ultimele 20 de meciuri', yourChamps: 'Campionii tai', patterns: 'Tipare', patternsSub: 'ultimele 20 de meciuri', noPatterns: 'Tiparele apar dupa 6 meciuri.',
    vsOpp: (c) => `vs ${c}`, scoreboard: 'Tabela', coachTips: 'Ce a iesit in evidenta', momentGood: 'A mers bine', momentBad: 'Te-a costat', nextGame: 'Meciul urmator', quietGame: 'Nimic din meciul asta nu a iesit din obisnuitul tau.', mapLabel: (k, d) => `Harta cu ${k} kill-uri si ${d} morti`, evKill: (c, a) => `Ai omorat ${c}${a ? ` cu ${a}` : ''}`, evDeath: (c, a) => `${c} te-a omorat${a ? ` cu ${a}` : ''}`, evExec: 'Ai murit fara un campion inamic', evAssist: (c) => `Assist la ${c}`, legendKill: 'Kill-uri', legendDeath: 'Morti', legendAssist: 'Assist-uri', cmpYou: 'Tu', cmpAvg: 'De obicei', cmp: { csm: 'CS pe minut', kp: 'Participare la kill-uri', dmg: 'Procent din damage-ul echipei', dpm: 'Damage pe minut', obj: 'Procent din damage-ul la obiective', vision: 'Vision pe minut', kda: 'KDA' }, duration: (m) => `${m} min`,
    dayRecord: (w, l) => `${w} ${w === 1 ? 'victorie' : 'victorii'}, ${l} ${l === 1 ? 'infrangere' : 'infrangeri'}`, win: 'Victorie', loss: 'Infrangere', remake: 'Remake', remakeNote: 'Nu intra in statistici', wr: 'WR',
    upd: { title: (v) => `Rift Advisor ${v} e disponibil`, text: 'Meciurile salvate si setarile raman.', now: 'Actualizeaza acum', later: 'Mai tarziu', working: 'Actualizez… aplicatia se reporneste singura in cateva secunde.', done: (v) => `Actualizat la ${v}`, fail: 'Actualizarea a esuat', kept: 'Am pastrat versiunea curenta, care merge in continuare.', auto: 'Actualizari automate', autoDesc: 'Versiunile noi se instaleaza singure cand deschizi aplicatia.' },
    mpTitle: 'Matchup-uri pe linii', mpHint: 'Adauga coechipierii, apoi deschide o linie ca sa vezi cum se joaca', mpClear: 'Sterge coechipierii', mpAddAlly: (r) => `Adauga ${r} din echipa ta`, mpChangeAlly: (c, r) => `Schimba coechipierul: ${c} (${r})`, mpOpen: (r, a, b) => `Deschide planul pentru ${r}: ${a || 'fara coechipier'} contra ${b || 'fara inamic'}`, mpPlan: 'Vezi planul', mpNoData: 'Inca fara win rate', mpWr: (c, n) => `win rate ${c}, ${n} meciuri`, mpSmall: 'esantion mic',
    mpKinds: { as: (c) => `Cum joci ${c}`, vs: (c) => `Contra ${c}`, edge: () => 'In acest matchup', duo: (c) => `Impreuna cu ${c}`, gank: () => 'Unde faci primele gank-uri', cover: () => 'Unde sa te astepti la ei' },
    mpNeedAlly: (r) => `Alege campionul tau de ${r} ca sa vezi planul liniei.`, mpNeedEnemy: (r) => `Alege inamicul de ${r} ca sa vezi planul liniei.`, mpNeedBoth: 'Nu e nimeni pe linia asta. Alege ambii campioni sau importa-i din champion select.', mpAddEnemy: (r) => `Adauga ${r} inamic`, mpErr: 'Planurile nu au putut fi incarcate',
    lcu: { 'riot-only': 'Riot Client e deschis, dar League nu. Apasa Play la League of Legends, apoi importa din nou.', 'not-running': 'League of Legends nu e deschis. Deschide-l, intra in champion select, apoi importa.', 'league-starting': 'League inca porneste - incearca din nou in cateva secunde.', 'no-champselect': 'League e deschis, dar nu esti inca in champion select. Importa in timpul champion select.' },
  },
};

const TIERS = ['iron', 'bronze', 'silver', 'gold', 'platinum', 'emerald', 'diamond', 'master', 'grandmaster', 'challenger'];
const TIER_LABEL = { iron: 'Iron', bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', emerald: 'Emerald', diamond: 'Diamond', master: 'Master', grandmaster: 'Grandmaster', challenger: 'Challenger' };
const PRESETS = [['all', 'iron'], ['Platinum+', 'platinum'], ['Emerald+', 'emerald'], ['Diamond+', 'diamond'], ['Master+', 'master']];
const DEFAULT_TIERS = TIERS.slice(TIERS.indexOf('emerald'));
const ROLE_KEYS = ['top', 'jungle', 'mid', 'adc', 'support'];
const CLASSES = ['', 'Fighter', 'Tank', 'Mage', 'Assassin', 'Marksman', 'Support'];
const DD = 'https://ddragon.leagueoflegends.com/cdn';
const CD = 'https://raw.communitydragon.org/latest/plugins';
const ROLE_ICON = (r) => `${CD}/rcp-fe-lol-clash/global/default/assets/images/position-selector/positions/icon-position-${{ top: 'top', jungle: 'jungle', mid: 'middle', adc: 'bottom', support: 'utility' }[r]}.png`;
// Riot's own rarity gems (the icons the client shows on skins): epic, legendary, mythic, ultimate, transcendent, exalted
const GEMS = new Set(['epic', 'legendary', 'mythic', 'ultimate', 'transcendent', 'exalted']);
const GEM_ICON = (r) => `${CD}/rcp-be-lol-game-data/global/default/v1/rarity-gem-icons/${r}.png`;
const gemImg = (r, label) => (GEMS.has(r) ? `<img class="gem" src="${GEM_ICON(r)}" alt="${esc(label || r)}" title="${esc(label || r)}">` : '');
const RANK_ICON = (t) => `${CD}/rcp-fe-lol-static-assets/global/default/images/ranked-mini-crests/${TIERS.includes(t) ? t : 'unranked'}.svg`;
const VIDEO = (key, k) => {
  const id = String(key).padStart(4, '0');
  return `https://d28xe8vt774jo5.cloudfront.net/champion-abilities/${id}/ability_${id}_${k}1`;
};

// ---------------------------------------------------------------- state
const read = (k, d) => {
  try {
    const v = JSON.parse(localStorage.getItem(k));
    return v ?? d;
  } catch {
    return d;
  }
};
const S = {
  data: null,
  lang: ['en', 'ro'].includes(read('lang')) ? read('lang') : 'en',
  tiers: Array.isArray(read('tiers')) && read('tiers').filter((t) => TIERS.includes(t)).length ? TIERS.filter((t) => read('tiers').includes(t)) : [...DEFAULT_TIERS],
  lite: read('lite', false) === true, // light mode: no art, no motion, no background work
  cl: read('cl', null), // null = not chosen yet: use the install's default (/api/config)
  roleFilter: '',
  champRoles: null,
  games: null,
  player: null,
  me: typeof read('me') === 'string' ? read('me') : null,
  role: ROLE_KEYS.includes(read('role')) ? read('role') : '',
  enemies: read('enemies', {}),
  allies: read('allies', {}), // teammates by lane; team() says who really stands where
  allyLanes: {}, // like lanes below, for teammates
  lanes: {}, // champion -> lane you chose by hand; a new import of the same game keeps it
  style: read('style', null), // the way to build you picked: { champ, role, id }, only for that champion and lane
  kayn: read('kayn', ''), // the form an enemy Kayn took this game: '' | 'red' | 'blue'
  skins: read('skins', {}),
  chromas: read('chromas', {}),
  build: null,
  tierRole: 'mid',
  tierSort: (() => { const v = read('tierSort'); return v && typeof v === 'object' && 'key' in v ? v : { key: null, dir: 'desc' }; })(),
  tierCache: {},
  patchNotes: null,
  pickTarget: null,
  classFilter: '',
  runeView: 0,
  buildView: read('buildView') === 'counters' ? 'counters' : 'build',
  counterSort: 'hard',
  counterCache: {},
  ctChamp: typeof read('ctChamp') === 'string' ? read('ctChamp') : null, // the Counters page's own champion and lane: never your pick
  ctRole: ROLE_KEYS.includes(read('ctRole')) ? read('ctRole') : '',
};
if (typeof S.enemies !== 'object' || Array.isArray(S.enemies)) S.enemies = {};
if (typeof S.allies !== 'object' || Array.isArray(S.allies)) S.allies = {};
const T = () => I18N[S.lang] || I18N.en;
const save = () => {
  ['lang', 'tiers', 'cl', 'lite', 'me', 'role', 'enemies', 'allies', 'style', 'kayn', 'skins', 'chromas', 'buildView', 'ctChamp', 'ctRole'].forEach((k) => localStorage.setItem(k, JSON.stringify(S[k])));
  localStorage.setItem('shell', firstPlaceholder()); // index.html paints this before app.js arrives
};

const img = {
  champ: (id) => `${DD}/${S.data.version}/img/champion/${S.data.champById[id]?.image || id + '.png'}`,
  splash: (id, n = 0) => `${DD}/img/champion/splash/${id}_${n}.jpg`,
  loading: (id, n = 0) => `${DD}/img/champion/loading/${id}_${n}.jpg`,
  item: (id) => `${DD}/${S.data.version}/img/item/${id}.png`,
  spell: (f) => `${DD}/${S.data.version}/img/spell/${f}`,
  passive: (f) => `${DD}/${S.data.version}/img/passive/${f}`,
  rune: (icon) => `${DD}/img/${icon}`,
};
const cname = (id) => S.data?.champById[id]?.name || id;
const iname = (id) => S.data?.items[id]?.name || `#${id}`;
const num = (n) => Number(n || 0).toLocaleString(S.lang === 'ro' ? 'ro-RO' : 'en-US');
const timeAgo = (iso) => T().ago(Math.max(0, Math.round((Date.now() - new Date(iso)) / 60000)));
const tiersKey = (t = S.tiers) => t.join(',');
// "All ranks", "Emerald+", "Gold – Emerald", "Gold, Diamond"
function tiersLabel(t = S.tiers) {
  if (!t?.length || t.length === TIERS.length) return T().allRanks;
  const idx = t.map((x) => TIERS.indexOf(x)).sort((a, b) => a - b);
  const contiguous = idx.every((v, i) => !i || v === idx[i - 1] + 1);
  if (contiguous && idx[idx.length - 1] === TIERS.length - 1 && idx.length > 1) return `${TIER_LABEL[TIERS[idx[0]]]}+`;
  if (idx.length === 1) return TIER_LABEL[TIERS[idx[0]]];
  if (contiguous) return `${TIER_LABEL[TIERS[idx[0]]]} – ${TIER_LABEL[TIERS[idx[idx.length - 1]]]}`;
  return idx.length <= 3 ? idx.map((i) => TIER_LABEL[TIERS[i]]).join(', ') : T().ranksN(idx.length);
}
// Compact label for the rail: "Emerald+" for a range up to Challenger, otherwise the usual label.
function tiersShort(t = S.tiers) {
  if (t.length === TIERS.length) return T().allRanks;
  const idx = t.map((x) => TIERS.indexOf(x)).sort((a, b) => a - b);
  const contiguous = idx.every((v, i) => !i || v === idx[i - 1] + 1);
  if (contiguous && idx[idx.length - 1] === TIERS.length - 1 && idx.length > 1) return `${TIER_LABEL[TIERS[idx[0]]]}+`;
  return idx.length === 1 ? TIER_LABEL[TIERS[idx[0]]] : T().ranksN(idx.length);
}
const tiersIcon = (t = S.tiers) => (t.length === TIERS.length ? RANK_ICON('unranked') : RANK_ICON(t[0]));
const wrClass = (w) => (w >= 51.5 ? 'good' : w < 48.5 ? 'bad' : '');
const wrBar = (w, span = 10) => {
  if (!S.lite) { // starts at 50% and grows towards the winning or the losing side; `span` points fill one half
    const d = Math.max(-1, Math.min(1, (w - 50) / span));
    return `<div class="wr-bar dv ${wrClass(w)}" aria-hidden="true"><i class="${d < 0 ? 'dn' : ''}" style="width:${(Math.abs(d) * 50).toFixed(1)}%"></i></div>`;
  }
  const pos = Math.max(0, Math.min(100, 50 + (w - 50) * 5)); // ±10% spans the whole bar
  return `<div class="wr-bar" aria-hidden="true"><i style="width:${pos}%;background:${w >= 50 ? 'var(--good)' : 'var(--bad)'}"></i></div>`;
};
const listBar = (w) => (S.lite ? '' : wrBar(w, 7)); // the same bar inside the short champion lists
// ---------------------------------------------------------------- motion helpers
// Pointer-driven depth (cards tilt, banner art drifts) is written as CSS variables once per frame;
// the browser only re-composites, nothing is laid out again. Loops pause while the window is hidden.
function bindAmbientMotion() {
  // only when hidden/minimised: pausing on blur could freeze an entrance at its invisible first frame
  const idle = () => document.documentElement.classList.toggle('idle', document.hidden);
  document.addEventListener('visibilitychange', idle);
  // an animated splash plays only while you can see it: paused when hidden, minimised or in the background
  const heroVideo = (e) => {
    const v = $('#heroVideo');
    if (!v) return;
    const away = document.hidden || e?.type === 'blur' || (e?.type !== 'focus' && !document.hasFocus());
    away ? v.pause() : v.play().catch(() => {});
  };
  document.addEventListener('visibilitychange', heroVideo);
  addEventListener('blur', heroVideo);
  addEventListener('focus', heroVideo);
  let raf = 0;
  let last = null;
  const reset = (el) => { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); };
  $('#draft').addEventListener('pointermove', (e) => {
    if (calm()) return;
    const card = e.target.closest('.card-slot:not(.empty)');
    if (last && last !== card) reset(last);
    last = card;
    if (!card) return;
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const r = card.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - 0.5;
      const y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty('--ry', `${(x * 10).toFixed(2)}deg`);
      card.style.setProperty('--rx', `${(-y * 8).toFixed(2)}deg`);
    });
  });
  $('#draft').addEventListener('pointerleave', () => { if (last) reset(last); last = null; });
  let raf2 = 0;
  $('#result').addEventListener('pointermove', (e) => {
    if (calm()) return;
    const hero = e.target.closest('.hero');
    if (!hero) return;
    cancelAnimationFrame(raf2);
    raf2 = requestAnimationFrame(() => {
      const r = hero.getBoundingClientRect();
      const art = hero.querySelector('.hero-art');
      art?.style.setProperty('--px', `${(((e.clientX - r.left) / r.width - 0.5) * -14).toFixed(1)}px`);
      art?.style.setProperty('--py', `${(((e.clientY - r.top) / r.height - 0.5) * -8).toFixed(1)}px`);
    });
  });
  $('#result').addEventListener('pointerout', (e) => {
    if (e.target.classList?.contains('hero') && !e.relatedTarget?.closest?.('.hero')) e.target.querySelector('.hero-art')?.style.removeProperty('--px');
  });
}
const calm = () => S.lite || matchMedia('(prefers-reduced-motion: reduce)').matches;
// Numbers roll up from zero once, when a new champion's page appears.
function countUp(root) {
  if (calm()) return;
  root.querySelectorAll('[data-count]').forEach((el) => {
    const end = Number(el.dataset.count);
    if (!Number.isFinite(end)) return;
    const dec = (String(el.dataset.count).split('.')[1] || '').length;
    const fmt = (v) => (dec ? v.toFixed(dec) : num(Math.round(v))) + (el.dataset.suffix || '');
    const t0 = performance.now();
    const dur = 900;
    const tick = (now) => {
      const k = Math.min(1, (now - t0) / dur);
      el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
      if (k < 1) requestAnimationFrame(tick);
    };
    el.textContent = fmt(0);
    requestAnimationFrame(tick);
  });
}
// Staggered entrance: each element gets its order as --i (capped so long lists do not drag).
function stagger(nodes, cap = 14) {
  [...nodes].forEach((el, i) => el.style.setProperty('--i', Math.min(i, cap)));
}
// Sliding underline under the active top tab.
function moveTabInk() {
  const ink = $('#tabInk');
  const on = $('.tab.active');
  if (!ink || !on) return;
  ink.style.setProperty('--y', `${on.offsetTop}px`);
  ink.style.setProperty('--h', `${on.offsetHeight}px`);
  ink.style.setProperty('--x', `${on.offsetLeft}px`);
  ink.style.setProperty('--w', `${on.offsetWidth}px`);
}

// ---------------------------------------------------------------- champion accent colour
// The app takes its accent from the champion's (skin's) art: a 24x44 sample of the loading image,
// done once per skin and cached. Hues are weighted by saturation and brightness, then the winner is
// normalised to a readable, luminous tone so every champion gets a colour that works on navy.
const DEFAULT_ACCENT = '#d9b46c';
const accentCache = new Map();
function applyAccent(c) {
  document.documentElement.style.setProperty('--accent', c || DEFAULT_ACCENT);
}
function setAccent(champ, num = 0) {
  if (!champ || S.lite) return applyAccent(null);
  const key = `${champ}_${num}`;
  if (accentCache.has(key)) return applyAccent(accentCache.get(key));
  const im = new Image();
  im.crossOrigin = 'anonymous';
  im.onload = () => {
    let col = null;
    try {
      const cv = document.createElement('canvas');
      cv.width = 24; cv.height = 44;
      const g = cv.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0, 24, 44);
      col = vividColor(g.getImageData(0, 0, 24, 44).data);
    } catch {}
    accentCache.set(key, col);
    if (S.me === champ && (S.skins[champ] || 0) === num) applyAccent(col);
  };
  im.onerror = () => accentCache.set(key, null);
  im.src = img.loading(champ, num);
}
function vividColor(d) {
  const buckets = Array.from({ length: 18 }, () => ({ w: 0, h: 0, s: 0 }));
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i] / 255, g = d[i + 1] / 255, b = d[i + 2] / 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), v = max, c = max - min;
    const s = max ? c / max : 0;
    if (v < 0.22 || s < 0.25) continue;
    let h = !c ? 0 : max === r ? ((g - b) / c) % 6 : max === g ? (b - r) / c + 2 : (r - g) / c + 4;
    h = (h * 60 + 360) % 360;
    const w = s * s * v;
    const k = buckets[Math.floor(h / 20) % 18];
    k.w += w; k.h += h * w; k.s += s * w;
  }
  const best = buckets.reduce((a, x) => (x.w > a.w ? x : a));
  if (best.w < 0.6) return null; // greyscale art: keep the default
  const hue = Math.round(best.h / best.w);
  const sat = Math.round(Math.min(88, Math.max(55, (best.s / best.w) * 100)));
  // yellows/greens read brighter than blues at the same lightness: even them out a little
  const light = hue > 40 && hue < 170 ? 62 : 68;
  return `hsl(${hue} ${sat}% ${light}%)`;
}

const chev = '<span class="arrow-sep" aria-hidden="true"><svg viewBox="0 0 12 12"><path d="M4 2l4 4-4 4" fill="none" stroke="currentColor" stroke-width="2"/></svg></span>';

async function api(path, opts) {
  const r = await fetch(path, opts);
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || `HTTP ${r.status}`);
  return j;
}

function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove("show"), Math.max(3800, msg.length * 70));
}

// ---------------------------------------------------------------- boot
async function init() {
  bindUI();
  applyLang();
  renderRankSelect();
  renderSettings();
  await loadStatic();
  pollStatus();
}

async function loadStatic() {
  // The lineup and the right placeholder are on screen before the game data arrives, at their final
  // size: the draft only needs your stored picks, and with no champion the page is the "who are you
  // playing" screen, not a build skeleton three times its height.
  renderDraft();
  $('#result').innerHTML = firstPlaceholder();
  for (let i = 0; i < 40; i++) {
    try {
      setData(await api('/api/static'));
      break;
    } catch {
      if (i === 0) $('#result').innerHTML = `<div class="empty-state"><p>${T().loadingData}</p></div>`;
      await new Promise((r) => setTimeout(r, Math.min(1500 + i * 500, 6000)));
    }
  }
  if (!S.data) {
    $('#result').innerHTML = `<div class="error">${T().dataFail}<button class="btn" id="retryData">${T().retry}</button></div>`;
    $('#retryData').onclick = loadStatic;
    return;
  }
  const cfg = await api('/api/config').catch(() => ({ coachlessDefault: true }));
  if ('lite' in cfg && cfg.lite !== S.lite) tellLite().catch(() => {});
  if (S.cl === null) {
    S.cl = cfg.coachlessDefault !== false;
    renderSettings();
  }
  // drop stored picks that no longer exist
  if (S.me && !S.data.champById[S.me]) S.me = null;
  if (S.ctChamp && !S.data.champById[S.ctChamp]) S.ctChamp = null;
  for (const [r, c] of Object.entries(S.enemies)) if (!ROLE_KEYS.includes(r) || !S.data.champById[c] || c === S.me) delete S.enemies[r];
  for (const [r, c] of Object.entries(S.allies)) if (!ROLE_KEYS.includes(r) || !S.data.champById[c]) delete S.allies[r];
  save();
  renderDraft();
  S.me ? loadBuild() : renderEmpty();
  refreshActiveView(); // a tab opened before the data arrived
  checkAppUpdate();
}

function setData(d) {
  d.champById = Object.fromEntries(d.champions.map((c) => [c.id, c]));
  S.data = d;
}

function applyLang() {
  document.documentElement.lang = S.lang;
  $$('[data-i18n]').forEach((el) => (el.textContent = T()[el.dataset.i18n]));
  $$('[data-i18n-title]').forEach((el) => (el.title = T()[el.dataset.i18nTitle]));
  $$('#lang button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.lang === S.lang)));
  $('#search').placeholder = T().search;
  $('#search').setAttribute('aria-label', T().search);
}

function bindUI() {
  $$('.tab').forEach((t) => t.addEventListener('click', () => showView(t.dataset.view)));
  addEventListener('resize', moveTabInk);
  bindAmbientMotion();
  document.fonts?.ready.then(moveTabInk);
  requestAnimationFrame(moveTabInk);
  $('.brand').addEventListener('click', (e) => { e.preventDefault(); showView('build'); });
  $$('#lang button').forEach((b) =>
    b.addEventListener('click', () => {
      if (S.lang === b.dataset.lang) return;
      S.lang = b.dataset.lang;
      save(); applyLang(); renderRankSelect(); renderSettings();
      if (!S.data) return;
      renderDraft();
      S.me ? loadBuild() : renderEmpty();
      refreshActiveView();
      pollStatus();
    })
  );
  const pop = (wrap, btn) => {
    $(btn).addEventListener('click', (e) => {
      e.stopPropagation();
      const open = !$(wrap).classList.contains('open');
      closePops();
      $(wrap).classList.toggle('open', open);
      $(btn).setAttribute('aria-expanded', String(open));
    });
    $(wrap).addEventListener('click', (e) => e.stopPropagation());
  };
  pop('#rankSelect', '#rankBtn');
  pop('#settings', '#settingsBtn');
  document.addEventListener('click', () => closePops());
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closePops(true); });
  $('#myChamp').addEventListener('click', () => S.data && openPicker('me'));
  bindLaneDrag();
  $('#clearEnemies').addEventListener('click', () => { S.enemies = {}; save(); renderDraft(); loadBuild(); });
  $('#clearAllies').addEventListener('click', () => { S.allies = {}; S.allyLanes = {}; save(); renderLanes(); if (S.me) loadBuild(); });
  bindPlan();
  $('#pickerClose').addEventListener('click', () => $('#picker').close());
  $('#skinsClose').addEventListener('click', () => $('#skinsDlg').close());
  $('#skinsDlg').addEventListener('click', (e) => { if (e.target.id === 'skinsDlg') $('#skinsDlg').close(); });
  $('#picker').addEventListener('click', (e) => { if (e.target.id === 'picker') $('#picker').close(); });
  $('#search').addEventListener('input', renderGrid);
  $('#search').addEventListener('keydown', (e) => {
    // preventDefault: the picker closes on this keydown and focus returns to the slot button, which would
    // otherwise take the same Enter as a click and open the picker again
    if (e.key === 'Enter') { e.preventDefault(); $('#grid .champ:not(.taken)')?.click(); }
    if (e.key === 'ArrowDown') { e.preventDefault(); $('#grid .champ:not(.taken)')?.focus(); }
  });
  $('#grid').addEventListener('keydown', gridKeys);
  $('#lcuBtn').addEventListener('click', importFromClient);
  $('#playerClose').addEventListener('click', closePlayer);
  bindPlayerWindow();
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#picker').open) closePlayer(); });
  document.addEventListener('keydown', (e) => {
    if (e.target.matches('input, textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === '/' && S.data) { e.preventDefault(); openPicker($('#view-counters').classList.contains('active') ? 'counter' : 'me'); }
  });
  // tooltips: mouse + keyboard focus
  document.addEventListener('mouseover', (e) => showTip(e.target.closest?.('[data-tip]'), e));
  document.addEventListener('mousemove', moveTip);
  document.addEventListener('mouseout', (e) => {
    const from = e.target.closest?.('[data-tip]');
    if (from && !from.contains(e.relatedTarget)) hideTip();
  });
  document.addEventListener('focusin', (e) => { const t = e.target.closest?.('[data-tip]'); t ? showTip(t) : hideTip(); });
  document.addEventListener('scroll', hideTip, { passive: true });
}

function closePops(focus) {
  for (const [w, b] of [['#rankSelect', '#rankBtn'], ['#settings', '#settingsBtn']]) {
    if (!$(w).classList.contains('open')) continue;
    $(w).classList.remove('open');
    $(b).setAttribute('aria-expanded', 'false');
    if (w === '#rankSelect') onTiersChanged();
    if (focus) $(b).focus();
  }
}

function showView(v) {
  $$('.tab').forEach((x) => { const on = x.dataset.view === v; x.classList.toggle('active', on); x.setAttribute('aria-selected', String(on)); });
  $$('.view').forEach((el) => el.classList.toggle('active', el.id === `view-${v}`));
  moveTabInk();
  refreshActiveView();
}
function refreshActiveView() {
  if (!S.data) return;
  if ($('#view-tier').classList.contains('active')) renderTier();
  if ($('#view-counters').classList.contains('active')) renderLookup();
  if ($('#view-patch').classList.contains('active')) renderPatch();
  if ($('#view-games').classList.contains('active')) renderGames();
}

let tiersBefore = null;
function renderRankSelect() {
  const t = T();
  if (tiersBefore === null) tiersBefore = tiersKey();
  $('#rankBtn').innerHTML = `<img src="${tiersIcon()}" alt=""><span>${esc(tiersShort())}</span>`;
  $('#rankBtn').title = `${t.rank}: ${tiersLabel()}`;
  $('#rankBtn').setAttribute('aria-label', `${t.rank}: ${tiersLabel()}`);
  const isPreset = (from) => tiersKey() === tiersKey(from === 'iron' ? TIERS : TIERS.slice(TIERS.indexOf(from)));
  $('#rankPanel').innerHTML = `
    <h4>${t.presets}</h4>
    <div class="presets">${PRESETS.map(([label, from]) => `<button data-preset="${from}" aria-pressed="${isPreset(from)}">${label === 'all' ? t.allRanks : label}</button>`).join('')}</div>
    <h4>${t.ranksTitle}</h4>
    <div class="tier-grid">${TIERS.map((x) => `<button class="tier-tog" data-tier="${x}" aria-pressed="${S.tiers.includes(x)}"><img src="${RANK_ICON(x)}" alt="">${TIER_LABEL[x]}</button>`).join('')}</div>
    <div class="rank-foot"><button class="btn" id="myRankBtn" title="${esc(t.myRankHint)}">${t.useMyRank}</button><button class="btn primary" id="rankDone">${t.apply}</button></div>`;
  $$('#rankPanel [data-preset]').forEach((b) => b.addEventListener('click', () => {
    const from = b.dataset.preset;
    S.tiers = from === 'iron' ? [...TIERS] : TIERS.slice(TIERS.indexOf(from));
    save(); renderRankSelect();
  }));
  $$('#rankPanel [data-tier]').forEach((b) => b.addEventListener('click', () => {
    const x = b.dataset.tier;
    const next = S.tiers.includes(x) ? S.tiers.filter((y) => y !== x) : [...S.tiers, x];
    if (!next.length) return;
    S.tiers = TIERS.filter((y) => next.includes(y));
    save(); renderRankSelect();
    $(`#rankPanel [data-tier="${x}"]`)?.focus();
  }));
  $('#rankDone').addEventListener('click', () => closePops(true));
  $('#myRankBtn').addEventListener('click', async () => {
    const me = await api('/api/me').catch(() => null);
    if (!me?.tier) return toast(t.noClient);
    const i = TIERS.indexOf(me.tier);
    S.tiers = TIERS.slice(Math.max(0, i), Math.min(TIERS.length, i + 2)); // your rank and the one above
    save(); renderRankSelect();
    toast(`${TIER_LABEL[me.tier]} ${me.division || ''} -> ${tiersLabel()}`);
  });
}
function onTiersChanged() {
  if (tiersBefore === tiersKey()) return;
  tiersBefore = tiersKey();
  if (!S.data) return;
  if (S.me) loadBuild();
  refreshActiveView();
}

// Light mode changes the page at once and tells the server, which keeps it for the next start.
const tellLite = () => api(`/api/lite?on=${S.lite ? 1 : 0}`, { method: 'POST', headers: { 'X-Rift-Advisor': '1' } });
function applyLite(on) {
  S.lite = on;
  save();
  document.documentElement.classList.toggle('lite', on);
  tellLite().catch((e) => toast(e.message));
  if (!S.data) return;
  closePlayer();
  $('#heroVideo')?.remove();
  renderDraft();
  if (S.build && S.me) renderBuild(S.build);
  else if (!S.me) renderEmpty();
  refreshActiveView();
}
addEventListener('pagehide', () => { if (S.lite) navigator.sendBeacon('/api/bye'); });

function renderSettings() {
  const t = T();
  $('#settingsBtn').setAttribute('aria-label', t.settings);
  $('#settingsPanel').innerHTML = `<h4>${t.settings}</h4>
    <label class="switch"><input type="checkbox" id="liteToggle" ${S.lite ? 'checked' : ''}><span><b>${t.liteTitle}</b><small>${t.liteDesc}</small></span></label>
    <label class="switch"><input type="checkbox" id="clToggle" ${S.cl ? 'checked' : ''}><span><b>${t.clTitle}</b><small>${t.clDesc}</small></span></label>
    ${S.updEnabled ? `<label class="switch"><input type="checkbox" id="autoUpdToggle" ${read('autoUpd', true) !== false ? 'checked' : ''}><span><b>${t.upd.auto}</b><small>${t.upd.autoDesc}</small></span></label>` : ''}`;
  $('#liteToggle').addEventListener('change', (e) => applyLite(e.target.checked));
  $('#clToggle').addEventListener('change', (e) => { S.cl = e.target.checked; save(); if (S.me) loadBuild(); });
  $('#autoUpdToggle')?.addEventListener('change', (e) => localStorage.setItem('autoUpd', JSON.stringify(e.target.checked)));
}

async function pollStatus() {
  clearTimeout(pollStatus.t);
  try {
    const s = await api('/api/status');
    const u = s.update;
    if (S.data && s.patch && s.patch !== S.data.version) {
      // the server installed a new patch: reload everything
      setData(await api('/api/static'));
      S.tierCache = {};
      S.patchNotes = null;
      toast(T().newPatch(s.patch));
      renderDraft();
      S.me ? loadBuild() : renderEmpty();
      refreshActiveView();
    }
    const stats = (s.meta.patches?.[0] || '').replace('_', '.');
    const when = u.running ? u.message.replace(/^\[\w+\]\s*/, '') : s.meta.lastFullRefresh ? timeAgo(s.meta.lastFullRefresh) : '';
    $('#statusLine').innerHTML = `${esc(T().status(s.patch || '-', stats || '-', when))} · <button class="btn link" id="updBtn">${T().refresh}</button>`;
    $('#updBtn').onclick = async () => {
      await api('/api/update?force=1', { method: 'POST', headers: { 'X-Rift-Advisor': '1' } }).catch((e) => toast(e.message));
      toast(T().refreshing);
      setTimeout(pollStatus, 1500);
    };
    pollStatus.t = setTimeout(pollStatus, u.running ? 3000 : 60000);
  } catch {
    pollStatus.t = setTimeout(pollStatus, 10000);
  }
}

// ---------------------------------------------------------------- app self-update (shared copies)
// On opening, a new version installs by itself. Found later, while the app is in use, it only shows the
// banner: a reload in the middle of champion select would be worse than an old version.
const UPDATE_RECHECK_MS = 30 * 60 * 1000;
let updating = false;
async function checkAppUpdate(opening = true) {
  if (updating) return;
  const u = await api('/api/app-update').catch(() => null);
  if (opening) setInterval(() => checkAppUpdate(false), UPDATE_RECHECK_MS);
  if (!u?.enabled || updating) return;
  if (!S.updEnabled) { S.updEnabled = true; renderSettings(); }
  const t = T().upd;
  // outcome of the last update attempt, shown once
  const lr = u.lastResult;
  if (lr?.at && localStorage.getItem('updSeen') !== lr.at) {
    localStorage.setItem('updSeen', lr.at);
    setTimeout(() => toast(lr.ok ? t.done(lr.version) : `${t.fail} (${lr.message}). ${t.kept}`), 800);
  }
  if (!u.available) return;
  if (opening && read('autoUpd', true) !== false) return startAppUpdate(u); // automatic: right after the app opens
  const el = $('#updateBanner');
  if (sessionStorage.getItem('updLater') === u.latest) return;
  el.hidden = false;
  el.innerHTML = `<b>${esc(t.title(u.latest))}</b><span>${esc(t.text)}</span><button class="btn" id="updLater">${t.later}</button><button class="btn primary" id="updNow">${t.now}</button>`;
  $('#updLater').onclick = () => { sessionStorage.setItem('updLater', u.latest); el.hidden = true; };
  $('#updNow').onclick = () => startAppUpdate(u);
}

async function startAppUpdate(u) {
  updating = true;
  const t = T().upd;
  const el = $('#updateBanner');
  el.hidden = false;
  el.innerHTML = `<b>${esc(t.title(u.latest))}</b><span class="pending">${esc(t.working)}</span>`;
  try {
    const r = await api('/api/app-update/apply', { method: 'POST', headers: { 'X-Rift-Advisor': '1' } });
    if (!r.started) { updating = false; el.hidden = true; return; }
  } catch (e) {
    el.innerHTML = `<b>${esc(t.fail)}</b><span>${esc(e.message)}. ${esc(t.kept)}</span>`;
    return;
  }
  // wait for the new version (or for the automatic rollback), then reload
  const start = Date.now();
  const poll = async () => {
    try {
      const s = await api('/api/status');
      if (s.appVersion === u.latest) return location.reload();
      const lr = s.selfUpdate?.lastResult;
      if (lr && !lr.ok && lr.version === u.latest && Date.parse(lr.at) > start - 5000) {
        localStorage.setItem('updSeen', lr.at);
        el.innerHTML = `<b>${esc(t.fail)}</b><span>${esc(lr.message)}. ${esc(t.kept)}</span>`;
        return;
      }
    } catch {}
    if (Date.now() - start < 240000) setTimeout(poll, 1500);
    else el.innerHTML = `<b>${esc(t.fail)}</b><span>data/update/update.log</span>`;
  };
  setTimeout(poll, 3000);
}

// ---------------------------------------------------------------- draft strip
function setBackdrop(id, skin = 0) {
  setAccent(id, skin);
  const layers = $$('#backdrop .layer');
  if (S.lite) { layers.forEach((l) => { l.classList.remove('on'); l.style.backgroundImage = ''; }); return; }
  const url = id ? `url(${img.splash(id, skin)})` : '';
  const cur = layers.find((l) => l.classList.contains('on'));
  if (cur && cur.style.backgroundImage === url) return;
  const next = layers.find((l) => l !== cur) || layers[0];
  if (!id) { layers.forEach((l) => l.classList.remove('on')); return; }
  const pre = new Image();
  pre.onload = () => {
    next.style.backgroundImage = url;
    next.classList.add('on');
    cur?.classList.remove('on');
  };
  pre.src = img.splash(id, skin);
}

const cardIcon = (c) => (S.data ? `url(${img.champ(c)})` : 'none'); // light mode: the small square icon
function renderDraft(flash) {
  const t = T();
  const my = $('#myChamp');
  if (S.me) {
    my.classList.remove('empty');
    my.style.backgroundImage = S.lite ? cardIcon(S.me) : `url(${img.loading(S.me, S.skins[S.me] || 0)}), url(${img.loading(S.me)})`;
    // before the data arrives there is no display name yet (ids like MonkeyKing aren't names)
    my.innerHTML = `<span class="nm">${S.data ? esc(cname(S.me)) : ''}</span>`;
    my.setAttribute('aria-label', S.data ? `${t.change}: ${cname(S.me)}` : t.change);
    if (flash === 'me' || flash === 'all') { my.classList.remove('flash'); void my.offsetWidth; my.classList.add('flash'); }
    setBackdrop(S.me, S.skins[S.me] || 0);
  } else {
    my.classList.add('empty');
    my.style.backgroundImage = '';
    my.innerHTML = `<span class="add"><span style="font-size:30px;line-height:1">+</span>${t.pickYours}</span>`;
    my.setAttribute('aria-label', t.pickYours);
    setBackdrop(null);
  }
  renderMyRoles();
  $('#enemySlots').innerHTML = ROLE_KEYS.map((r) => {
    const c = S.enemies[r];
    if (!c) return `<button class="card-slot empty" data-role="${r}" aria-label="${esc(t.add(t.roles[r]))}"><span class="add"><img src="${ROLE_ICON(r)}" alt="">${esc(t.add(t.roles[r]))}</span></button>`;
    const nm = S.data ? cname(c) : '';
    return `<button class="card-slot ${flash === r ? 'flash' : flash === 'all' ? 'lockin' : ''}" data-role="${r}" aria-keyshortcuts="Shift+ArrowLeft Shift+ArrowRight" style="background-image:${S.lite ? cardIcon(c) : `url(${img.loading(c)})`}" aria-label="${esc(`${t.change}: ${nm} (${t.roles[r]})`)}">
      ${flash === 'all' ? '<i class="flare" aria-hidden="true"></i>' : ''}<img class="rl" src="${ROLE_ICON(r)}" alt=""><span class="x" role="button" tabindex="-1" aria-label="${esc(t.removeX(nm))}">✕</span><span class="nm">${esc(nm)}</span></button>`;
  }).join('');
  const hint = $('#dragHint');
  hint.hidden = !Object.keys(S.enemies).length;
  hint.textContent = t.dragHint;
  hint.title = t.dragKeys;
  $$('#enemySlots .card-slot').forEach((b) => {
    const r = b.dataset.role;
    b.addEventListener('click', (e) => {
      if (e.target.classList.contains('x')) { delete S.enemies[r]; save(); renderDraft(); loadBuild(); return; }
      openPicker('enemy:' + r);
    });
    b.addEventListener('keydown', (e) => {
      if ((e.key === 'Delete' || e.key === 'Backspace') && S.enemies[r]) { delete S.enemies[r]; save(); renderDraft(); loadBuild(); $(`#enemySlots [data-role="${r}"]`)?.focus(); }
      if (e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && S.enemies[r]) {
        e.preventDefault();
        const to = ROLE_KEYS[ROLE_KEYS.indexOf(r) + (e.key === 'ArrowLeft' ? -1 : 1)];
        if (to) { swapLanes(r, to); $(`#enemySlots [data-role="${to}"]`)?.focus(); }
      }
    });
  });
}

// Two enemy lanes trade champions (or one moves to an empty lane).
function swapLanes(from, to) {
  const a = S.enemies[from], b = S.enemies[to];
  S.enemies[to] = a;
  S.lanes[a] = to;
  if (b) { S.enemies[from] = b; S.lanes[b] = from; } else delete S.enemies[from];
  save();
  renderDraft();
  loadBuild();
}

// Drag an enemy card onto another lane. While it is held the card is the pointer (no easing); the card it
// would trade with slides into the free place. A click without movement still opens the picker.
function bindLaneDrag() {
  const row = $('#enemySlots');
  const SLOP = 6;
  let d = null;
  const slot = (r) => row.querySelector(`[data-role="${r}"]`);
  const lane = (el, r) => { const i = el?.querySelector('.rl'); if (i) i.src = ROLE_ICON(r); };
  const unpreview = () => {
    const o = d.over && slot(d.over);
    if (!o) return;
    o.style.removeProperty('transform');
    o.classList.remove('drop');
    lane(o, d.over);
  };
  const preview = (r) => {
    if (r === d.over) return;
    unpreview();
    d.over = r;
    lane(d.el, r || d.from);
    const o = r && slot(r);
    if (!o) return;
    if (o.classList.contains('empty')) return o.classList.add('drop');
    o.style.setProperty('transform', `translateX(${slot(d.from).offsetLeft - o.offsetLeft}px)`, 'important');
    lane(o, d.from);
  };
  const end = (commit) => {
    if (!d) return;
    const { el, from, over, id, on } = d;
    if (!on) { d = null; return; }
    const other = over && slot(over);
    const before = [el, other].map((x) => x && x.getBoundingClientRect());
    const ok = commit && over && el.isConnected;
    if (!ok) unpreview();
    d = null;
    document.documentElement.classList.remove('dragging');
    if (el.hasPointerCapture(id)) el.releasePointerCapture(id);
    // the click that follows a drag must not open the picker
    const eat = (e) => { e.stopPropagation(); e.preventDefault(); };
    addEventListener('click', eat, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', eat, { capture: true }), 0);
    el.classList.remove('held');
    el.style.removeProperty('transform'); // not dropped on a lane: the card's own transition takes it home
    if (!ok) return lane(el, from);
    const swapped = !other.classList.contains('empty');
    swapLanes(from, over);
    if (calm()) return;
    // the cards are already in their new lanes: continue from where they were on screen
    for (const [r, was] of [[over, before[0]], [from, swapped && before[1]]]) {
      if (!was) continue;
      const card = slot(r);
      const now = card.getBoundingClientRect();
      const dx = was.left - now.left, dy = was.top - now.top;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue;
      card.style.zIndex = r === over ? 4 : 3;
      card.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }).finished.catch(() => {}).then(() => card.style.removeProperty('z-index'));
    }
  };
  row.addEventListener('dragstart', (e) => e.preventDefault());
  row.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.card-slot:not(.empty)');
    if (d || !el || e.button !== 0) return; // a drag may start on the ✕ too: only a click there removes
    d = { el, from: el.dataset.role, id: e.pointerId, x: e.clientX, y: e.clientY, over: null, on: false };
  });
  addEventListener('pointermove', (e) => {
    if (!d || e.pointerId !== d.id) return;
    if (!d.on) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < SLOP) return;
      if (!d.el.isConnected) { d = null; return; }
      // a card caught while it is still settling is picked up where it is
      const r = d.el.getBoundingClientRect(), home = row.getBoundingClientRect();
      const moving = d.el.getAnimations().some((a) => !(a instanceof CSSTransition) && !(a instanceof CSSAnimation));
      d.dx = moving ? r.left - home.left - (d.el.offsetLeft - row.offsetLeft) : 0;
      d.dy = moving ? r.top - home.top - (d.el.offsetTop - row.offsetTop) : 0;
      d.el.getAnimations().forEach((a) => a.cancel());
      d.on = true;
      d.cells = ROLE_KEYS.map((k) => ({ r: k, x: slot(k).offsetLeft, w: slot(k).offsetWidth }));
      d.el.setPointerCapture(d.id);
      d.el.classList.add('held');
      document.documentElement.classList.add('dragging');
      hideTip();
    }
    const me = d.cells.find((c) => c.r === d.from);
    const first = d.cells[0], last = d.cells.at(-1);
    const x = Math.max(first.x - me.x, Math.min(last.x - me.x, d.dx + e.clientX - d.x));
    const y = d.dy + e.clientY - d.y;
    d.el.style.setProperty('transform', `translate(${x}px, ${y}px)`, 'important');
    const mid = me.x + x + me.w / 2;
    const near = d.cells.reduce((a, c) => (Math.abs(c.x + c.w / 2 - mid) < Math.abs(a.x + a.w / 2 - mid) ? c : a));
    preview(near.r === d.from || Math.abs(y) > d.el.offsetHeight ? null : near.r); // pulled far off the row: no swap
  });
  addEventListener('pointerup', (e) => { if (d && e.pointerId === d.id) end(true); });
  addEventListener('pointercancel', (e) => { if (d && e.pointerId === d.id) end(false); });
  addEventListener('blur', () => end(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && d?.on) { e.preventDefault(); e.stopPropagation(); end(false); } }, true);
}

function renderMyRoles() {
  const t = T();
  const shares = Object.fromEntries((S.build?.champion === S.me ? S.build.roles : []).map((r) => [r.role, r.share]));
  const active = S.role || '';
  $('#myRoles').innerHTML =
    // <small> is always there (empty until the build says the lane share) so the column keeps its width
    `<button class="role" role="radio" aria-checked="${!active}" data-r="">${t.auto}<small>${S.build && !active ? t.roles[S.build.role] : ''}</small></button>` +
    ROLE_KEYS.map((r) => `<button class="role" role="radio" aria-checked="${active === r}" data-r="${r}"><img src="${ROLE_ICON(r)}" alt="">${t.roles[r]}<small>${shares[r] >= 1 ? `${Math.round(shares[r])}%` : ''}</small></button>`).join('');
  $$('#myRoles .role').forEach((b) => b.addEventListener('click', () => { if (S.role === b.dataset.r) return; S.role = b.dataset.r; save(); renderMyRoles(); loadBuild(); }));
  renderLanes(); // your lane decides which matchup is yours
}

// ---------------------------------------------------------------- lane matchups
// Five buttons under the lineup, one per lane; the plan itself opens in its own window, so the build page
// stays short. Plans for all lanes come in one answer and are kept until a champion, rank or language changes.
const myLane = () => S.role || (S.build?.champion === S.me ? S.build.role : '') || '';

// Your side by lane: you on your lane, teammates where they were set. Someone stored on your lane (you
// changed role) moves to the first free one, so nobody disappears.
function team() {
  const out = {};
  const mine = S.me && myLane();
  if (mine) out[mine] = S.me;
  const gone = new Set([S.me, ...Object.values(S.enemies)]);
  const late = [];
  for (const r of ROLE_KEYS) {
    const c = S.allies[r];
    if (!c || gone.has(c)) continue;
    gone.add(c);
    if (out[r]) late.push(c); else out[r] = c;
  }
  for (const c of late) { const free = ROLE_KEYS.find((r) => !out[r] && !S.allies[r]); if (free) out[free] = c; }
  return out;
}
function setAlly(r, id) {
  const t = team();
  const mine = ROLE_KEYS.find((k) => t[k] === S.me);
  if (mine) delete t[mine];
  const from = ROLE_KEYS.find((k) => t[k] === id);
  const was = t[r];
  if (from) { if (was) { t[from] = was; S.allyLanes[was] = from; } else delete t[from]; }
  t[r] = id;
  S.allyLanes[id] = r;
  S.allies = t;
}
function removeAlly(r) {
  const t = team();
  if (!t[r] || t[r] === S.me) return;
  const c = t[r];
  for (const k of ROLE_KEYS) if (S.allies[k] === c) delete S.allies[k];
  delete S.allyLanes[c];
  save();
  renderLanes();
  if (S.me) loadBuild();
}

const planKey = () => {
  const list = (o) => ROLE_KEYS.filter((r) => o[r]).map((r) => `${r}:${o[r]}`).join(',');
  return `allies=${encodeURIComponent(list(team()))}&enemies=${encodeURIComponent(list(S.enemies))}&tiers=${tiersKey()}&lang=${S.lang}`;
};
const planLane = (r) => (S.plan?.key === planKey() ? S.plan.data?.lanes.find((l) => l.role === r) : null);

function renderLanes() {
  const t = T();
  const box = $('#lanesRow');
  const mates = team();
  const focus = box.contains(document.activeElement) ? document.activeElement.dataset : null;
  const face = (c) => (c && S.data ? `<img src="${img.champ(c)}" alt="">` : '');
  box.innerHTML = ROLE_KEYS.map((r) => {
    const a = mates[r], b = S.enemies[r];
    const you = a && a === S.me;
    const nm = (c) => (c && S.data ? cname(c) : '');
    const p = planLane(r);
    return `<div class="lane-card${you ? ' you' : ''}">
      <button class="lc-face${a ? '' : ' none'}" data-ally="${r}" title="${esc(a ? nm(a) : t.mpAddAlly(t.roles[r]))}" aria-label="${esc(a ? (you ? `${t.change}: ${nm(a)}` : t.mpChangeAlly(nm(a), t.roles[r])) : t.mpAddAlly(t.roles[r]))}">${face(a) || '<span aria-hidden="true">+</span>'}</button>
      <button class="lc-open" data-plan="${r}" aria-haspopup="dialog" aria-label="${esc(t.mpOpen(t.roles[r], nm(a), nm(b)))}">
        <span class="lc-face foe${b ? '' : ' none'}">${face(b) || `<img class="pos" src="${ROLE_ICON(r)}" alt="">`}</span>
        <span class="lc-text"><b>${t.roles[r]}</b><small>${p?.winRate != null ? `<span class="${p.lowSample ? '' : wrClass(p.winRate)}">${p.winRate}%</span>` : t.mpPlan}</small></span>
        <svg class="lc-go" viewBox="0 0 12 12" aria-hidden="true"><path d="m4 2 4 4-4 4"/></svg>
      </button></div>`;
  }).join('');
  $('#clearAllies').hidden = !Object.values(mates).some((c) => c !== S.me);
  if (focus) $(focus.ally ? `#lanesRow [data-ally="${focus.ally}"]` : `#lanesRow [data-plan="${focus.plan}"]`)?.focus({ preventScroll: true });
  loadPlans();
}

async function loadPlans() {
  if (!S.data) return;
  const key = planKey();
  if (S.plan?.key === key) return;
  if (S.lite && !$('#planDlg').open) return; // light mode: only when you open a lane
  const mates = team();
  S.plan = { key, data: null, error: null };
  const done = (data, error = null) => {
    if (S.plan.key !== key) return false; // the lineup changed meanwhile
    S.plan = { key, data, error };
    renderLanes();
    if ($('#planDlg').open) renderPlan();
    return true;
  };
  if (!ROLE_KEYS.some((r) => mates[r] || S.enemies[r])) return;
  try {
    // like the build: text and cached win rates at once, the missing win rates right after
    const fast = await api(`/api/matchplan?${key}&fast=1`);
    if (done(fast) && fast.pending) done(await api(`/api/matchplan?${key}`));
  } catch (e) {
    done(S.plan.key === key ? S.plan.data : null, e.message);
  }
}

function bindPlan() {
  const dlg = $('#planDlg');
  $('#lanesRow').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || !S.data) return;
    if (b.dataset.ally) return openPicker(team()[b.dataset.ally] === S.me && S.me ? 'me' : `ally:${b.dataset.ally}`);
    S.planRole = b.dataset.plan;
    renderPlan();
    dlg.showModal();
    loadPlans();
    $('#planTabs [aria-selected="true"]').focus();
  });
  $('#lanesRow').addEventListener('keydown', (e) => {
    const r = e.target.dataset?.ally;
    if (r && (e.key === 'Delete' || e.key === 'Backspace')) removeAlly(r);
  });
  $('#planClose').addEventListener('click', () => dlg.close());
  dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); });
  dlg.addEventListener('close', () => { hideTip(); $(`#lanesRow [data-plan="${S.planRole}"]`)?.focus({ preventScroll: true }); });
  const go = (r) => {
    if (r === S.planRole) return;
    S.planRole = r;
    renderPlan();
    $('#planBody').scrollTop = 0;
    const b = $('#planBody').firstElementChild;
    b?.classList.add('swap-in');
  };
  $('#planTabs').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) go(b.dataset.r); });
  $('#planTabs').addEventListener('keydown', (e) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!step) return;
    e.preventDefault();
    go(ROLE_KEYS[(ROLE_KEYS.indexOf(S.planRole) + step + ROLE_KEYS.length) % ROLE_KEYS.length]);
    $('#planTabs [aria-selected="true"]').focus();
  });
  $('#planBody').addEventListener('click', (e) => {
    const b = e.target.closest('[data-pick]');
    if (b) { dlg.close(); openPicker(b.dataset.pick); }
    if (e.target.closest('#retryPlan')) { S.plan = null; loadPlans(); renderPlan(); }
  });
}

// "{Ahri.E}" in a plan becomes the ability's icon and key; hover or focus says what it does. Where the
// heading doesn't name one champion (named), the ability says whose it is.
const planText = (text, abilities, named) => esc(text).replace(/\{(\w+)\.([PQWER])\}/g, (_, id, k) => {
  const a = abilities[id]?.[k];
  const label = named ? `${esc(cname(id))} ${k}` : k;
  if (!a) return label;
  const tip = tipHtml(`${cname(id)} · ${a.name} (${k})`, a.description, a.cooldown ? ` <span class="g">${esc(a.cooldown)} s</span>` : '');
  return `<span class="ab" tabindex="0" data-tip="${esc(tip)}" aria-label="${esc(`${a.name} (${k})`)}"><img src="${k === 'P' ? img.passive(a.image) : img.spell(a.image)}" alt="">${label}</span>`;
});

function renderPlan() {
  const t = T();
  const r = S.planRole;
  const mates = team();
  $('#planTabs').setAttribute('aria-label', t.mpTitle);
  const had = $('#planTabs').contains(document.activeElement);
  $('#planTabs').innerHTML = ROLE_KEYS.map((k) => `<button role="tab" data-r="${k}" aria-controls="planBody" aria-selected="${k === r}" tabindex="${k === r ? 0 : -1}"><img src="${ROLE_ICON(k)}" alt=""><span>${t.roles[k]}</span></button>`).join('');
  if (had) $('#planTabs [aria-selected="true"]').focus();
  const a = mates[r], b = S.enemies[r];
  const p = planLane(r);
  const body = $('#planBody');
  body.setAttribute('aria-label', t.roles[r]);
  const who = (c, side) => `<div class="pl-side ${side}">${c ? `<img src="${img.champ(c)}" alt=""><b>${esc(cname(c))}</b>` : '<span class="pl-none" aria-hidden="true">?</span>'}</div>`;
  const wr = p?.winRate != null ? `<b class="${p.lowSample ? '' : wrClass(p.winRate)}">${p.winRate}%</b><small>${esc(t.mpWr(cname(a), num(p.games)))}${p.lowSample ? `, ${t.mpSmall}` : ''}</small>` : `<small>${a && b ? t.mpNoData : t.vs}</small>`;
  const need = [
    !a && `<button class="btn" data-pick="ally:${r}">${esc(t.mpAddAlly(t.roles[r]))}</button>`,
    !b && `<button class="btn" data-pick="enemy:${r}">${esc(t.mpAddEnemy(t.roles[r]))}</button>`,
  ].filter(Boolean).join('');
  const missing = need ? `<div class="pl-need"><p>${esc(!a && !b ? t.mpNeedBoth : !a ? t.mpNeedAlly(t.roles[r]) : t.mpNeedEnemy(t.roles[r]))}</p>${need}</div>` : '';
  let text = '';
  if (p) {
    // facts of one kind stay together under one heading
    const groups = [];
    for (const x of p.points) {
      const last = groups.at(-1);
      if (last && last.kind === x.kind && last.champ === x.champ) last.texts.push(x.text); else groups.push({ ...x, texts: [x.text] });
    }
    text = `${p.verdict ? `<p class="pl-verdict">${esc(p.verdict)}</p>` : ''}
      ${groups.map((g) => `<section class="pl-point"><h3>${g.champ ? `<img src="${img.champ(g.champ)}" alt="">` : ''}${esc(t.mpKinds[g.kind](g.champ ? cname(g.champ) : ''))}</h3>${g.texts.map((x) => `<p>${planText(x, S.plan.data.abilities, !g.champ)}</p>`).join('')}</section>`).join('')}`;
  } else if (S.plan?.error) text = `<div class="error">${t.mpErr}: ${esc(S.plan.error)}<button class="btn" id="retryPlan">${t.retry}</button></div>`;
  else if (a || b) text = '<div class="sk" style="height:60px;margin-bottom:24px"></div><div class="sk" style="height:220px"></div>';
  body.innerHTML = `<div><div class="pl-head">${who(a, 'ours')}<div class="pl-wr">${wr}</div>${who(b, 'theirs')}</div>${missing}${text}</div>`;
}

// ---------------------------------------------------------------- picker
async function openPicker(target) {
  if (!S.data) return; // the lineup is drawn before the champion list has arrived
  S.pickTarget = target;
  $('#search').value = '';
  // pre-filter by the lane of the slot you're filling
  S.roleFilter = target.split(':')[1] || '';
  if (!S.champRoles) api('/api/roles').then((r) => { S.champRoles = r; if ($('#picker').open) renderGrid(); }).catch(() => {});
  $('#roleFilters').innerHTML = ['', ...ROLE_KEYS].map((r) => `<button data-r="${r}" aria-pressed="${S.roleFilter === r}">${r ? `<img src="${ROLE_ICON(r)}" alt="">${T().roles[r]}` : T().lanes}</button>`).join('');
  $$('#roleFilters button').forEach((b) => b.addEventListener('click', () => {
    S.roleFilter = S.roleFilter === b.dataset.r ? '' : b.dataset.r;
    $$('#roleFilters button').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.r === S.roleFilter)));
    renderGrid();
  }));
  $('#classFilters').innerHTML = CLASSES.map((k) => `<button data-c="${k}" aria-pressed="${S.classFilter === k}">${T()[k || 'all']}</button>`).join('');
  $$('#classFilters button').forEach((b) =>
    b.addEventListener('click', () => {
      S.classFilter = b.dataset.c;
      $$('#classFilters button').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      renderGrid();
    })
  );
  renderGrid();
  $('#picker').showModal();
  $('#search').focus();
}

function norm(s) {
  return s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]/g, '');
}
function renderGrid() {
  const q = norm($('#search').value);
  const [side, lane] = (S.pickTarget || 'me').split(':');
  const mates = team();
  const current = side === 'me' ? S.me : side === 'counter' ? S.ctChamp : side === 'ally' ? mates[lane] : S.enemies[lane];
  // a teammate already on another lane can be picked: the two trade lanes
  const taken = new Set(side === 'counter' ? [] : [S.me, ...Object.values(S.enemies), ...(side === 'enemy' ? Object.values(mates) : [])].filter((c) => c && c !== current));
  const list = S.data.champions
    .filter((c) => (!q || norm(c.name).includes(q) || norm(c.id).includes(q)) && (!S.classFilter || c.tags.includes(S.classFilter)) && (!S.roleFilter || !S.champRoles || (S.champRoles[c.id] || []).includes(S.roleFilter)))
    .sort((a, b) => (q ? norm(a.name).indexOf(q) - norm(b.name).indexOf(q) : 0) || a.name.localeCompare(b.name));
  $('#grid').innerHTML =
    list.map((c) => `<button class="champ ${taken.has(c.id) ? 'taken' : ''} ${c.id === current ? 'sel' : ''}" data-id="${c.id}" ${taken.has(c.id) ? 'tabindex="-1" aria-disabled="true"' : ''}><img loading="lazy" src="${img.champ(c.id)}" alt=""><span>${esc(c.name)}</span></button>`).join('') ||
    `<p class="muted">${T().noChamp}</p>`;
  stagger($$('#grid .champ'), 30);
  $$('#grid .champ:not(.taken)').forEach((b) => b.addEventListener('click', () => pick(b.dataset.id)));
}
function gridKeys(e) {
  const items = $$('#grid .champ:not(.taken)');
  const i = items.indexOf(document.activeElement);
  if (i < 0) return;
  const cols = Math.max(1, Math.round($('#grid').clientWidth / (items[0].offsetWidth + 8)));
  const move = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols }[e.key];
  if (move) {
    e.preventDefault();
    const n = i + move;
    if (n < 0) $('#search').focus();
    else items[Math.min(items.length - 1, n)]?.focus();
  }
}

function pick(id) {
  $('#picker').close();
  if (S.pickTarget === 'counter') return lookUp(id, S.roleFilter);
  let flash;
  if (S.pickTarget === 'me') {
    if (S.me !== id) S.role = '';
    S.me = id;
    flash = 'me';
    for (const [r, c] of Object.entries(S.enemies)) if (c === id) delete S.enemies[r];
  } else if (S.pickTarget?.startsWith('enemy:')) {
    const r = S.pickTarget.slice(6);
    for (const [k, c] of Object.entries(S.enemies)) if (c === id) delete S.enemies[k];
    S.enemies[r] = id;
    S.lanes[id] = r;
    flash = r;
  } else if (S.pickTarget?.startsWith('ally:')) {
    setAlly(S.pickTarget.slice(5), id);
    save();
    renderLanes();
    $(`#lanesRow [data-ally="${S.pickTarget.slice(5)}"]`)?.focus({ preventScroll: true });
    if (S.me) loadBuild(); // your team decides which way to build fits
    return;
  }
  save();
  renderDraft(flash);
  loadBuild();
}

// ---------------------------------------------------------------- build page
function skeleton() {
  if (S.lite) return '<div class="sk" style="height:120px;margin-bottom:18px"></div><div class="sk" style="height:420px"></div>';
  return `<div class="sk" style="height:400px;margin-bottom:22px"></div><div class="sk" style="height:46px;width:176px;margin-bottom:20px"></div><div class="layout"><div class="col"><div class="sk" style="height:350px"></div><div class="sk" style="height:450px"></div></div><div class="col"><div class="sk" style="height:360px"></div><div class="sk" style="height:820px"></div></div></div>`;
}

const QUICK_N = ROLE_KEYS.length * 3;
const firstPlaceholder = () => (S.me ? skeleton() : emptyMarkup(quickSkeleton()));
const emptyMarkup = (quick) => { const t = T(); return `<div class="empty-state"><div><h2>${t.emptyTitle}</h2><p>${t.emptySub}</p><div class="quick" id="quick">${quick}</div></div></div>`; };
// pick buttons at their real height and a typical name's width, until the tier list answers
const quickLanes = (cell) => `<p class="muted lbl">${T().popular}</p><div class="ql">${ROLE_KEYS.map((r, i) => `<div class="ql-lane"><span class="ql-h"><img src="${ROLE_ICON(r)}" alt="">${T().roles[r]}</span>${cell(r, i)}</div>`).join('')}</div>`;
const quickSkeleton = () => !S.lite ? quickLanes(() => '<span class="sk"></span>'.repeat(3)) : `<p class="muted lbl">${T().popular}</p>` + Array.from({ length: QUICK_N }, (_, i) => `<span class="sk" style="--w:${[104, 122, 96, 114, 130][i % 5]}px"></span>`).join('');
const quickButton = ([c, r]) => `<button data-c="${c}" data-r="${r}"><img src="${img.champ(c)}" alt="">${esc(cname(c))}</button>`;
const quickButtons = (picks) => !S.lite ? quickLanes((r) => picks.filter((p) => p[1] === r).map(quickButton).join('')) : `<p class="muted lbl">${T().popular}</p>` + picks.map(quickButton).join('');

function renderEmpty() {
  S.build = null;
  delete $('#result').dataset.shown;
  $('#result').innerHTML = emptyMarkup(quickSkeleton());
  fillQuick($('#quick'), (c, r) => { S.me = c; S.role = r; save(); renderDraft('me'); loadBuild(); });
}

// The popular champions as buttons. Last visit's picks show at once (the same 15 nearly every time);
// the fresh list replaces them in place.
async function fillQuick(box, onPick) {
  const cached = read('quickPicks', null);
  const valid = Array.isArray(cached) && cached.length && cached.every(([c]) => S.data.champById[c]);
  const show = (picks) => {
    if (!box.isConnected) return;
    box.innerHTML = quickButtons(picks);
    box.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => onPick(b.dataset.c, b.dataset.r)));
  };
  if (valid) show(cached);
  try {
    const tl = S.tierCache[tiersKey()] || (S.tierCache[tiersKey()] = await api(`/api/tierlist?tiers=${tiersKey()}`));
    const picks = ROLE_KEYS.flatMap((r) => (tl.roles[r] || []).slice(0, 3).map((x) => [x.champion, r]));
    localStorage.setItem('quickPicks', JSON.stringify(picks));
    if (!valid || JSON.stringify(picks) !== JSON.stringify(cached)) show(picks);
  } catch {}
}

let reqId = 0;
async function loadBuild() {
  if (!S.data) return;
  if (!S.me) return renderEmpty();
  // the form belongs to one game: forget it as soon as Kayn leaves the enemy team
  if (S.kayn && !Object.values(S.enemies).includes('Kayn')) { S.kayn = ''; save(); }
  const my = ++reqId;
  const sameChamp = S.build && S.build.champion === S.me;
  if (!sameChamp) { $('#result').innerHTML = skeleton(); S.runeView = 0; closePlayer(); }
  else $('#result').style.opacity = '0.6';
  const enemies = Object.entries(S.enemies).map(([r, c]) => `${r}:${c}`).join(',');
  const allies = Object.values(team()).filter((c) => c !== S.me).join(',');
  const style = S.style?.champ === S.me && S.style.role === S.role ? S.style.id : '';
  const qs = `champ=${encodeURIComponent(S.me)}&role=${S.role}&tiers=${tiersKey()}&lang=${S.lang}&cl=${S.cl ? 1 : 0}&enemies=${encodeURIComponent(enemies)}&allies=${encodeURIComponent(allies)}${style ? `&style=${encodeURIComponent(style)}` : ''}${S.kayn ? `&kayn=${S.kayn}` : ''}`;
  try {
    // 1) instant answer from cache  2) complete answer (matchups, duos, coachless) when it arrives
    const fast = await api(`/api/build?${qs}&fast=1`);
    if (my !== reqId) return;
    S.build = fast;
    renderMyRoles();
    renderBuild(fast);
    $('#result').style.opacity = '';
    if (fast.pending?.length) {
      const full = await api(`/api/build?${qs}`);
      if (my !== reqId) return;
      S.build = full;
      renderBuild(full);
    }
  } catch (e) {
    if (my !== reqId) return;
    $('#result').innerHTML = `<div class="error">${T().loadErr}: ${esc(e.message)}<button class="btn" id="retryBuild">${T().retry}</button></div>`;
    $('#retryBuild').onclick = loadBuild;
  } finally {
    if (my === reqId) $('#result').style.opacity = '';
  }
}

// --- tooltip content (all text escaped; Riot HTML reduced to line breaks)
const stripHtml = (s) => String(s || '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(li|p|stats|passive|active|mainText)>/gi, '\n').replace(/<[^>]+>/g, '').replace(/\n\s*\n+/g, '\n').trim();
const tipHtml = (title, body, extra = '') => `<b>${esc(title)}</b>${extra}${body ? '<hr>' + esc(stripHtml(body)).replace(/\n/g, '<br>') : ''}`;
const itemTip = (id) => {
  const it = S.data.items[id];
  return it ? tipHtml(it.name, it.description, ` <span class="g">${it.gold}g</span>`) : esc(`#${id}`);
};
const itemEl = (id, cls = '', extra = '') =>
  id ? `<div class="item ${cls}" tabindex="0" data-tip="${esc(itemTip(id))}" aria-label="${esc(iname(id))}"><img src="${img.item(id)}" alt="" loading="lazy">${extra}</div>` : '';
const srcBadge = (b, id) => (b.consensus?.itemSources?.[id]?.includes('coachless') ? `<span class="src" title="${esc(T().both)}" aria-label="${esc(T().both)}">✓</span>` : '');
const faces = (ids) => `<span class="faces">${ids.slice(0, 5).map((id) => `<img src="${img.champ(id)}" alt="${esc(cname(id))}" title="${esc(cname(id))}">`).join('')}</span>`;

function renderBuild(b) {
  const t = T();
  const champ = S.data.champById[b.champion];
  const prof = b.extras?.profile;
  const notes = b.extras?.patchNotes;
  const enemyCount = b.analysis.count;
  const changedSlots = new Set([...b.changes.map((c) => c.slot), ...(b.consensus?.changes || []).map((c) => c.slot)]);
  const skin = S.skins[b.champion] || 0;

  // --- final build path
  const coreCount = b.core.ids.filter((id) => b.items.includes(id)).length;
  const steps = [];
  if (b.boots) steps.push({ id: b.boots, when: t.boots, changed: !!b.bootsReason && b.boots !== b.metaBoots });
  b.items.forEach((id, i) => steps.push({ id, when: i < coreCount ? t.core : t.then, changed: changedSlots.has(i) }));
  const total = steps.reduce((a, s) => a + (S.data.items[s.id]?.gold || 0), 0);
  const path = steps.map((s, i) => `${i ? chev : ''}<div class="step ${s.changed ? 'changed' : ''}"><div class="when">${s.when}</div>${itemEl(s.id, '', srcBadge(b, s.id))}<div class="label">${esc(iname(s.id))}</div><div class="gold">${num(S.data.items[s.id]?.gold)}g</div></div>`).join('');
  // where your gold is when each item is finished: one segment per item, as wide as its price
  let spent = 0;
  const goldLine = S.lite || !total ? '' : `<div class="gold-line"><span class="gl-cap">${t.goldPath}</span><div class="gl-bar">${steps.map((s, i) => {
    const g = S.data.items[s.id]?.gold || 0;
    spent += g;
    return `<span class="${s.when === t.then ? 'late' : ''}" style="flex-grow:${g}"><i></i><b>${i === steps.length - 1 ? `${num(spent)}g` : `${(spent / 1000).toFixed(1)}k`}</b></span>`;
  }).join('')}</div></div>`;
  const consensusSwaps = (b.consensus?.changes || []).filter((c) => b.items[c.slot] === c.to).map((c) => `<div class="swap boots">${itemEl(c.from, 'old')}<span class="to" aria-hidden="true">➜</span>${itemEl(c.to)}<div><b>${esc(t.instead(iname(c.to), iname(c.from)))}</b><span>${esc(t.bestOf)} · ${esc(c.reason)}</span></div></div>`);
  const swaps = [
    ...consensusSwaps,
    ...b.changes.map((c) => `<div class="swap">${itemEl(c.from, 'old')}<span class="to" aria-hidden="true">➜</span>${itemEl(c.to)}<div><b>${esc(t.instead(iname(c.to), iname(c.from)))}</b><span>${esc(c.reason)}${c.champs.length ? ` · ${esc(c.champs.join(', '))}` : ''}</span></div></div>`),
    b.bootsReason ? `<div class="swap boots">${b.metaBoots && b.metaBoots !== b.boots ? itemEl(b.metaBoots, 'old') : '<span></span>'}<span class="to" aria-hidden="true">➜</span>${itemEl(b.boots)}<div><b>${t.boots}</b><span>${esc(b.bootsReason)}</span></div></div>` : '',
  ].join('');
  const extra = b.extraSituational.length ? `<div class="sub-title" style="margin-top:18px">${t.also}</div><div class="row">${b.extraSituational.map((s) => `<div class="item" tabindex="0" data-tip="${esc(itemTip(s.id) + '<hr>' + esc(s.reason))}" aria-label="${esc(iname(s.id))}"><img src="${img.item(s.id)}" alt=""></div>`).join('')}</div>` : '';

  // --- hero tags
  const tags = [
    `<span class="tag gold"><img src="${ROLE_ICON(b.role)}" alt="">${t.roles[b.role]}</span>`,
    `<span class="tag">${esc(b.archetypeName)}</span>`,
    prof?.difficulty ? `<span class="tag">${t.difficulty} <span class="dots">${[1, 2, 3].map((n) => `<i class="${n <= prof.difficulty ? 'on' : ''}"></i>`).join('')}</span></span>` : '',
    notes?.champion && !S.lite ? `<a class="tag buff" href="#changes">${esc(t.changedTag(notes.patch))}</a>` : '',
    b.rankFallback ? `<span class="tag warn">${esc(t.fallbackRank(tiersLabel()))}</span>` : '',
    b.offRole ? `<span class="tag warn">${t.offRole}</span>` : b.lowSample ? `<span class="tag warn">${t.lowSample}</span>` : '',
  ].join('');
  const roleShare = b.roles.find((r) => r.role === b.role)?.share;
  const skinsBtns = `<div class="skins" id="skinCtl" hidden>
      <div class="skin-bar"><button class="skin-step" id="skinPrev" aria-label="${t.prevSkin}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="M8 2 4 6l4 4"/></svg></button><button class="skin-name" id="skinName" aria-haspopup="dialog"></button><button class="skin-step" id="skinNext" aria-label="${t.nextSkin}"><svg viewBox="0 0 12 12" aria-hidden="true"><path d="m4 2 4 4-4 4"/></svg></button></div>
      <div class="chroma-row" id="chromaRow" role="radiogroup" aria-label="Chromas"></div>
    </div>
    <figure class="chroma-figure" id="chromaFig" hidden><img alt="" id="chromaImg"><figcaption id="chromaCap"></figcaption></figure>`;

  const res = $('#result');
  const kaynFocus = document.activeElement?.matches?.('#result [data-kayn]');
  const kaynPick = Object.values(S.enemies).includes('Kayn') ? `<div class="form-pick"><span id="kaynLabel">${esc(t.kaynForm)}</span><div class="seg" role="radiogroup" aria-labelledby="kaynLabel">${Object.entries(t.kaynForms).map(([k, l]) => `<button role="radio" aria-checked="${S.kayn === k}" data-kayn="${k}">${esc(l)}</button>`).join('')}</div></div>` : '';
  const styleFocus = document.activeElement?.closest?.('#result [data-style]')?.dataset.style;
  const fresh = res.dataset.shown !== b.champion;
  res.dataset.shown = b.champion;
  res.classList.toggle('enter', fresh);
  res.innerHTML = `
    <section class="hero" aria-label="${esc(champ.name)}">
      <div class="hero-art" id="heroArt" style="background-image:url(${img.splash(b.champion, skin)}), url(${img.splash(b.champion)})"></div>
      ${skinsBtns}
      <div class="stage-copy">
        <div class="tags">${tags}</div>
        <h2 class="name">${esc(champ.name)}</h2>
        <p class="epithet">${esc(champ.title)}</p>
      </div>
      <div class="meta">
        <span>${t.patch} ${esc(b.patch)} · ${esc(b.source)}</span>
        <span>${esc(t.updatedAgo(timeAgo(b.fetchedAt)))}</span>
        <a target="_blank" rel="noopener" href="https://coachless.gg/builds/${b.champion === 'MonkeyKing' ? 'wukong' : b.champion.toLowerCase()}">${t.compare} ↗</a>
      </div>
      <div class="scoreline">
        <div class="score"><b class="${wrClass(b.winRate)}" data-count="${b.winRate}" data-suffix="%">${b.winRate}%</b><span>${t.winRate}</span></div>
        <div class="score"><b data-count="${b.games}">${num(b.games)}</b><span>${t.games}</span></div>
        <div class="score"><b ${roleShare != null ? `data-count="${roleShare}" data-suffix="%"` : ''}>${roleShare ?? '-'}%</b><span>${t.roleShare}</span></div>
        <div class="score rank" title="${esc(`${t.rank}: ${tiersLabel(b.tiers)}`)}"><img src="${tiersIcon(b.tiers)}" alt=""><b>${esc(tiersShort(b.tiers))}</b></div>
      </div>
    </section>

    <div class="seg view-tabs" role="tablist" aria-label="${t.viewTabs}">
      <button role="tab" id="tabBuildView" aria-controls="bodyBuild" aria-selected="${S.buildView === 'build'}" data-bv="build">${t.viewBuild}</button>
      <button role="tab" id="tabCountersView" aria-controls="bodyCounters" aria-selected="${S.buildView === 'counters'}" data-bv="counters">${t.viewCounters}</button>
    </div>
    <div id="bodyCounters" role="tabpanel" aria-labelledby="tabCountersView" ${S.buildView === 'counters' ? '' : 'hidden'}></div>
    <div id="bodyBuild" role="tabpanel" aria-labelledby="tabBuildView" ${S.buildView === 'build' ? '' : 'hidden'}>
    <div class="layout">
      <div class="col">
        ${renderStyles(b, champ)}
        <section class="panel answer">
          <h3 class="panel-title">${t.finalBuild} <small>${b.styles?.length > 1 ? `${esc(b.styles.find((s) => s.id === b.style)?.name || '')} · ` : ''}${enemyCount ? esc(t.adaptedNote(enemyCount)) : t.metaNote}</small></h3>
          ${kaynPick}
          <div class="build-path"${S.lite ? '' : ` style="--n:${steps.length}"`}>${path}</div>
          ${goldLine || `<div class="total">${t.total}: <b>${num(total)}g</b></div>`}
          ${swaps ? `<div class="swaps">${swaps}</div>` : enemyCount ? `<p class="note">${t.alreadyGood}</p>` : ''}
          ${extra}
        </section>

        <section class="panel" id="runesPanel">${renderRunes(b)}</section>
        <section class="panel" id="skills">${renderSkills(b, null)}</section>
        <section class="panel"><h3 class="panel-title">${t.itemChoices} <small>${esc(t.itemChoicesSub)}</small></h3>${renderItemDetails(b)}</section>
        ${S.lite ? '' : renderCompare(b)}
      </div>

      <div class="col">
        ${renderAnalysis(b)}
        ${notes?.champion && !S.lite ? renderChanges(notes) : ''}
        ${S.lite ? '' : renderMatchups(b) + renderDuos(b)}
        ${renderTips(b, champ)}
        ${prof && !S.lite ? renderProfile(prof) : ''}
      </div>
    </div>
    </div>`;
  if (fresh) {
    stagger(res.querySelectorAll('.layout > .col:first-child > .panel'), 8);
    res.querySelectorAll('.layout > .col:last-child > .panel').forEach((el, i) => el.style.setProperty('--i', Math.min(i + 1, 8)));
    stagger(res.querySelectorAll('.build-path .step'), 8);
    stagger(res.querySelectorAll('.hero .score'), 4);
    countUp(res.querySelector('.hero'));
    clearTimeout(renderBuild.t);
    renderBuild.t = setTimeout(() => res.classList.remove('enter'), 1600);
  }

  $$('#result [data-lane]').forEach((el) => el.addEventListener('click', () => {
    const r = b.role;
    for (const [k, c] of Object.entries(S.enemies)) if (c === el.dataset.lane) delete S.enemies[k];
    S.enemies[r] = el.dataset.lane;
    save(); renderDraft(r); loadBuild();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }));
  $$('#result [data-champ]').forEach((el) => el.addEventListener('click', () => { S.me = el.dataset.champ; S.role = ''; save(); renderDraft('me'); loadBuild(); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
  $$('#result [data-kayn]').forEach((el) => el.addEventListener('click', () => {
    if (S.kayn === el.dataset.kayn) return;
    S.kayn = el.dataset.kayn;
    $$('#result [data-kayn]').forEach((x) => x.setAttribute('aria-checked', String(x === el)));
    save(); loadBuild();
  }));
  $$('#result [data-style]').forEach((el) => el.addEventListener('click', () => {
    if (el.getAttribute('aria-checked') === 'true') return;
    S.style = { champ: b.champion, role: S.role, id: el.dataset.style };
    S.runeView = 0;
    $$('#result [data-style]').forEach((x) => x.setAttribute('aria-checked', String(x === el)));
    save(); loadBuild();
  }));
  if (styleFocus) $(`#result [data-style="${styleFocus}"]`)?.focus({ preventScroll: true });
  if (kaynFocus) $(`#result [data-kayn="${S.kayn}"]`)?.focus({ preventScroll: true });
  bindRuneTabs(b);
  bindViewTabs(b);
  loadDetail(b);
}

// ---------------------------------------------------------------- ways to build
// One card per style people play on this champion. Once a team is known they are ordered for this game, each
// with what speaks for and against it; picking one shows its items, boots and runes on the page below.
function renderStyles(b, champ) {
  const t = T();
  const list = b.styles || [];
  if (!list.length) return '';
  const foes = b.analysis.count, mates = b.allies?.length || 0;
  const reason = (r) => `<span class="why ${r.good ? 'pro' : 'con'}"><span class="sr-only">${r.good ? t.stFor1 : t.stAgainst}: </span>${esc(r.text)}</span>`;
  const card = (s, i) => {
    const tag = s.verdict ? `<span class="verdict ${s.verdict}">${t.stVerdict[s.verdict]}</span>` : s.main && list.length > 1 ? `<span class="verdict">${t.stMain}</span>` : '';
    const stat = s.winRate != null ? `<b class="${s.low ? '' : wrClass(s.winRate)}">${s.winRate}%</b> · ${esc(t.gamesN(num(s.games)))}${s.wide ? ` · ${t.stWide}` : ''}${s.low ? ` · ${t.stSmall}` : s.wide ? '' : s.share != null ? ` · ${esc(t.stShare(s.share))}` : ''}` : '';
    return `<button class="style-card" role="radio" aria-checked="${s.id === b.style}" data-style="${esc(s.id)}" aria-labelledby="stName${i}" aria-describedby="stWhy${i}">
      <span class="st-head" id="stName${i}"><b>${esc(s.name)}</b>${tag}</span>
      <span class="row">${s.core.map((id) => `<span class="item" data-tip="${esc(itemTip(id))}"><img src="${img.item(id)}" alt="${esc(iname(id))}"></span>`).join('')}</span>
      ${stat ? `<span class="stat-line">${stat}</span>` : ''}
      <span class="st-why" id="stWhy${i}">${s.reasons.map(reason).join('')}${s.like ? `<span class="muted">${esc(t.stLike(s.like))}</span>` : !s.reasons.length && (foes || mates) ? `<span class="muted">${t.stNeutral}</span>` : ''}</span>
    </button>`;
  };
  return `<section class="panel" id="stylesPanel">
    <h3 class="panel-title">${esc(t.stTitle(champ.name))} <small>${esc(foes || mates ? t.stFor(mates, foes) : t.stAdd)}</small></h3>
    <div class="styles" data-n="${list.length}" role="radiogroup" aria-label="${esc(t.stTitle(champ.name))}">${list.map(card).join('')}</div>
    <p class="note">${foes && !mates ? `${t.stAddAllies} ` : ''}${t.stNote}</p>
  </section>`;
}

// ---------------------------------------------------------------- counters (a view of the build page)
// Build and Counters share the champion banner; the tabs swap what is under it. The lane comes from the
// lineup's lane column, like the build, so changing lane there changes the counters too.
function bindViewTabs(b) {
  const show = (v, animate) => {
    S.buildView = v; save();
    $$('#result [data-bv]').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.bv === v)));
    const on = $(v === 'counters' ? '#bodyCounters' : '#bodyBuild');
    const off = $(v === 'counters' ? '#bodyBuild' : '#bodyCounters');
    off.hidden = true; on.hidden = false;
    if (animate) { on.classList.remove('swap-in'); void on.offsetWidth; on.classList.add('swap-in'); }
    if (v === 'counters') renderCounters(b);
  };
  $$('#result [data-bv]').forEach((el) => {
    el.addEventListener('click', () => { if (S.buildView !== el.dataset.bv) show(el.dataset.bv, true); });
    el.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const other = $(`#result [data-bv="${el.dataset.bv === 'build' ? 'counters' : 'build'}"]`);
      other.focus(); other.click();
    });
  });
  if (S.buildView === 'counters') renderCounters(b);
}

function renderCounters(b) {
  const box = $('#bodyCounters');
  // picking one makes them the enemy in that lane and shows the build adapted to them
  if (box) drawCounters(box, b, (champ, r) => {
    if (champ === S.me) return;
    for (const [k, x] of Object.entries(S.enemies)) if (x === champ) delete S.enemies[k];
    S.enemies[r] = champ;
    S.buildView = 'build';
    save(); renderDraft(r); loadBuild();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

// b: { champion, role }. lookup: the Counters page, where the champion is not yours, so no text says "your".
async function drawCounters(box, b, onPick, lookup = false) {
  const t = T();
  const key = `${b.champion}|${b.role}|${tiersKey()}`;
  const view = `${key}|${S.lang}|${S.counterSort}`;
  if (box.dataset.key === view && box.childElementCount) return;
  box.dataset.key = view;
  let c = S.counterCache[key];
  if (!c) {
    box.innerHTML = `<div class="layout${S.lite ? '' : ' ct-half'}"><div class="col"><div class="sk" style="height:420px"></div><div class="sk" style="height:520px"></div></div><div class="col"><div class="sk" style="height:420px"></div><div class="sk" style="height:300px"></div></div></div>`;
    try {
      c = await api(`/api/counters?champ=${encodeURIComponent(b.champion)}&role=${b.role}&tiers=${tiersKey()}`);
      if (!c.pending) S.counterCache[key] = c;
    } catch (e) {
      if (box.dataset.key !== view) return;
      box.innerHTML = `<div class="error">${t.ctLoadErr}: ${esc(e.message)}<button class="btn" data-retry>${t.retry}</button></div>`;
      box.querySelector('[data-retry]').addEventListener('click', () => { delete box.dataset.key; drawCounters(box, b, onPick, lookup); });
      return;
    }
    if (box.dataset.key !== view) return; // lane or champion changed while loading
  }
  const name = cname(b.champion);
  // keep matchups with enough games to mean something: 0.2% of the lane's games, at least 150
  const min = Math.max(150, Math.round(c.games * 0.002));
  const lane = c.lane.filter((m) => m.games >= min).map((m) => ({ ...m, d: Math.round((m.winRate - c.avg) * 10) / 10 }));
  if (!lane.length) { box.innerHTML = `<section class="panel"><p class="note">${t.ctEmpty}</p></section>`; return; }
  const cls = (d) => (d >= 1.5 ? 'good' : d <= -1.5 ? 'bad' : '');
  const row = (m, other) => `<button class="mu" data-counter="${m.champion}" data-role="${other ? m.role : b.role}" title="${esc(lookup ? t.lkOpen(cname(m.champion)) : t.ctPick)}">
      <img src="${img.champ(m.champion)}" alt=""><span class="nm">${esc(cname(m.champion))}${other ? ` <img class="ln" src="${ROLE_ICON(m.role)}" alt="${esc(t.roles[m.role])}">` : ''}<small>${esc(t.gamesN(num(m.games)))}${other ? '' : ` · ${esc((lookup ? t.lkVsAvg : t.ctVsAvg)(m.d))}`}</small></span>${listBar(other ? m.winRate : 50 + m.d)}
      <span class="v ${other ? wrClass(m.winRate) : cls(m.d)}">${m.winRate}%</span></button>`;
  const hard = [...lane].sort((x, y) => x.winRate - y.winRate).slice(0, 8);
  const easy = [...lane].sort((x, y) => y.winRate - x.winRate).slice(0, 8);
  const all = [...lane].sort(S.counterSort === 'hard' ? (x, y) => x.winRate - y.winRate : (x, y) => y.games - x.games);
  const tr = (m) => `<button class="ct-row" data-counter="${m.champion}" data-role="${b.role}" title="${esc(lookup ? t.lkOpen(cname(m.champion)) : t.ctPick)}"><img src="${img.champ(m.champion)}" alt="" loading="lazy"><span class="nm">${esc(cname(m.champion))}</span><span class="wrc"><b class="${cls(m.d)}">${m.winRate}%</b>${wrBar(50 + m.d)}</span><span class="r muted">${num(m.games)}</span></button>`;
  const o = c.others || { best: [], worst: [] };
  box.innerHTML = `<p class="ct-note">${esc(t.ctNote(name, t.roles[b.role], c.avg))} <span class="muted">${esc(t.ctSource)}${c.tiers && tiersKey(c.tiers) !== tiersKey() ? ` · ${esc(tiersLabel(c.tiers))}` : ''}</span></p>
    <div class="layout${S.lite ? '' : ' ct-half'}">
      <div class="col">
        <section class="panel"><h3 class="panel-title">${lookup ? esc(t.lkHard(name)) : t.ctHard}</h3><div class="mu-list">${hard.map((m) => row(m)).join('')}</div></section>
        <section class="panel">
          <div class="ct-head"><h3 class="panel-title">${esc(t.ctAll(lane.length))}</h3>
            <div class="seg" role="radiogroup" data-sorts><button role="radio" data-s="hard" aria-checked="${S.counterSort === 'hard'}">${t.ctSortHard}</button><button role="radio" data-s="played" aria-checked="${S.counterSort === 'played'}">${t.ctSortPlayed}</button></div></div>
          <div class="ct-table">${all.map(tr).join('')}</div>
        </section>
      </div>
      <div class="col">
        <section class="panel"><h3 class="panel-title">${lookup ? esc(t.lkEasy(name)) : t.ctEasy}</h3><div class="mu-list">${easy.map((m) => row(m)).join('')}</div></section>
        ${o.worst.length || o.best.length ? `<section class="panel"><h3 class="panel-title">${lookup ? t.lkOtherHard : t.ctOtherHard}</h3><p class="note">${lookup ? esc(t.lkOtherNote(name)) : t.ctOtherNote}</p><div class="mu-list">${o.worst.map((m) => row(m, true)).join('')}</div>
          ${o.best.length ? `<hr class="rule"><div class="sub-title">${lookup ? t.lkOtherEasy : t.ctOtherEasy}</div><div class="mu-list">${o.best.map((m) => row(m, true)).join('')}</div>` : ''}</section>` : ''}
      </div>
    </div>`;
  box.querySelectorAll('[data-sorts] button').forEach((x) => x.addEventListener('click', () => {
    if (S.counterSort === x.dataset.s) return;
    S.counterSort = x.dataset.s;
    drawCounters(box, b, onPick, lookup);
    box.querySelector(`[data-s="${S.counterSort}"]`)?.focus({ preventScroll: true });
  }));
  box.querySelectorAll('[data-counter]').forEach((el) => el.addEventListener('click', () => onPick(el.dataset.counter, el.dataset.role)));
}

// ---------------------------------------------------------------- counters page: any champion, lineup untouched
async function lookUp(champ, role) {
  S.ctChamp = champ;
  S.ctRole = role || '';
  save();
  await renderLookup();
  window.scrollTo({ top: 0 });
  $('#lookupPick')?.focus({ preventScroll: true });
}

async function renderLookup() {
  const t = T();
  const body = $('#lookupBody');
  const champ = S.ctChamp;
  $('#lookupRoles').hidden = !champ;
  if (!champ) {
    body.innerHTML = `<div class="empty-state"><div><h3>${t.lkTitle}</h3><button class="btn primary" id="lookupPick">${t.lkPick}</button><div class="quick">${quickSkeleton()}</div></div></div>`;
    $('#lookupPick').addEventListener('click', () => openPicker('counter'));
    fillQuick(body.querySelector('.quick'), lookUp);
    return;
  }
  if (!S.ctRole) {
    // no lane chosen: start on the one this champion is played in most
    if (!S.champRoles) S.champRoles = await api('/api/roles').catch(() => null);
    if (S.ctChamp !== champ) return;
    if (!S.ctRole) { S.ctRole = S.champRoles?.[champ]?.[0] || 'mid'; save(); }
  }
  $('#lookupRoles').innerHTML = ROLE_KEYS.map((r) => `<button role="radio" aria-checked="${S.ctRole === r}" data-r="${r}"><img src="${ROLE_ICON(r)}" alt="">${t.roles[r]}</button>`).join('');
  $$('#lookupRoles button').forEach((x) => x.addEventListener('click', () => {
    S.ctRole = x.dataset.r; save(); renderLookup();
    $(`#lookupRoles [data-r="${S.ctRole}"]`)?.focus({ preventScroll: true });
  }));
  if (!$('#lookupList')) body.innerHTML = '<div class="lookup-head" id="lookupHead"></div><div id="lookupList"></div>';
  $('#lookupHead').innerHTML = `<img src="${img.champ(champ)}" alt=""><h3>${esc(cname(champ))}</h3><button class="btn" id="lookupPick">${t.lkChange}</button>`;
  $('#lookupPick').addEventListener('click', () => openPicker('counter'));
  drawCounters($('#lookupList'), { champion: champ, role: S.ctRole }, lookUp, true);
}

function renderItemDetails(b) {
  const t = T();
  const starting = (b.startingAlternatives?.length ? b.startingAlternatives : [b.starting]).slice(0, 2);
  const countItems = (ids) => {
    const counts = {};
    ids.forEach((id) => (counts[id] = (counts[id] || 0) + 1));
    return Object.entries(counts).map(([id, n]) => itemEl(Number(id), '', n > 1 ? `<span class="n">${n}</span>` : '')).join('');
  };
  const cores = (b.coreAlternatives?.length ? b.coreAlternatives : [b.core]).slice(0, 4);
  const maxCore = Math.max(...cores.map((c) => c.games));
  const boots = (b.bootsOptions || []).slice(0, 4);
  const opt = (o) => `<div class="opt">${itemEl(o.id)}<div class="meta"><b>${esc(iname(o.id))}</b><span class="${wrClass(o.winRate)}">${o.winRate}%</span> <span>· ${num(o.games)}</span></div></div>`;
  const slots = b.options.map((slot) => slot.slice(0, 3));
  const idsOf = (slot) => slot.map((o) => o.id).join();
  // a rarer way to build has no numbers per slot, only one list for all three: show it once
  const opts = !slots.some((slot) => slot.length) ? ''
    : slots.length > 1 && slots.every((slot) => idsOf(slot) === idsOf(slots[0])) ? `<div class="sub-title">${t.options}</div><div class="opts">${slots[0].map(opt).join('')}</div>`
    : `<div class="opts">${slots.map((slot, i) => (slot.length ? `<div class="opt-col"><div class="sub-title">${t.slotN(i + 4)}</div>${slot.map(opt).join('')}</div>` : '')).join('')}</div>`;
  const situational = [...new Set(b.situationalPool.map((s) => s.id))].filter((id) => !b.items.includes(id)).slice(0, 8);
  return `
    <div class="blocks">
      <div><div class="sub-title">${t.starting}</div>${starting.map((s) => `<div style="margin-bottom:10px"><div class="row">${countItems(s.ids)}</div><div class="stat-line"><b class="${wrClass(s.winRate)}">${s.winRate}%</b> · ${esc(t.gamesN(num(s.games)))}</div></div>`).join('')}</div>
      <div><div class="sub-title">${t.spells}</div>${(b.spellAlternatives?.length ? b.spellAlternatives : [b.spells]).slice(0, 2).map((s) => `<div style="margin-bottom:10px"><div class="row">${s.list.map((x) => `<img class="item" style="padding:0" src="${img.spell(x.image)}" alt="${esc(x.name)}" tabindex="0" data-tip="${esc(tipHtml(x.name, x.description))}">`).join('')}</div><div class="stat-line"><b class="${wrClass(s.winRate)}">${s.winRate}%</b> · ${esc(t.gamesN(num(s.games)))}</div></div>`).join('')}</div>
      ${boots.length ? `<div><div class="sub-title">${t.bootsTitle}</div><div class="opt-col">${boots.map((x) => `<div class="opt">${x.id ? itemEl(x.id) : `<div class="item" style="display:grid;place-items:center;color:var(--ink-3)">∅</div>`}<div class="meta"><b>${x.id ? esc(iname(x.id)) : t.noBoots}</b><span class="${wrClass(x.winRate)}">${x.winRate}%</span> <span>· ${num(x.games)}</span></div></div>`).join('')}</div></div>` : ''}
    </div>
    <hr class="rule">
    <div class="sub-title">${t.coreBuilds}</div>
    <div class="opt-col">${cores.map((c) => `<div class="opt" style="grid-template-columns:auto 1fr"><div class="row">${c.ids.map((id, i) => (i ? chev : '') + itemEl(id)).join('')}</div><div class="meta" style="padding-left:8px"><b class="${wrClass(c.winRate)}">${c.winRate}% <span class="muted" style="font-weight:500">· ${esc(t.gamesN(num(c.games)))}</span></b><div class="wr-bar" style="width:${Math.max(20, (c.games / maxCore) * 100)}%"><i style="width:100%;background:var(--gold)"></i></div></div></div>`).join('')}</div>
    ${opts ? `<hr class="rule">${opts}` : ''}
    ${situational.length ? `<hr class="rule"><div class="sub-title">${t.situational}</div><div class="row">${situational.map((id) => itemEl(id)).join('')}</div>` : ''}`;
}

function renderCompare(b) {
  const t = T();
  if (!b.coachlessEnabled) return '';
  const c = b.consensus?.compare;
  if (!c) {
    return b.pending?.includes('coachless') ? `<section class="panel"><h3 class="panel-title">${t.sourcesTitle}</h3><span class="pending">${t.loadingSources}</span></section>` : '';
  }
  const perk = (id) => S.data.runes.flatMap((x) => x.slots.flat()).find((r) => r.id === id);
  const tree = (id) => S.data.runes.find((x) => x.id === id);
  const runeCell = (k, sub) => {
    const r = perk(k);
    const tr = tree(sub);
    return r ? `<div class="cell-items"><img src="${img.rune(r.icon)}" alt="" style="width:30px;height:30px" tabindex="0" data-tip="${esc(tipHtml(r.name, r.shortDesc))}">${tr ? `<img src="${img.rune(tr.icon)}" alt="${esc(tr.name)}" style="width:22px;height:22px;align-self:center">` : ''}<span style="align-self:center">${esc(r.name)}</span></div>` : '-';
  };
  const items = (ids, other) => `<div class="cell-items">${ids.filter(Boolean).map((id) => itemEl(id, other.includes(id) ? 'same' : '')).join('')}</div>`;
  const spells = (ids) => `<div class="cell-items">${ids.map((k) => S.data.spells.find((x) => x.key === k)).filter(Boolean).map((x) => `<img class="item" src="${img.spell(x.image)}" alt="${esc(x.name)}" style="padding:0">`).join('')}</div>`;
  const u = c.ugg;
  const k = c.coachless;
  return `<section class="panel">
    <h3 class="panel-title">${t.sourcesTitle} <small>${t.ugg} · ${t.coachless} ${esc(c.patch || '')}</small></h3>
    <div class="agree"><div class="ring" style="--p:${c.agreement}">${c.agreement}%</div><p>${esc(t.agreeText(c.agreement))}</p></div>
    <div class="compare">
      <span></span><span class="h">${t.ugg}</span><span class="h">${t.coachless}</span>
      <span class="lab">${t.winRate}</span><b class="${wrClass(u.winRate)}">${u.winRate}% <small class="muted">· ${num(u.games)}</small></b><b class="${wrClass(k.winRate)}">${k.winRate}% <small class="muted">· ${num(k.games)}</small></b>
      <span class="lab">${t.keystone}</span>${runeCell(u.keystone, u.sub)}${runeCell(k.keystone, k.sub)}
      <span class="lab">${t.starterShort}</span>${items(u.starter, k.starter)}${items(k.starter, u.starter)}
      <span class="lab">${t.coreItems}</span>${items(u.core, k.core)}${items(k.core, u.core)}
      <span class="lab">${t.boots}</span>${items([u.boots], [k.boots])}${items([k.boots], [u.boots])}
      <span class="lab">${t.spellsShort}</span>${spells(u.spells)}${spells(k.spells)}
    </div>
    ${k.late?.length ? `<hr class="rule"><div class="sub-title">${t.clLate}</div><div class="opt-col">${k.late.slice(0, 5).map((x) => `<div class="opt">${itemEl(x.id)}<div class="meta"><b>${esc(iname(x.id))}</b><span class="${x.wpa >= 0 ? 'good' : 'bad'}">${x.wpa >= 0 ? '+' : ''}${x.wpa}% WPA</span> <span>· ${num(x.games)}</span></div></div>`).join('')}</div>` : ''}
  </section>`;
}

function runePage(b, i) {
  if (i === 0) return { primary: b.runes.primary, sub: b.runes.sub, perks: b.runes.perks, shards: b.runes.shards, winRate: b.runes.winRate, games: b.runes.games };
  const a = b.runeAlternatives[i - 1];
  return { primary: a.primary, sub: a.sub, perks: a.perks, shards: b.runes.shards, winRate: a.winRate, games: a.games };
}
function renderRunes(b) {
  const t = T();
  const page = runePage(b, S.runeView);
  const tree = (id) => S.data.runes.find((x) => x.id === id);
  const chosen = new Set(page.perks.map((p) => p.id));
  const p = tree(page.primary?.id);
  const s = tree(page.sub?.id);
  const rune = (x) => `<img class="rune ${chosen.has(x.id) ? 'on' : ''}" src="${img.rune(x.icon)}" alt="${esc(x.name)}" tabindex="${chosen.has(x.id) ? 0 : -1}" data-tip="${esc(tipHtml(x.name, x.shortDesc))}">`;
  const prim = p ? p.slots.map((slot, i) => `<div class="rune-row ${i === 0 ? 'key' : ''}">${slot.map(rune).join('')}</div>`).join('') : '';
  const sec = s ? s.slots.slice(1).map((slot) => `<div class="rune-row">${slot.map(rune).join('')}</div>`).join('') : '';
  const shards = page.shards.map((x) => (x.icon ? `<img src="${img.rune(x.icon)}" alt="${esc(x.name)}" tabindex="0" data-tip="<b>${esc(x.name)}</b>">` : '')).join('');
  // alternatives: distinct keystone + secondary tree combos
  const seen = new Set([`${b.runes.perks[0]?.id}/${b.runes.sub?.id}`]);
  const alts = b.runeAlternatives.map((a, i) => ({ a, i: i + 1 })).filter(({ a }) => {
    const k = `${a.keystone.id}/${a.sub?.id}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  const tab = (label, icon, sub, wr, games, i) => `<button role="tab" aria-selected="${S.runeView === i}" data-rv="${i}"><img src="${img.rune(icon)}" alt=""><span class="nm"><span>${esc(label)}</span>${sub ? `<img src="${img.rune(sub.icon)}" alt="${esc(sub.name)}" title="${esc(sub.name)}">` : ''}</span><small class="${wrClass(wr)}">${wr}%</small><small>${num(games)}</small></button>`;
  const tabs = alts.length
    ? `<div class="seg rune-tabs" role="tablist" aria-label="${t.runeAlts}">${tab(b.runes.perks[0]?.name || '', b.runes.perks[0]?.icon, b.runes.sub, b.runes.winRate, b.runes.games, 0)}${alts.slice(0, 3).map(({ a, i }) => tab(a.keystone.name, a.keystone.icon, a.sub, a.winRate, a.games, i)).join('')}</div>`
    : '';
  return `<h3 class="panel-title">${t.runes} <small>${page.winRate}% · ${esc(t.gamesN(num(page.games)))}</small></h3>
    ${tabs}
    <div class="rune-pages">
      <div>${p ? `<div class="tree-head"><img src="${img.rune(p.icon)}" alt="">${esc(p.name)}</div>` : ''}${prim}</div>
      <div>${s ? `<div class="tree-head"><img src="${img.rune(s.icon)}" alt="">${esc(s.name)}</div>` : ''}${sec}<div class="shards">${shards}</div></div>
    </div>
    ${b.runeTips.length || b.consensus?.runeAdvice ? `<ul class="hints">${[...b.runeTips, ...(b.consensus?.runeAdvice ? [b.consensus.runeAdvice] : [])].map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}`;
}
function bindRuneTabs(b) {
  $$('#runesPanel [data-rv]').forEach((el) =>
    el.addEventListener('click', () => {
      S.runeView = Number(el.dataset.rv);
      $('#runesPanel').innerHTML = renderRunes(b);
      bindRuneTabs(b);
      $(`#runesPanel [data-rv="${S.runeView}"]`)?.focus();
    })
  );
}

function renderSkills(b, detail) {
  const t = T();
  const order = b.skills.order || [];
  const maxOrder = b.skillMax?.[0]?.order || (b.skills.priority || '').split('');
  const spellOf = (k) => detail?.spells.find((s) => s.key === k);
  const icon = (k) => (spellOf(k) ? `<img src="${img.spell(spellOf(k).image)}" alt="${k}" tabindex="0" data-tip="${esc(tipHtml(`${k} · ${spellOf(k).name}`, spellOf(k).description))}">` : `<span class="prio"><span class="k">${k}</span></span>`);
  const alts = (b.skillMax || []).slice(1).map((s) => `<span class="muted" style="font-size:13px">${s.order.join(' › ')} · <span class="${wrClass(s.winRate)}">${s.winRate}%</span> · ${num(s.games)}</span>`).join('<br>');
  return `<h3 class="panel-title">${t.skills} <small>${b.skills.winRate}% · ${esc(t.gamesN(num(b.skills.games)))}</small></h3>
    <div class="prio"><span class="sub-title" style="margin:0 8px 0 0">${t.priority}</span>${['R', ...maxOrder].filter((v, i, a) => a.indexOf(v) === i).map((k) => `<span class="k">${k}</span>`).join('<span class="chev">›</span>')}
      ${b.skillMax?.[0] ? `<span class="muted" style="margin-left:8px;font-size:13px"><span class="${wrClass(b.skillMax[0].winRate)}">${b.skillMax[0].winRate}%</span> · ${num(b.skillMax[0].games)}</span>` : ''}</div>
    ${alts ? `<div style="margin:-6px 0 14px">${alts}</div>` : ''}
    ${b.styles?.some((s) => s.id === b.style && !s.main) ? `<p class="note" style="margin:0 0 14px">${t.stSkills}</p>` : ''}
    <div class="skill-scroll"><div class="skill-grid">
      <span></span>${Array.from({ length: 18 }, (_, i) => `<span class="lvl">${i + 1}</span>`).join('')}
      ${['Q', 'W', 'E', 'R'].map((k) => `${icon(k)}${Array.from({ length: 18 }, (_, i) => `<div class="cell ${order[i] === k ? 'on ' + k : ''}"${order[i] === k ? ` style="--n:${i}"` : ''}>${order[i] === k ? k : ''}</div>`).join('')}`).join('')}
    </div></div>
    ${detail && !S.lite ? renderAbilities(detail) : ''}`;
}

function renderAbilities(d) {
  const t = T();
  const list = [
    { k: 'P', name: d.passive.name, desc: d.passive.description, icon: img.passive(d.passive.image), label: t.passive },
    ...d.spells.map((s) => ({ k: s.key, name: s.name, desc: s.description, icon: img.spell(s.image), label: s.key, cd: s.cooldown, cost: s.cost, range: s.range })),
  ];
  return `<div class="sub-title" style="margin-top:22px">${t.abilities}</div>
    <div class="abilities">${list.map((a) => {
      const extra = [a.cd && a.cd !== '0' ? `${t.cooldown}: ${a.cd}s` : '', a.cost && a.cost !== '0' ? `${t.cost}: ${a.cost}` : '', a.range && a.range !== '25000' ? `${t.range}: ${a.range}` : ''].filter(Boolean).join(' · ');
      return `<div class="ability" tabindex="0" data-k="${a.k}" data-tip="${esc(tipHtml(`${a.label} · ${a.name}`, a.desc + (extra ? '\n' + extra : '')))}">
        <img class="poster" src="${VIDEO(d.key, a.k)}.jpg" alt="" loading="lazy" onerror="this.style.display='none'">
        <div class="cap"><img src="${a.icon}" alt=""><span><span class="key">${a.label}</span> ${esc(a.name)}</span></div></div>`;
    }).join('')}</div>
    <p class="ability-hint">${t.abilityClick}</p>`;
}

function bindAbilityVideos(d) {
  $$('#skills .ability').forEach((el) => {
    const open = () => openPlayer(d, el.dataset.k);
    el.addEventListener('click', open);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); } });
    let video = null;
    const play = () => {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      if (!video) {
        video = document.createElement('video');
        video.muted = true; video.loop = true; video.playsInline = true; video.preload = 'auto';
        const base = VIDEO(d.key, el.dataset.k);
        video.innerHTML = `<source src="${base}.webm" type="video/webm"><source src="${base}.mp4" type="video/mp4">`;
        video.addEventListener('error', () => el.classList.remove('playing'), true);
        el.prepend(video);
      }
      el.classList.add('playing');
      video.play().catch(() => el.classList.remove('playing'));
    };
    const stop = () => { el.classList.remove('playing'); video?.pause(); };
    el.addEventListener('mouseenter', play);
    el.addEventListener('focus', play);
    el.addEventListener('mouseleave', stop);
    el.addEventListener('blur', stop);
  });
}

// ---------- floating ability player
function openPlayer(d, k) {
  const t = T();
  const list = [
    { k: 'P', name: d.passive.name, desc: d.passive.description, icon: img.passive(d.passive.image), label: t.passive },
    ...d.spells.map((s) => ({ k: s.key, name: s.name, desc: s.description, icon: img.spell(s.image), label: s.key, cd: s.cooldown, cost: s.cost, range: s.range })),
  ];
  const a = list.find((x) => x.k === k) || list[0];
  S.player = { d, k: a.k };
  const pl = $('#player');
  const opening = pl.hidden;
  if (opening) {
    pl.hidden = false;
    pl.classList.toggle('big', !!playerBox()?.big);
    placePlayer(playerBox());
  }
  $('#playerTabs').innerHTML = list.map((x) => `<button role="tab" aria-selected="${x.k === a.k}" data-k="${x.k}" title="${esc(x.name)}"><img src="${x.icon}" alt=""><span>${x.label === t.passive ? 'P' : x.label}</span></button>`).join('');
  $$('#playerTabs button').forEach((b) => b.addEventListener('click', () => openPlayer(d, b.dataset.k)));
  const v = $('#playerVideo');
  const base = VIDEO(d.key, a.k);
  $('#playerEmpty').hidden = true;
  v.hidden = false;
  v.innerHTML = `<source src="${base}.webm" type="video/webm"><source src="${base}.mp4" type="video/mp4">`;
  v.poster = `${base}.jpg`;
  v.onerror = null;
  v.querySelector('source:last-child').onerror = () => { v.hidden = true; $('#playerEmpty').hidden = false; $('#playerEmpty').textContent = t.noVideo; };
  v.load();
  v.play().catch(() => {});
  const facts = [a.cd && a.cd !== '0' ? `${t.cooldown}: ${a.cd}s` : '', a.cost && a.cost !== '0' ? `${t.cost}: ${a.cost}` : '', a.range && a.range !== '25000' ? `${t.range}: ${a.range}` : ''].filter(Boolean).join(' · ');
  $('#playerInfo').innerHTML = `<b><span class="k">${esc(a.label)}</span>${esc(a.name)}</b><p>${esc(stripHtml(a.desc))}</p>${facts ? `<div class="facts-line">${esc(facts)}</div>` : ''}`;
  $$('#skills .ability').forEach((el) => el.classList.toggle('current', el.dataset.k === a.k));
  // place again once the content has its real height (a remembered spot wins; the default is bottom-right)
  if (opening) requestAnimationFrame(() => placePlayer(playerBox() || { w: pl.offsetWidth }));
}
// The player is a free-floating window: drag it by its header, resize it from the corner grip,
// double-click the header (or the enlarge button) to toggle a big size. Position/size are remembered.
const PLAYER_MIN = 300;
const playerBox = () => read('playerBox', null);
function placePlayer(box) {
  const pl = $('#player');
  const vw = innerWidth, vh = innerHeight;
  // 16:9 clip + header + a few lines of description must fit in the window height
  const fitW = ((vh - 16 - 170) * 16) / 9;
  const w = Math.round(Math.max(PLAYER_MIN, Math.min(box?.w || 460, vw - 16, fitW)));
  pl.style.width = `${w}px`;
  const h = pl.offsetHeight || w * 0.75;
  const x = Math.round(Math.max(8, Math.min(box?.x ?? vw - w - 20, vw - w - 8)));
  const y = Math.round(Math.max(8, Math.min(box?.y ?? vh - h - 20, vh - Math.min(h + 8, vh - 8))));
  pl.style.left = `${x}px`;
  pl.style.top = `${y}px`;
  return { x, y, w };
}
function savePlayerBox() {
  const r = $('#player').getBoundingClientRect();
  localStorage.setItem('playerBox', JSON.stringify({ x: Math.round(r.left), y: Math.round(r.top), w: Math.round(r.width), big: $('#player').classList.contains('big') }));
}
function togglePlayerSize() {
  const pl = $('#player');
  const r = pl.getBoundingClientRect();
  const big = !pl.classList.contains('big');
  pl.classList.toggle('big', big);
  const w = big ? Math.min(innerWidth - 40, 980) : 460;
  // grow around the current centre so the clip stays where you were looking
  placePlayer({ w, x: r.left + r.width / 2 - w / 2, y: big ? Math.max(20, r.top - (w - r.width) * 0.4) : r.top });
  savePlayerBox();
}
function bindPlayerWindow() {
  const pl = $('#player');
  const drag = (handle, onMove) => handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('button')) return;
    e.preventDefault();
    handle.setPointerCapture(e.pointerId);
    const r = pl.getBoundingClientRect();
    const start = { px: e.clientX, py: e.clientY, x: r.left, y: r.top, w: r.width };
    pl.classList.add('moving');
    let raf = 0;
    let lastEv = null;
    const move = (ev) => {
      lastEv = ev;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => onMove(start, ev.clientX - start.px, ev.clientY - start.py));
    };
    const up = () => {
      cancelAnimationFrame(raf);
      if (lastEv) onMove(start, lastEv.clientX - start.px, lastEv.clientY - start.py); // apply the final frame before saving
      handle.removeEventListener('pointermove', move);
      pl.classList.remove('moving');
      savePlayerBox();
    };
    handle.addEventListener('pointermove', move);
    handle.addEventListener('pointerup', up, { once: true });
    handle.addEventListener('pointercancel', up, { once: true });
  });
  drag($('#playerHead'), (s0, dx, dy) => placePlayer({ x: s0.x + dx, y: s0.y + dy, w: s0.w }));
  drag($('#playerResize'), (s0, dx, dy) => { pl.classList.remove('big'); placePlayer({ x: s0.x, y: s0.y, w: s0.w + Math.max(dx, dy * 16 / 9) }); });
  $('#playerHead').addEventListener('dblclick', (e) => { if (!e.target.closest('button')) togglePlayerSize(); });
  $('#playerSize').addEventListener('click', togglePlayerSize);
  addEventListener('resize', () => { if (!pl.hidden) placePlayer({ x: pl.offsetLeft, y: pl.offsetTop, w: pl.offsetWidth }); });
}

function closePlayer() {
  const pl = $('#player');
  if (!pl || pl.hidden) return;
  pl.hidden = true;
  $('#playerVideo').pause();
  S.player = null;
  $$('#skills .ability.current').forEach((el) => el.classList.remove('current'));
}

async function loadDetail(b) {
  let detail = null;
  try { detail = await api(`/api/champion?id=${encodeURIComponent(b.champion)}&lang=${S.lang}`); } catch {}
  if (S.build !== b || !$('#skills')) return;
  if (detail) {
    $('#skills').innerHTML = renderSkills(b, detail);
    if (S.lite) return;
    bindAbilityVideos(detail);
    setupSkins(b, detail);
  }
}

// ---------------------------------------------------------------- skins & chromas
// Skins swap the splash art; chromas are recolours of one skin (same splash), so the chosen chroma's
// model render floats over the art instead.
const swatch = (colors) => {
  const [a, b2] = [colors?.[0] || '#888', colors?.[1] || colors?.[0] || '#888'];
  return `background:linear-gradient(135deg, ${a} 0 50%, ${b2} 50% 100%)`;
};
const withTransition = (fn) => (document.startViewTransition && !calm() ? document.startViewTransition(fn) : fn());

function setupSkins(b, d) {
  const skins = d.skins || [];
  if (!skins.length || !$('#skinCtl')) return;
  const ctl = $('#skinCtl');
  if (skins.length > 1 || skins[0].chromas?.length) ctl.hidden = false;
  let i = skins.findIndex((s) => s.num === (S.skins[b.champion] || 0));
  if (i < 0) { i = 0; delete S.skins[b.champion]; save(); renderSkinArt(b.champion, 0); }
  const t = T();

  // The figure enters once, with its picture: it waits until the image is downloaded and decoded, so the
  // entrance never plays over an empty 0px image and then again when the picture lands (the old double blink).
  let chromaReq = 0;
  const showChroma = async (skin) => {
    const c = skin.chromas?.find((x) => x.id === S.chromas[b.champion]);
    const fig = $('#chromaFig');
    const my = ++chromaReq;
    if (!c) { fig.hidden = true; return; }
    const pic = new Image();
    pic.src = c.img;
    try { await pic.decode(); } catch {}
    if (my !== chromaReq || !fig.isConnected) return; // another swatch was picked meanwhile
    $('#chromaImg').src = c.img;
    $('#chromaCap').textContent = c.name.replace(/^.*\(([^)]+)\)$/, '$1');
    fig.hidden = false;
    fig.classList.remove('in'); void fig.offsetWidth; fig.classList.add('in');
  };
  const warm = new Set(); // start the download on hover/focus, so the click usually finds it ready
  const prefetch = (c) => { if (c && !warm.has(c.id)) { warm.add(c.id); new Image().src = c.img; } };
  const renderChromas = (skin) => {
    const row = $('#chromaRow');
    const list = skin.chromas || [];
    row.hidden = !list.length;
    if (!list.length) return showChroma(skin);
    const cur = S.chromas[b.champion];
    row.innerHTML = `<button class="chroma base" role="radio" aria-checked="${!list.some((c) => c.id === cur)}" aria-label="${esc(t.baseColors)}" data-tip="${esc(`<b>${esc(t.baseColors)}</b>`)}"></button>` +
      list.map((c) => `<button class="chroma" role="radio" aria-checked="${c.id === cur}" style="${swatch(c.colors)}" data-id="${c.id}" aria-label="${esc(c.name)}" data-tip="${esc(`<b>${esc(c.name)}</b>`)}"></button>`).join('');
    row.querySelectorAll('.chroma[data-id]').forEach((el) => {
      const c = list.find((x) => x.id === Number(el.dataset.id));
      el.addEventListener('pointerenter', () => prefetch(c));
      el.addEventListener('focus', () => prefetch(c));
    });
    row.querySelectorAll('.chroma').forEach((el) => el.addEventListener('click', () => {
      const id = Number(el.dataset.id) || 0;
      if (id) S.chromas[b.champion] = id; else delete S.chromas[b.champion];
      save();
      row.querySelectorAll('.chroma').forEach((x) => x.setAttribute('aria-checked', String(x === el)));
      showChroma(skin);
    }));
    showChroma(skin);
  };
  const show = (keepChroma) => {
    const s = skins[i];
    const rar = gemImg(s.rarity, t.rarity[s.rarity]);
    $('#skinName').innerHTML = `${rar}<span>${esc(s.name)}</span>${s.chromas?.length ? `<small>${s.chromas.length}</small>` : ''}`;
    $('#skinName').title = `${t.skinOf(skins.length, i + 1)} · ${t.skinsBtn}`;
    if (!keepChroma && !s.chromas?.some((c) => c.id === S.chromas[b.champion])) delete S.chromas[b.champion];
    S.skins[b.champion] = s.num;
    if (!S.skins[b.champion]) delete S.skins[b.champion];
    save();
    renderChromas(s);
    setHeroVideo(s);
    // preload neighbours for instant switching
    [skins[(i + 1) % skins.length], skins[(i - 1 + skins.length) % skins.length]].forEach((x) => { new Image().src = img.splash(b.champion, x.num); });
  };
  const go = (n) => { i = (n + skins.length) % skins.length; withTransition(() => { renderSkinArt(b.champion, skins[i].num); show(); }); };
  $('#skinPrev').onclick = () => go(i - 1);
  $('#skinNext').onclick = () => go(i + 1);
  $('#skinPrev').hidden = $('#skinNext').hidden = skins.length < 2;
  $('#skinName').onclick = () => openSkinGallery(b, skins, (n) => go(n));
  show(true);
}

// Riot's animated splash for this skin, if it has one; otherwise the still splash stays alone.
function setHeroVideo(skin) {
  const art = $('#heroArt');
  if (!art) return;
  const src = skin?.video && (innerWidth > 760 ? skin.video : skin.videoSmall || skin.video);
  const old = $('#heroVideo');
  if (old && old.dataset.src === src) return;
  old?.remove();
  if (!src || calm()) return; // reduced motion: keep the still splash
  const v = document.createElement('video');
  Object.assign(v, { id: 'heroVideo', className: 'hero-video', muted: true, loop: true, playsInline: true, autoplay: true, preload: 'auto' });
  v.dataset.src = src;
  v.setAttribute('aria-hidden', 'true');
  v.addEventListener('playing', () => v.classList.add('on'), { once: true }); // fade in on the first real frame, never over a blank one
  v.addEventListener('error', () => v.remove(), { once: true });
  v.src = src;
  art.append(v);
  if (document.hidden || !document.hasFocus()) v.pause();
}

function renderSkinArt(champ, num) {
  const art = $('#heroArt');
  if (art) art.style.backgroundImage = `url(${img.splash(champ, num)}), url(${img.splash(champ)})`;
  setBackdrop(champ, num);
  if (S.me === champ) $('#myChamp').style.backgroundImage = `url(${img.loading(champ, num)}), url(${img.loading(champ)})`;
}

function openSkinGallery(b, skins, onPick) {
  const t = T();
  const dlg = $('#skinsDlg');
  const cur = S.skins[b.champion] || 0;
  $('#skinsTitle').textContent = t.skinsTitle(cname(b.champion), skins.length);
  $('#skinsGrid').innerHTML = skins.map((s, i) => `
    <button class="skin-card ${s.num === cur ? 'sel' : ''}" data-i="${i}" style="--i:${Math.min(i, 24)}" aria-pressed="${s.num === cur}">
      <img loading="lazy" src="${img.loading(b.champion, s.num)}" alt="">
      <span class="sc-meta">
        <b>${esc(s.name)}</b>
        <span class="sc-sub">${GEMS.has(s.rarity) ? `${gemImg(s.rarity, t.rarity[s.rarity])}${esc(t.rarity[s.rarity] || s.rarity)}` : ''}${s.legacy ? `<em>${t.legacy}</em>` : ''}</span>
        ${s.chromas?.length ? `<span class="sc-chromas" aria-label="${esc(t.chromasN(s.chromas.length))}">${s.chromas.slice(0, 8).map((c) => `<i style="${swatch(c.colors)}"></i>`).join('')}${s.chromas.length > 8 ? `<small>+${s.chromas.length - 8}</small>` : ''}</span>` : ''}
      </span>
    </button>`).join('');
  $$('#skinsGrid .skin-card').forEach((el) => el.addEventListener('click', () => { dlg.close(); onPick(Number(el.dataset.i)); }));
  dlg.showModal();
  $('#skinsGrid .skin-card.sel')?.scrollIntoView({ block: 'center' });
  $('#skinsGrid .skin-card.sel, #skinsGrid .skin-card')?.focus();
}

function renderAnalysis(b) {
  const t = T();
  const a = b.analysis;
  if (!a.count) return `<section class="panel"><h3 class="panel-title">${t.enemyAnalysis}</h3><p class="note" style="margin:0">${t.noEnemies}</p></section>`;
  const ap = a.apShare;
  const maxScore = Math.max(1, ...b.threats.map((x) => x.score));
  const lane = b.laneInfo.map((l) => `<div class="sub-title" style="margin-top:18px">${t.laneMatchup}</div>
    <div class="lane"><img src="${img.champ(l.champion)}" alt=""><div><div>${t.vs} <b>${esc(cname(l.champion))}</b> <b class="${wrClass(l.winRate)}" style="margin-left:6px">${l.winRate}%</b> <span class="muted" style="font-size:13px">· ${esc(t.gamesN(num(l.games)))}</span></div>${wrBar(l.winRate)}</div></div>`).join('');
  return `<section class="panel">
    <h3 class="panel-title">${t.enemyAnalysis}</h3>
    <div class="split"><span class="a">${t.physical} ${100 - ap}%</span><span class="p">${t.magic} ${ap}%</span></div>
    <div class="dmg" role="img" aria-label="${t.physical} ${100 - ap}%, ${t.magic} ${ap}%"><i style="width:${100 - ap}%"></i><i style="width:${ap}%"></i></div>
    <div class="threats">${b.threats.map((x) => `<div class="threat"><span class="t">${t.threats[x.key]}</span>${x.champs.length ? faces(x.champs) : ''}<span class="lvl-bar" aria-hidden="true"><i style="width:${(x.score / maxScore) * 100}%"></i></span></div>`).join('') || `<p class="note" style="margin:0">${t.balanced}</p>`}</div>
    ${lane}
  </section>`;
}

function renderChanges(notes) {
  const t = T();
  const c = notes.champion;
  return `<section class="panel changes" id="changes">
    <h3 class="panel-title">${esc(t.patchChanges(notes.patch))}</h3>
    ${c.context ? `<p class="context">${esc(c.context)}</p>` : ''}
    ${c.groups.map((g) => `<div class="grp">${g.title ? `<div class="grp-t">${g.icon ? `<img src="${img.spell(g.icon)}" alt="" onerror="this.remove()">` : ''}${esc(g.title)}</div>` : ''}<ul>${g.lines.map((l) => (l.to ? `<li><b>${esc(l.label || '')}</b>: <span class="from">${esc(l.from)}</span> ➜ <span class="to">${esc(l.to)}</span></li>` : `<li>${esc(l.text)}</li>`)).join('')}</ul></div>`).join('')}
    <p style="margin:14px 0 0;font-size:13px"><a href="${esc(notes.url)}" target="_blank" rel="noopener">${t.readNotes} ↗</a></p>
  </section>`;
}

function renderMatchups(b) {
  const t = T();
  if (!b.bestMatchups.length) return '';
  const row = (m) => `<button class="mu" data-lane="${m.champion}" title="${esc(t.setLane)}"><img src="${img.champ(m.champion)}" alt=""><span class="nm">${esc(cname(m.champion))}<small>${esc(t.gamesN(num(m.games)))}</small></span>${listBar(m.winRate)}<span class="v ${wrClass(m.winRate)}">${m.winRate}%</span></button>`;
  return `<section class="panel">
    <h3 class="panel-title">${t.matchups} ${b.matchupTiers && tiersKey(b.matchupTiers) !== tiersKey(b.tiers) ? `<small>${esc(tiersLabel(b.matchupTiers))}</small>` : ''}</h3>
    <div class="sub-title">${t.easiest}</div><div class="mu-list">${b.bestMatchups.map(row).join('')}</div>
    <hr class="rule">
    <div class="sub-title">${t.hardest}</div><div class="mu-list">${b.worstMatchups.map(row).join('')}</div>
  </section>`;
}

function renderDuos(b) {
  const t = T();
  const d = b.duos;
  if (!d?.best?.length || !d.partnerRole) return '';
  const row = (m) => `<button class="mu" data-champ="${m.champion}"><img src="${img.champ(m.champion)}" alt=""><span class="nm">${esc(cname(m.champion))}<small>${esc(t.gamesN(num(m.games)))}</small></span>${listBar(m.winRate)}<span class="v ${wrClass(m.winRate)}">${m.winRate}%</span></button>`;
  return `<section class="panel">
    <h3 class="panel-title">${esc(t.teammates(t.roles[d.partnerRole]))}</h3>
    <div class="mu-list">${d.best.map(row).join('')}</div>
  </section>`;
}

function renderProfile(p) {
  const t = T();
  const keys = ['damage', 'toughness', 'control', 'mobility', 'utility'];
  const facts = [
    [t.damageType, p.adaptive], [t.rangeType, p.rangetype && `${p.rangetype}${p.range ? ` (${p.range})` : ''}`], [t.resource, p.resource],
    [t.released, p.released], [t.lastChanged, p.lastChanged && `${t.patch} ${p.lastChanged}`],
  ].filter(([, v]) => v);
  return `<section class="panel">
    <h3 class="panel-title">${t.profile}</h3>
    <div class="ratings">${keys.filter((k) => p[k]).map((k) => `<div class="rating"><span>${t.ratings[k]}</span><span class="pips" role="img" aria-label="${p[k]} / 3">${[1, 2, 3].map((n) => `<i class="${n <= p[k] ? 'on' : ''}"></i>`).join('')}</span></div>`).join('')}</div>
    <dl class="facts">${facts.map(([k, v]) => `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>
  </section>`;
}

function renderTips(b, champ) {
  const t = T();
  return `<section class="panel tips">
    <h3 class="panel-title">${t.tips}</h3>
    <div class="tip-block"><div class="sub-title">${t.forThisGame}</div><ul>${b.tips.general.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>
    ${b.tips.yourChampion.length ? `<div class="tip-block"><div class="sub-title">${esc(t.howToPlay(champ.name))}</div><ul>${b.tips.yourChampion.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
    ${b.tips.perEnemy.length ? `<div class="tip-block"><div class="sub-title">${t.vsEach}</div>${b.tips.perEnemy.map((e) => `<div class="enemy-tip"><img src="${img.champ(e.champion)}" alt=""><div><b>${esc(cname(e.champion))}</b><ul>${e.tips.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div></div>`).join('')}</div>` : ''}
  </section>`;
}

// ---------------------------------------------------------------- tier list
// Sortable columns. One click: best first (A-Z for names). Again: reversed. Third click: back to the tier order.
const tierCls = (x) => (x === 'S+' ? 'Sp' : x);
const TIER_RANK = { 'S+': 0, S: 1, A: 2, B: 3, C: 4, D: 5 };
const TIER_COLS = [
  { key: 'tier', cls: '', get: (r) => -(TIER_RANK[r.tier] ?? 9) },
  { key: null },
  { key: 'champion', cls: '', get: (r) => cname(r.champion), text: true },
  { key: 'winRate', cls: '', get: (r) => r.winRate },
  { key: 'pickRate', cls: 'r hide-sm', get: (r) => r.pickRate },
  { key: 'banRate', cls: 'r hide-sm', get: (r) => r.banRate },
  { key: 'games', cls: 'r hide-sm', get: (r) => r.games },
];
const tierSortDefault = () => ({ key: null, dir: 'desc' });
function sortTierRows(rows) {
  const { key, dir } = S.tierSort;
  const col = TIER_COLS.find((c) => c.key && c.key === key);
  if (!col) return rows;
  const sign = dir === 'desc' ? 1 : -1;
  return [...rows].sort((a, b) => {
    const x = col.get(a), y = col.get(b);
    const d = col.text ? x.localeCompare(y, S.lang) : (y ?? -Infinity) - (x ?? -Infinity);
    return sign * d || (b.winRate - a.winRate);
  });
}
const tierHead = (t) => {
  const label = { tier: 'Tier', champion: t.champion, winRate: t.winRate, pickRate: t.pickRate, banRate: t.banRate, games: t.games };
  return `<div class="trow head" role="row">${TIER_COLS.map((c) => {
    if (!c.key) return '<span></span>';
    const on = S.tierSort.key === c.key;
    const aria = on ? ((S.tierSort.dir === 'desc') !== !!c.text ? 'descending' : 'ascending') : 'none';
    return `<span class="${c.cls}" role="columnheader" aria-sort="${aria}"><button class="th-sort${on ? ' on' : ''}" data-sort="${c.key}" title="${esc(t.sortBy(label[c.key]))}">${esc(label[c.key])}<i aria-hidden="true">${on ? (S.tierSort.dir === 'desc' ? '▼' : '▲') : '▼'}</i></button></span>`;
  }).join('')}</div>`;
};
// real rows with placeholder cells: the same grid, padding and 40px icon, as many as this lane had last time
const tierSkeleton = (n) => `<div class="trow sk-row" aria-hidden="true"><span class="sk"></span><span class="sk img"></span><span class="sk" style="width:60%"></span><span class="sk"></span><span class="sk hide-sm"></span><span class="sk hide-sm"></span><span class="sk hide-sm"></span></div>`.repeat(n);
// Views whose height depends on the data (patch notes, your games): the placeholder takes the height the
// view had last time at this width, so the page below doesn't jump when the content lands.
const hKey = (k) => `h:${k}:${innerWidth > 760 ? 'wide' : 'narrow'}`;
const lastH = (k, d = 900) => Number(localStorage.getItem(hKey(k))) || d;
const keepH = (k, el) => requestAnimationFrame(() => localStorage.setItem(hKey(k), String(Math.round(el.getBoundingClientRect().height))));

async function renderTier(resort = false) {
  const t = T();
  $('#tierRoles').innerHTML = ROLE_KEYS.map((r) => `<button role="radio" aria-checked="${S.tierRole === r}" data-r="${r}"><img src="${ROLE_ICON(r)}" alt="">${t.roles[r]}</button>`).join('');
  $$('#tierRoles button').forEach((b) => b.addEventListener('click', () => { S.tierRole = b.dataset.r; renderTier(); }));
  const rank = tiersKey();
  const top = $('#tierTop');
  top.hidden = S.lite;
  if (S.lite) top.innerHTML = '';
  const topHead = `<h3 class="side-head">${esc(t.tierTop(t.roles[S.tierRole]))}</h3>`;
  if (!S.tierCache[rank]) {
    if (!S.lite) top.innerHTML = `${topHead}<div class="tt-row">${'<span class="sk"></span>'.repeat(5)}</div>`;
    $('#tierTable').innerHTML = tierHead(t) + tierSkeleton(read('tierRows', {})[S.tierRole] || 30);
    try {
      const tl = await api(`/api/tierlist?tiers=${rank}`);
      S.tierCache[rank] = tl;
    } catch (e) {
      top.hidden = true;
      $('#tierTable').innerHTML = `<div class="error">${esc(e.message)}<button class="btn" id="retryTier">${t.retry}</button></div>`;
      $('#retryTier').onclick = () => renderTier();
      return;
    }
    if (rank !== tiersKey()) return;
  }
  const tl = S.tierCache[rank];
  const changed = new Set(tl.changed || []);
  $('#tierSub').textContent = t.tierSub(tl.patch, tiersLabel(tl.tiers));
  const rows = sortTierRows(tl.roles[S.tierRole] || []);
  const best = S.lite ? [] : (tl.roles[S.tierRole] || []).slice(0, 5); // always the tier order, whatever the table is sorted by
  top.hidden = !best.length;
  if (best.length && !resort) top.innerHTML = `${topHead}<div class="tt-row">${best.map((r) => `<button class="tt-card" data-id="${r.champion}" aria-label="${esc(`${cname(r.champion)}, tier ${r.tier}, ${t.winRate} ${r.winRate}%`)}"><span class="tt-art" style="background-image:url(${img.loading(r.champion)})"></span><span class="tier ${tierCls(r.tier)}">${r.tier}</span><span class="nm">${esc(cname(r.champion))}</span><span class="wr ${wrClass(r.winRate)}">${r.winRate}%</span></button>`).join('')}</div>`;
  const grouped = !S.lite && (!S.tierSort.key || S.tierSort.key === 'tier');
  localStorage.setItem('tierRows', JSON.stringify({ ...read('tierRows', {}), [S.tierRole]: rows.length }));
  $('#tierTable').innerHTML = rows.length
    ? tierHead(t) +
      rows.map((r, i) => `<div class="trow${grouped && i && rows[i - 1].tier !== r.tier ? ' brk' : ''}" role="button" tabindex="0" data-id="${r.champion}"><span class="tier ${tierCls(r.tier)}">${r.tier}</span><img loading="lazy" src="${img.champ(r.champion)}" alt=""><span class="cn">${esc(cname(r.champion))}${changed.has(r.champion) ? `<span class="chg">${S.lite ? esc(t.changedTag('')) : t.changedNow}</span>` : ''}</span><span class="wrc"><b class="${wrClass(r.winRate)}">${r.winRate}%</b>${wrBar(r.winRate, 5)}</span><span class="r hide-sm">${r.pickRate}%</span><span class="r hide-sm">${r.banRate}%</span><span class="r hide-sm muted">${num(r.games)}</span></div>`).join('')
    : `<p class="note">${t.tierEmpty}</p>`;
  if (!resort) {
    stagger($$('#tierTable .trow'), 24);
    $('#tierTable').classList.remove('enter'); void $('#tierTable').offsetWidth; $('#tierTable').classList.add('enter');
  } else $('#tierTable').classList.remove('enter');
  $$('#tierTable .th-sort').forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.sort, cur = S.tierSort;
    S.tierSort = cur.key !== k ? { key: k, dir: 'desc' } : cur.dir === 'desc' ? { key: k, dir: 'asc' } : tierSortDefault();
    localStorage.setItem('tierSort', JSON.stringify(S.tierSort));
    renderTier(true);
    $(`#tierTable .th-sort[data-sort="${k}"]`)?.focus();
  }));
  $$('#tierTable .trow[data-id], #tierTop [data-id]').forEach((el) => {
    const go = () => { S.me = el.dataset.id; S.role = S.tierRole; for (const [k, c] of Object.entries(S.enemies)) if (c === S.me) delete S.enemies[k]; save(); renderDraft('me'); loadBuild(); showView('build'); window.scrollTo({ top: 0, behavior: 'smooth' }); };
    if (el.tagName === 'BUTTON') { el.onclick = go; return; } // the five cards outlive a re-sort: one handler each
    el.addEventListener('click', go);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
  });
}

// ---------------------------------------------------------------- patch notes
async function renderPatch() {
  const t = T();
  if (!S.patchNotes) {
    $('#patchBody').innerHTML = `<div class="sk" style="height:${lastH('patch')}px"></div>`;
    try { S.patchNotes = await api('/api/patchnotes'); } catch (e) { $('#patchBody').innerHTML = `<div class="error">${esc(e.message)}</div>`; return; }
  }
  const n = S.patchNotes;
  const champs = Object.entries(n.champions || {});
  $('#patchTitle').textContent = t.patchTitle(n.patch);
  $('#patchSub').innerHTML = n.missing ? esc(t.patchMissing) : `${esc(t.patchSub(champs.length))} <a href="${esc(n.url)}" target="_blank" rel="noopener">${t.readNotes} ↗</a>`;
  const items = Object.entries(n.items || {});
  const card = (head, c, champId) => `<section class="panel changes patch-card"><div class="head">${head}${champId ? `<button class="btn" data-open="${champId}">${t.openBuild}</button>` : ''}</div>
    ${c.context ? `<p class="context">${esc(c.context)}</p>` : ''}
    ${c.groups.map((g) => `<div class="grp">${g.title ? `<div class="grp-t">${g.icon ? `<img src="${img.spell(g.icon)}" alt="" onerror="this.remove()">` : ''}${esc(g.title)}</div>` : ''}<ul>${g.lines.map((l) => (l.to ? `<li><b>${esc(l.label || '')}</b>: <span class="from">${esc(l.from)}</span> ➜ <span class="to">${esc(l.to)}</span></li>` : `<li>${esc(l.text)}</li>`)).join('')}</ul></div>`).join('')}</section>`;
  // buffs, then nerfs, then adjustments; in each one the champions come before the items, in Riot's order
  const cards = [
    ...champs.filter(([id]) => S.data.champById[id]).map(([id, c]) => [c.kind, card(`<img src="${img.champ(id)}" alt=""><b>${esc(cname(id))}</b>`, c, id)]),
    ...items.map(([id, c]) => [c.kind, card(`${S.data.items[id] ? `<img src="${img.item(id)}" alt="">` : ''}<b>${esc(c.name || iname(id))}</b>`, c)]),
  ];
  $('#patchBody').innerHTML = ['buff', 'nerf', 'adjust'].map((kind) => {
    const list = cards.filter(([k]) => (k || 'adjust') === kind);
    return list.length ? `<section class="patch-kind ${kind}" aria-labelledby="patch-${kind}"><h3 class="panel-title" id="patch-${kind}">${t.patchKinds[kind]} <small>${list.length}</small></h3><div class="patch-grid">${list.map(([, html]) => html).join('')}</div></section>` : '';
  }).join('');
  keepH('patch', $('#patchBody'));
  $$('#patchBody [data-open]').forEach((b) => b.addEventListener('click', () => { S.me = b.dataset.open; S.role = ''; save(); renderDraft('me'); loadBuild(); showView('build'); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
}

// ---------------------------------------------------------------- my games
async function renderGames(forceSync) {
  const t = T();
  const body = $('#gamesBody');
  if (!S.games || forceSync) body.innerHTML = `<div class="sk" style="height:${lastH('games')}px"></div>`;
  try {
    S.games = await api(`/api/games?lang=${S.lang}`);
  } catch (e) {
    body.innerHTML = `<div class="error">${esc(e.message)}<button class="btn" id="retryGames">${t.retry}</button></div>`;
    $('#retryGames').onclick = () => renderGames(true);
    return;
  }
  const g = S.games;
  const me = g.me;
  const head = me ? `<div class="me-head">
      <img class="avatar" src="${DD}/${S.data.version}/img/profileicon/${me.icon}.png" alt="" onerror="this.style.visibility='hidden'">
      <div><h2>${esc(me.name || '')}</h2><div class="rk">${me.tier ? `<img src="${RANK_ICON(me.tier)}" alt="">${TIER_LABEL[me.tier]} ${esc(me.division || '')} · ${me.lp ?? 0} LP · ${me.wins ?? 0}W ${me.losses ?? 0}L` : ''}</div></div>
      <button class="btn" id="syncBtn">${g.clientRunning ? t.sync : t.clientOff}</button></div>` : '';
  if (!g.summary) { // no games, or only remakes
    body.innerHTML = `${head}<div class="games-empty"><h2>${t.gamesEmptyTitle}</h2><p>${g.clientRunning ? t.gamesEmptyOn : t.gamesEmptyOff}</p></div>`;
    $('#syncBtn')?.addEventListener('click', () => renderGames(true));
    keepH('games', body);
    return;
  }
  const s = g.summary;
  const kpi = (v, l, cls = '') => `<div class="kpi"><b class="${cls}">${v}</b><span>${l}</span></div>`;
  const ring = (v, extra = '') => `<div class="impact" style="--p:${v};--c:${v >= 60 ? 'var(--good)' : v < 40 ? 'var(--bad)' : 'var(--gold)'}">${v}${extra}</div>`;
  // "You killed Viego with Lux, 14:57" for every kill and death, on the map and on the line under it
  const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;
  const evText = (e) => {
    const mates = e.with.map(cname).join(', ');
    return `${e.type === 'kill' ? t.evKill(cname(e.foe), mates) : e.type === 'assist' ? t.evAssist(cname(e.foe)) : e.foe ? t.evDeath(cname(e.foe), mates) : t.evExec}, ${clock(e.t)}`;
  };
  const MAP = [-120, 14990]; // Riot's minimap image covers this span of game units
  const pct = (v) => Math.max(1, Math.min(99, ((v - MAP[0]) / MAP[1]) * 100)).toFixed(1);
  const story = (x) => {
    const c = x.coach;
    const moments = c.moments.map((m) => {
      const inner = `<b class="${m.tone}">${m.tone === 'good' ? t.momentGood : t.momentBad}</b><span>${esc(m.text)}</span>`;
      return m.ev.length ? `<li><button class="moment" aria-pressed="false" data-ev="${m.ev.join(',')}">${inner}</button></li>` : `<li><div class="moment">${inner}</div></li>`;
    }).join('');
    const mapped = c.events.filter((e) => e.type !== 'assist' && e.x != null);
    const n = (type) => c.events.filter((e) => e.type === type).length;
    const dots = mapped.map((e) => `<span class="ev ${e.type}" data-t="${e.t}" data-tip="${esc(esc(evText(e)))}" style="left:${pct(e.x)}%;bottom:${pct(e.y)}%">${e.type === 'death' && e.foe ? `<img src="${img.champ(e.foe)}" alt="">` : ''}</span>`).join('');
    const marks = c.events.map((e) => `<span class="ev ${e.type}" data-t="${e.t}" data-tip="${esc(esc(evText(e)))}" style="left:${Math.min(100, (e.t / x.duration) * 100).toFixed(1)}%"></span>`).join('');
    const ticks = [];
    for (let m = 10; m * 60 < x.duration - 90; m += 10) ticks.push(`<i style="left:${((m * 60) / x.duration * 100).toFixed(1)}%">${m}:00</i>`);
    return `<div class="story">
        <div class="story-text">
          <h3 class="sub-title">${t.coachTips}</h3>
          ${moments ? `<ul class="moments">${moments}</ul>` : `<p class="note" style="margin:0">${t.quietGame}</p>`}
          ${c.goal ? `<p class="goal"><b>${t.nextGame}</b>${esc(c.goal)}</p>` : ''}
        </div>
        ${mapped.length ? `<div class="kmap" role="img" aria-label="${esc(t.mapLabel(n('kill'), n('death')))}"><img src="${DD}/${S.data.version}/img/map/map11.png" alt="" loading="lazy">${dots}</div>` : ''}
        ${c.events.length ? `<div class="kline"><div class="kline-track" aria-hidden="true">${ticks.join('')}${marks}</div><div class="kline-key"><span class="kill">${t.legendKill} ${n('kill')}</span><span class="death">${t.legendDeath} ${n('death')}</span><span class="assist">${t.legendAssist} ${n('assist')}</span></div></div>` : ''}
      </div>`;
  };
  const compare = (x) => {
    const f = (k, v) => (v == null || !isFinite(v) ? '-' : ['kp', 'dmg', 'obj'].includes(k) ? `${Math.round(v * 100)}%` : k === 'dpm' ? num(Math.round(v)) : v.toFixed(k === 'csm' ? 1 : 2));
    const hasAvg = x.compare.some((r) => r.avg != null);
    return `<table class="cmp"><thead><tr><td></td><th scope="col">${t.cmpYou}</th>${x.opponent ? `<th scope="col"><img src="${img.champ(x.opponent.champ)}" alt="">${esc(cname(x.opponent.champ))}</th>` : ''}${hasAvg ? `<th scope="col">${t.cmpAvg}</th>` : ''}</tr></thead><tbody>${x.compare.map((r) => `<tr><th scope="row">${t.cmp[r.key]}</th><td><b class="${r.opp == null ? '' : r.me >= r.opp * 1.1 ? 'good' : r.me <= r.opp * 0.9 ? 'bad' : ''}">${f(r.key, r.me)}</b></td>${x.opponent ? `<td>${f(r.key, r.opp)}</td>` : ''}${hasAvg ? `<td>${f(r.key, r.avg)}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  };
  const latest = g.games.find((x) => !x.remake);
  const gameCard = (x) => {
    const m = x.metrics;
    const date = new Date(x.created).toLocaleDateString(S.lang === 'ro' ? 'ro-RO' : 'en-US', { day: 'numeric', month: 'short' });
    const when = S.lite ? date : new Date(x.created).toLocaleTimeString(S.lang === 'ro' ? 'ro-RO' : 'en-US', { hour: '2-digit', minute: '2-digit', hour12: false }); // the day is the heading above
    if (x.remake) return `<div class="game remake"><img src="${img.champ(x.champ)}" alt=""><div><div class="line1">${esc(cname(x.champ))} · ${t.remake}</div><div class="line2">${esc(x.queue)} · ${when} · ${t.duration(x.minutes)} · ${t.remakeNote}</div></div></div>`;
    const board = x.players.slice().sort((a, b) => a.team - b.team || b.impact - a.impact).map((p) => `<tr class="t${p.team} ${p.me ? 'me' : ''}"><td><img src="${img.champ(p.champ)}" alt=""> ${esc(cname(p.champ))}</td><td class="muted">${esc((p.name || '').split('#')[0])}</td><td>${p.k}/${p.d}/${p.a}</td><td>${p.cs}</td><td>${num(p.dmg)}</td><td><div class="bar"><i style="width:${p.impact}%"></i></div></td><td><b>${p.impact}</b> <span class="muted">#${p.place}</span></td></tr>`).join('');
    return `<details class="game ${x.win ? 'win' : ''}" ${x === latest ? 'open' : ''}>
      <summary>
        <img class="c" src="${img.champ(x.champ)}" alt="">
        <div><div class="line1">${esc(cname(x.champ))} · ${x.win ? t.win : t.loss}</div><div class="line2">${esc(x.queue)} · ${when} · ${t.duration(x.minutes)}${x.pos ? ` · ${t.roles[x.pos]}` : ''}${x.opponent ? ` · ${esc(t.vsOpp(cname(x.opponent.champ)))}` : ''}</div>${x.coach.headline ? `<div class="line3">${esc(x.coach.headline)}</div>` : ''}</div>
        ${S.lite ? '' : `<div class="g-items" aria-hidden="true">${x.items.filter(Boolean).map((id) => `<img loading="lazy" src="${img.item(id)}" alt="">`).join('')}</div>`}<div class="kda">${x.k}/${x.d}/${x.a}<small>${m.kda} KDA · ${m.csm} CS/min</small></div>
        <div class="impact-wrap">${ring(x.impact)}<small>${t.place(x.place)}</small></div>
      </summary>
      <div class="game-body">
        ${story(x)}
        ${compare(x)}
        <div class="row" style="margin-bottom:12px">${x.items.map((id) => itemEl(id)).join('')}</div>
        <div class="sub-title" style="margin-top:16px">${t.scoreboard}</div>
        <table class="board"><tbody>${board}</tbody></table>
      </div>
    </details>`;
  };
  const byDay = () => {
    const days = [];
    for (const x of g.games) {
      const key = new Date(x.created).toDateString();
      if (days.at(-1)?.key !== key) days.push({ key, games: [] });
      days.at(-1).games.push(x);
    }
    return days.map((d) => {
      const played = d.games.filter((x) => !x.remake), won = played.filter((x) => x.win).length;
      const name = new Date(d.games[0].created).toLocaleDateString(S.lang === 'ro' ? 'ro-RO' : 'en-US', { weekday: 'long', day: 'numeric', month: 'long' });
      return `<section class="day"><h3 class="day-h">${esc(name)} ${played.length ? `<small>${t.dayRecord(won, played.length - won)}</small>` : ''}</h3>${d.games.map(gameCard).join('')}</section>`;
    }).join('');
  };
  body.innerHTML = `${head}
    <div class="kpis">
      ${kpi(s.games, t.gamesPlayed)}${kpi(`${s.winRate}%`, t.winRate, s.winRate >= 52 ? 'good' : s.winRate < 48 ? 'bad' : '')}${kpi(s.impact, t.avgImpact)}${kpi(s.kda, 'KDA')}
      ${kpi(s.csm, t.csPerMin)}${kpi(s.visionPm, t.visionPm)}${kpi(`${s.kp}%`, t.kpShort)}${kpi(s.mvp, t.mvps)}
    </div>
    <div class="games-layout">
      <div>${S.lite ? g.games.map(gameCard).join('') : byDay()}</div>
      <div class="col">
        <section class="panel"><h3 class="panel-title">${t.impactTrend}</h3><div class="trend">${s.trend.map((x) => `<i class="${x.win ? 'w' : ''}" style="height:${Math.max(6, x.impact)}%" title="${esc(cname(x.champ))}: ${x.impact}"></i>`).join('')}</div></section>
        <section class="panel"><h3 class="panel-title">${t.patterns} <small>${t.patternsSub}</small></h3>${s.patterns.length ? `<ul class="patterns">${s.patterns.map((p) => `<li>${p.champ ? `<img src="${img.champ(p.champ)}" alt="">` : ''}<div><b>${esc(p.title)}</b><span>${esc(p.text)}</span></div></li>`).join('')}</ul>` : `<p class="note" style="margin:0">${t.noPatterns}</p>`}</section>
        <section class="panel"><h3 class="panel-title">${t.yourChamps}</h3><div class="mu-list">${s.champs.map((c) => `<button class="mu" data-champ="${c.champ}"><img src="${img.champ(c.champ)}" alt=""><span class="nm">${esc(cname(c.champ))}<small>${c.games} · ${c.kda} KDA · ${t.impact} ${c.impact}</small></span><span class="v ${c.winRate >= 52 ? 'good' : c.winRate < 48 ? 'bad' : ''}">${c.winRate}%</span></button>`).join('')}</div></section>
      </div>
    </div>`;
  $('#syncBtn')?.addEventListener('click', () => renderGames(true));
  // a moment points at its kills and deaths: the others step back on the map and the line
  $$('#gamesBody .story').forEach((el) => {
    const buttons = [...el.querySelectorAll('button.moment')];
    const show = (b) => {
      const on = new Set(b ? b.dataset.ev.split(',') : []);
      el.classList.toggle('pick', !!b);
      el.querySelectorAll('.ev').forEach((m) => m.classList.toggle('on', on.has(m.dataset.t)));
    };
    const pinned = () => buttons.find((b) => b.getAttribute('aria-pressed') === 'true');
    buttons.forEach((b) => {
      b.addEventListener('click', () => {
        const on = b.getAttribute('aria-pressed') !== 'true';
        buttons.forEach((o) => o.setAttribute('aria-pressed', String(on && o === b)));
        show(pinned());
      });
      b.addEventListener('mouseenter', () => show(b));
      b.addEventListener('mouseleave', () => show(pinned()));
    });
  });
  keepH('games', body);
  $$('#gamesBody [data-champ]').forEach((el) => el.addEventListener('click', () => { S.me = el.dataset.champ; S.role = ''; save(); renderDraft('me'); loadBuild(); showView('build'); window.scrollTo({ top: 0, behavior: 'smooth' }); }));
}

// ---------------------------------------------------------------- League client import
// A second look at the same champion select: everyone seen before is still there.
const sameGame = (had, next) => { const a = Object.values(had), b = Object.values(next); return a.length > 0 && a.every((c) => b.includes(c)); };
// Puts champions back on the lanes you gave them by hand; whoever the client had there takes the free one.
function keepLanes(next, lanes) {
  for (const [c, r] of Object.entries(lanes)) {
    const now = ROLE_KEYS.find((k) => next[k] === c);
    if (!now || now === r) continue;
    const other = next[r];
    next[r] = c;
    if (other) next[now] = other; else delete next[now];
  }
}
async function importFromClient() {
  if (!S.data) return;
  const btn = $('#lcuBtn');
  btn.disabled = true;
  btn.classList.add('busy');
  try {
    const r = await api(`/api/champselect?tiers=${tiersKey()}`);
    if (!r.inChampSelect) return toast(T().lcu?.[r.code] || r.message);
    if (r.me?.champion) { if (r.me.champion !== S.me) S.role = ''; S.me = r.me.champion; }
    if (r.me?.role) S.role = r.me.role;
    const mates = Object.fromEntries(r.allies.filter((a) => a.champion && a.role).map((a) => [a.role, a.champion]));
    // two familiar teammates are enough: the others may be a guess you added, or a pick that changed
    const known = Object.values(S.allies).filter((c) => Object.values(mates).includes(c)).length;
    if (known < Math.min(2, Object.keys(S.allies).length)) S.allyLanes = {};
    keepLanes(mates, S.allyLanes);
    S.allies = mates;
    if (r.enemies.length) {
      // The server already solved the enemy lanes as a team (play rates of this patch + client hints).
      const free = [...ROLE_KEYS];
      const next = {};
      for (const e of r.enemies.filter((e) => e.role && free.includes(e.role))) { next[e.role] = e.champion; free.splice(free.indexOf(e.role), 1); }
      for (const e of r.enemies.filter((e) => !Object.values(next).includes(e.champion))) {
        if (!free.length) break;
        next[free.shift()] = e.champion;
      }
      // the same game imported again (more picks, or a second look): lanes you set by hand stay
      if (!sameGame(S.enemies, next)) {
        S.lanes = {};
        if (Object.keys(S.enemies).length) S.style = null; // a new game: start from the main build again
      }
      keepLanes(next, S.lanes);
      const team = (e) => Object.values(e).sort().join();
      if (team(next) !== team(S.enemies)) S.kayn = ''; // a new game: nobody has transformed yet
      S.enemies = next;
    }
    // the cards land with their art: decode the loading-screen images first (capped, so a slow CDN never stalls the import)
    const arts = S.lite ? [] : [S.me && img.loading(S.me, S.skins[S.me] || 0), ...Object.values(S.enemies).map((c) => img.loading(c))].filter(Boolean);
    await Promise.race([Promise.all(arts.map((src) => { const im = new Image(); im.src = src; return im.decode().catch(() => {}); })), new Promise((ok) => setTimeout(ok, 1200))]);
    save(); renderDraft(r.enemies.length ? 'all' : 'me'); loadBuild();
    const est = r.enemies.some((e) => e.roleSource === 'estimated');
    toast(T().imported(r.me?.champion ? cname(r.me.champion) : '', Object.keys(S.allies).length, r.enemies.length) + (est ? ` · ${T().lanesEstimated}` : ''));
  } catch (e) {
    toast(e.message);
  } finally {
    btn.disabled = false;
    btn.classList.remove('busy');
  }
}
// ---------------------------------------------------------------- tooltip
let tipAnchor = null;
function showTip(el, e) {
  if (!el || !el.dataset.tip) return;
  const tip = $('#tooltip');
  tipAnchor = el;
  const host = el.closest('dialog') || document.body; // a modal window covers everything outside it
  if (tip.parentElement !== host) host.append(tip);
  tip.innerHTML = el.dataset.tip;
  tip.style.display = 'block';
  if (e && e.clientX) place(e.clientX, e.clientY);
  else {
    const r = el.getBoundingClientRect();
    place(r.left + r.width / 2, r.bottom);
  }
}
function hideTip() {
  tipAnchor = null;
  $('#tooltip').style.display = 'none';
}
function moveTip(e) {
  if (!tipAnchor) return;
  if (!tipAnchor.isConnected) return hideTip();
  place(e.clientX, e.clientY);
}
function place(x, y) {
  const tip = $('#tooltip');
  const w = tip.offsetWidth;
  const h = tip.offsetHeight;
  let left = Math.min(x + 16, window.innerWidth - w - 10);
  let top = y + 18;
  if (top + h > window.innerHeight - 10) top = y - h - 12;
  tip.style.left = Math.max(10, left) + 'px';
  tip.style.top = Math.max(10, top) + 'px';
}

init();
