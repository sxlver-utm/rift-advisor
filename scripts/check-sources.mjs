// Health check for every upstream data source: reachability, latency and expected format.
// Run it when something looks off after a patch:  node scripts/check-sources.mjs
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function probe(name, url, check, init = {}) {
  const t0 = Date.now();
  try {
    const r = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers || {}) }, signal: AbortSignal.timeout(30000) });
    const text = await r.text();
    const ms = Date.now() - t0;
    if (!r.ok) return console.log(`✗ ${name.padEnd(28)} HTTP ${r.status} (${ms} ms)`);
    let data = text;
    try {
      data = JSON.parse(text);
    } catch {}
    const note = check(data);
    console.log(`${note === true || typeof note === 'string' ? '✓' : '✗'} ${name.padEnd(28)} ${String(ms).padStart(5)} ms  ${(text.length / 1024).toFixed(0).padStart(6)} KB  ${typeof note === 'string' ? note : note ? '' : 'unexpected format'}`);
    return data;
  } catch (e) {
    console.log(`✗ ${name.padEnd(28)} ${e.message}`);
  }
}

const versions = await probe('Data Dragon versions', 'https://ddragon.leagueoflegends.com/api/versions.json', (d) => Array.isArray(d) && `latest ${d[0]}`);
const v = versions?.[0] || '16.23.1';
await probe('Data Dragon champions', `https://ddragon.leagueoflegends.com/cdn/${v}/data/en_US/champion.json`, (d) => d?.data && `${Object.keys(d.data).length} champions`);
await probe('Data Dragon items', `https://ddragon.leagueoflegends.com/cdn/${v}/data/en_US/item.json`, (d) => d?.data && `${Object.keys(d.data).length} items`);
const uv = await probe('U.GG patch list', 'https://static.bigbrain.gg/assets/lol/riot_patch_update/prod/ugg/ugg-api-versions.json', (d) => d && typeof d === 'object' && `latest ${Object.keys(d).filter((k) => /^\d+_\d+$/.test(k)).sort((a, b) => { const [a1, a2] = a.split('_').map(Number); const [b1, b2] = b.split('_').map(Number); return b1 - a1 || b2 - a2; })[0]}`);
const up = uv ? Object.keys(uv).filter((k) => /^\d+_\d+$/.test(k)).sort((a, b) => { const [a1, a2] = a.split('_').map(Number); const [b1, b2] = b.split('_').map(Number); return b1 - a1 || b2 - a2; })[0] : '16_23';
const U = 'https://stats2.u.gg/lol/1.5';
await probe('U.GG overview (Ahri)', `${U}/overview/${up}/ranked_solo_5x5/103/1.5.0.json`, (d) => Array.isArray(d?.['12']?.['8']?.['5']?.[0]) && d['12']['8']['5'][0].length >= 9);
await probe('U.GG builds (Ahri)', `${U}/builds/${up}/ranked_solo_5x5/103/1.5.0.json`, (d) => Array.isArray(d?.['12']?.['8']?.['5']) && d['12']['8']['5'].length >= 6);
await probe('U.GG matchups (Ahri)', `${U}/matchups/${up}/ranked_solo_5x5/103/1.5.0.json`, (d) => Array.isArray(d?.['12']?.['8']?.['5']?.[0]));
await probe('U.GG duos (Ahri)', `${U}/champion_duos/${up}/ranked_solo_5x5/103/1.5.0.json`, (d) => Array.isArray(d?.['12']?.['8']?.['5']?.[0]));
await probe('U.GG tier list', `${U}/champion_ranking/world/${up}/ranked_solo_5x5/emerald_plus/1.5.0.json`, (d) => Array.isArray(d) && d[0]?.mid && `${d[1]?.total_matches} matches`);
await probe('coachless patches', 'https://api.coachless.gg/api/ChampionWinprob/GetPatches', (d) => Array.isArray(d) && `latest ${d[d.length - 1]?.label}`);
await probe('coachless builds (Ahri)', 'https://api.coachless.gg/api/ChampionWinprob/GetRecommendedBuilds', (d) => Array.isArray(d?.builds) && `${d.builds.length} builds`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Origin: 'https://coachless.gg' },
  body: JSON.stringify({ commonFilters: { patch: { major: Number(up.split('_')[0]), patch: Number(up.split('_')[1]), patchAdditions: 0 }, championIds: [103], matchupChampionIds: null, form: null, regions: [...Array(14).keys()], leagueTiers: [5, 6, 7, 8, 9], role: 2 } }),
});
await probe('LoL Wiki champion data', 'https://wiki.leagueoflegends.com/en-us/api.php?action=query&prop=revisions&titles=Module:ChampionData/data&rvprop=content&rvslots=main&format=json&formatversion=2', (d) => (d?.query?.pages?.[0]?.revisions?.[0]?.slots?.main?.content?.length > 100000) && 'Lua module');
const [maj, min] = v.split('.').map(Number);
await probe('Riot patch notes', `https://www.leagueoflegends.com/en-us/news/game-updates/league-of-legends-patch-${maj + 10}-${min}-notes/`, (d) => typeof d === 'string' && d.includes('patch-change-block') && `patch ${maj + 10}.${min}`);
await probe('Riot ability clips', 'https://d28xe8vt774jo5.cloudfront.net/champion-abilities/0103/ability_0103_Q1.jpg', () => true);
