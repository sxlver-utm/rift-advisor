// Read-only access to the local League Client (LCU): champion select, your profile, ranked tier and match history.
// It only reads data (GET requests); it never performs any action in the client.
import fs from 'node:fs/promises';
import path from 'node:path';
import https from 'node:https';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { loadStatic } from './ddragon.js';
import { assignLanes } from './roles.js';

const run = promisify(execFile);
const PROGRAMDATA = process.env.ProgramData || 'C:\\ProgramData';

// Where League is installed: Riot's own settings first (works for any install folder), then common defaults.
let installDirs = null;
async function findInstallDirs() {
  if (installDirs) return installDirs;
  const dirs = [];
  if (process.env.LOL_DIR) dirs.push(process.env.LOL_DIR);
  try {
    const yaml = await fs.readFile(path.join(PROGRAMDATA, 'Riot Games', 'Metadata', 'league_of_legends.live', 'league_of_legends.live.product_settings.yaml'), 'utf8');
    const m = yaml.match(/product_install_full_path:\s*"?([^"\r\n]+)"?/);
    if (m) dirs.push(m[1].trim());
  } catch {}
  try {
    const j = JSON.parse(await fs.readFile(path.join(PROGRAMDATA, 'Riot Games', 'RiotClientInstalls.json'), 'utf8'));
    for (const d of Object.keys(j.associated_client || {})) if (/league/i.test(d)) dirs.push(d);
  } catch {}
  for (const drive of ['C', 'D', 'E', 'F']) dirs.push(`${drive}:\\Riot Games\\League of Legends`);
  installDirs = [...new Set(dirs.map((d) => path.normalize(d.replace(/\//g, '\\'))))];
  return installDirs;
}

// Which Riot programs are running (tasklist is fast and needs no PowerShell).
let procSeen = { at: 0, val: null }; // tasklist takes seconds on a busy PC: one answer serves a few clicks
async function riotProcesses() {
  if (Date.now() - procSeen.at < 5000) return procSeen.val;
  const val = await listRiotProcesses();
  procSeen = { at: Date.now(), val };
  return val;
}
async function listRiotProcesses() {
  try {
    const { stdout } = await run('tasklist', ['/FO', 'CSV', '/NH'], { windowsHide: true, timeout: 4000 });
    const names = new Set(stdout.split(/\r?\n/).map((l) => l.split('","')[0].replace(/^"/, '').toLowerCase()));
    return { league: names.has('leagueclientux.exe') || names.has('leagueclient.exe'), riot: names.has('riotclientservices.exe') || names.has('riot client.exe') };
  } catch {
    return { league: false, riot: false };
  }
}

// Last resort: the port/password are also on the LeagueClientUx command line.
async function fromProcess() {
  try {
    const { stdout } = await run('powershell', ['-NoProfile', '-Command', "(Get-CimInstance Win32_Process -Filter \"Name='LeagueClientUx.exe'\").CommandLine"], { windowsHide: true, timeout: 8000 });
    const port = stdout.match(/--app-port=(\d+)/)?.[1];
    const password = stdout.match(/--remoting-auth-token=([\w-]+)/)?.[1];
    return port && password ? { port, password, protocol: 'https' } : null;
  } catch {
    return null;
  }
}

export async function readLockfile() {
  for (const dir of await findInstallDirs()) {
    try {
      const [, , port, password, protocol] = (await fs.readFile(path.join(dir, 'lockfile'), 'utf8')).trim().split(':');
      if (port && password) return { port, password, protocol };
    } catch {}
  }
  return null;
}

// Lockfile, or the running client's command line when League is installed somewhere unusual.
let procCache = { at: 0, lock: null };
export async function findClient() {
  const lock = await readLockfile();
  if (lock) return { lock };
  const procs = await riotProcesses();
  if (procs.league) {
    if (Date.now() - procCache.at > 15000) procCache = { at: Date.now(), lock: await fromProcess() };
    if (procCache.lock) return { lock: procCache.lock };
    installDirs = null; // re-read the install folders next time
  }
  return { lock: null, procs };
}

// The client uses a self-signed certificate on 127.0.0.1, so verification is disabled for this local call only.
const agent = new https.Agent({ rejectUnauthorized: false });

export function lcuGet(lock, path, timeout = 3000) {
  return new Promise((resolve, reject) => {
    const req = https.get(
      {
        host: '127.0.0.1',
        port: lock.port,
        path,
        agent,
        timeout,
        headers: { Authorization: 'Basic ' + Buffer.from(`riot:${lock.password}`).toString('base64'), Accept: 'application/json' },
      },
      (res) => {
        let body = '';
        res.on('data', (c) => (body += c));
        res.on('end', () => {
          if (res.statusCode !== 200) return reject(Object.assign(new Error(`LCU ${res.statusCode}`), { status: res.statusCode }));
          try {
            resolve(JSON.parse(body));
          } catch {
            reject(new Error('LCU returned invalid JSON'));
          }
        });
      }
    );
    req.on('timeout', () => req.destroy(new Error('timeout')));
    req.on('error', reject);
  });
}

const POS = { top: 'top', jungle: 'jungle', middle: 'mid', bottom: 'adc', utility: 'support' };

// Lanes for one side of champion select: the client's assigned position when it gives one (ranked/draft
// allies), otherwise solved for the whole team from this patch's play rates (see roles.js).
function solveTeam(cells, byKey, tagsById, shares) {
  const entries = cells.map((c) => {
    const champion = byKey.get(c.championId || c.championPickIntent) || null;
    const spells = [c.spell1Id, c.spell2Id].filter((x) => x > 0);
    return {
      champion,
      tags: tagsById.get(champion) || [],
      fixed: POS[c.assignedPosition] || null,
      smite: spells.length ? spells.includes(11) : null,
      spells,
      locked: !!c.championId,
    };
  });
  const lanes = assignLanes(entries, shares);
  return entries.map((e, i) => ({ champion: e.champion, locked: e.locked, role: lanes[i], roleSource: e.fixed ? 'client' : lanes[i] ? 'estimated' : null }));
}

export async function readChampSelect(shares = {}) {
  const { lock, procs } = await findClient();
  if (!lock) {
    if (procs?.league) return { connected: false, code: 'league-starting', message: 'League is starting - try again in a few seconds.' };
    if (procs?.riot) return { connected: false, code: 'riot-only', message: 'The Riot Client is open, but League is not. Press Play on League of Legends.' };
    return { connected: false, code: 'not-running', message: 'League of Legends is not running. Open it and go to champion select.' };
  }
  let session;
  try {
    session = await lcuGet(lock, '/lol-champ-select/v1/session');
  } catch (e) {
    if (e.status === 404) return { connected: true, inChampSelect: false, code: 'no-champselect', message: 'League is open, but you are not in champion select yet.' };
    if (e.code === 'ECONNREFUSED' || e.message === 'timeout') return { connected: false, code: 'not-running', message: 'League of Legends is not running. Open it and go to champion select.' };
    return { connected: false, code: 'error', message: `Could not read the League client (${e.message}).` };
  }
  const st = await loadStatic();
  if (!st) return { connected: true, inChampSelect: false, message: 'Game data is still downloading.' };
  return champSelectFromSession(session, st, shares);
}

// Pure part, kept separate so it can be tested without a running client.
export function champSelectFromSession(session, st, shares = {}) {
  const byKey = new Map(st.champions.map((c) => [c.key, c.id]));
  const tagsById = new Map(st.champions.map((c) => [c.id, c.tags || []]));
  const mine = session.myTeam || [];
  const allies = solveTeam(mine, byKey, tagsById, shares);
  const enemies = solveTeam(session.theirTeam || [], byKey, tagsById, shares).filter((c) => c.champion);
  const meIdx = mine.findIndex((c) => c.cellId === session.localPlayerCellId);
  return {
    connected: true,
    inChampSelect: true,
    me: meIdx >= 0 ? allies[meIdx] : null,
    allies: allies.filter((_, i) => i !== meIdx),
    enemies,
  };
}

const TIER_NAMES = { IRON: 'iron', BRONZE: 'bronze', SILVER: 'silver', GOLD: 'gold', PLATINUM: 'platinum', EMERALD: 'emerald', DIAMOND: 'diamond', MASTER: 'master', GRANDMASTER: 'grandmaster', CHALLENGER: 'challenger' };

// Your summoner + solo/duo rank (or null when the client is not running).
export async function readMe() {
  const { lock } = await findClient();
  if (!lock) return null;
  try {
    const [me, ranked] = await Promise.all([
      lcuGet(lock, '/lol-summoner/v1/current-summoner'),
      lcuGet(lock, '/lol-ranked/v1/current-ranked-stats').catch(() => null),
    ]);
    const solo = ranked?.queueMap?.RANKED_SOLO_5x5 || ranked?.queues?.find?.((q) => q.queueType === 'RANKED_SOLO_5x5');
    const flex = ranked?.queueMap?.RANKED_FLEX_SR;
    const q = solo?.tier && solo.tier !== 'NONE' ? solo : flex?.tier && flex.tier !== 'NONE' ? flex : null;
    return {
      puuid: me.puuid,
      name: me.gameName ? `${me.gameName}#${me.tagLine}` : me.displayName,
      level: me.summonerLevel,
      icon: me.profileIconId,
      tier: q ? TIER_NAMES[q.tier] || null : null,
      division: q?.division || null,
      lp: q?.leaguePoints ?? null,
      wins: q?.wins ?? null,
      losses: q?.losses ?? null,
    };
  } catch {
    return null;
  }
}
