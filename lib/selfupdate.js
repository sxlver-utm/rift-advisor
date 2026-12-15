// Self-update from GitHub Releases (only for shared copies: config.json must contain "updateRepo": "owner/repo").
// Crash-safe: download is verified (size + SHA-256 when GitHub provides it), the package is unpacked and validated
// BEFORE the running app is stopped, the current version is backed up, the new version must answer a health
// check, and anything that fails rolls back to the previous version automatically.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { ROOT, DATA_DIR } from './paths.js';

const run = (cmd, args) => promisify(execFile)(cmd, args, { windowsHide: true, timeout: 15000 });
const CHECK_EVERY_MS = 10 * 60 * 1000; // every opening of the app checks, at most once in 10 minutes
const UPDATE_DIR = path.join(DATA_DIR, 'update');
const RESULT_FILE = path.join(UPDATE_DIR, 'result.json');
let config = {};
let version = '0.0.0';
let cache = null;
export const updateInfo = { applying: false, error: null, lastResult: null, auto: true };

export async function initSelfUpdate() {
  // files edited with Notepad / PowerShell 5 may start with a BOM - strip it before parsing
  const readJson = async (f) => JSON.parse((await fs.readFile(path.join(ROOT, f), 'utf8')).replace(/^\uFEFF/, ''));
  try {
    config = await readJson('config.json');
  } catch {}
  try {
    version = (await readJson('package.json')).version || version;
  } catch {}
  try {
    // outcome of the previous update attempt (written by apply.ps1)
    updateInfo.lastResult = JSON.parse((await fs.readFile(RESULT_FILE, 'utf8')).replace(/^\uFEFF/, ''));
  } catch {}
  updateInfo.auto = config.autoUpdate !== false;
  return { version, repo: config.updateRepo || null };
}
export const appVersion = () => version;

const parse = (v) => String(v || '').replace(/^v/, '').split('.').map((n) => parseInt(n, 10) || 0);
export const isNewer = (a, b) => {
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
const validRepo = (r) => typeof r === 'string' && /^[\w.-]+\/[\w.-]+$/.test(r);

export async function checkUpdate({ force = false } = {}) {
  const repo = config.updateRepo;
  if (!validRepo(repo)) return { enabled: false, version };
  if (!force && cache && Date.now() - cache.at < CHECK_EVERY_MS) return { ...cache.data, lastResult: updateInfo.lastResult };
  try {
    const res = await fetch(`https://api.github.com/repos/${repo}/releases/latest`, {
      headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'RiftAdvisor-updater' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);
    const rel = await res.json();
    const asset = (rel.assets || []).find((a) => /\.zip$/i.test(a.name));
    const latest = String(rel.tag_name || '').replace(/^v/, '');
    // don't keep offering a version that already failed to install on this PC
    const failedBefore = updateInfo.lastResult && !updateInfo.lastResult.ok && updateInfo.lastResult.version === latest;
    const data = { enabled: true, auto: updateInfo.auto, version, latest, available: !!asset && isNewer(latest, version) && !failedBefore, failedBefore, notes: String(rel.body || '').slice(0, 2000), published: rel.published_at, size: asset?.size || 0 };
    cache = { at: Date.now(), data, asset };
    return { ...data, lastResult: updateInfo.lastResult };
  } catch (e) {
    return { enabled: true, version, available: false, error: String(e.message || e), lastResult: updateInfo.lastResult };
  }
}

const utf16 = (s) => Buffer.from('\uFEFF' + s, 'utf16le');
const xmlEsc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// Runs a PowerShell script through Windows Task Scheduler, completely outside this server process.
// (A child of Node dies when the server is stopped, and a detached PowerShell does not start at all.)
// The launcher files are UTF-16: wscript reads anything else as ANSI and cannot find C:\Users\Ștefan.
// The task comes from XML because a plain "schtasks /Create" task never starts on a laptop on battery.
export async function launchHidden(ps1, taskName) {
  const dir = path.dirname(ps1);
  // wscript is a GUI program, so PowerShell starts hidden without a console window flashing
  const vbs = path.join(dir, 'apply.vbs');
  const psCmd = `powershell -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${ps1}"`;
  await fs.writeFile(vbs, utf16(`CreateObject("WScript.Shell").Run "${psCmd.replace(/"/g, '""')}", 0, False\r\n`));
  const xml = path.join(dir, 'task.xml');
  await fs.writeFile(xml, utf16(`<?xml version="1.0" encoding="UTF-16"?>
<Task version="1.2" xmlns="http://schemas.microsoft.com/windows/2004/02/mit/task">
  <Triggers />
  <Principals><Principal id="Author"><LogonType>InteractiveToken</LogonType><RunLevel>LeastPrivilege</RunLevel></Principal></Principals>
  <Settings>
    <DisallowStartIfOnBatteries>false</DisallowStartIfOnBatteries>
    <StopIfGoingOnBatteries>false</StopIfGoingOnBatteries>
    <AllowStartOnDemand>true</AllowStartOnDemand>
  </Settings>
  <Actions Context="Author"><Exec><Command>wscript.exe</Command><Arguments>//B //Nologo "${xmlEsc(vbs)}"</Arguments></Exec></Actions>
</Task>`));
  await run('schtasks', ['/Create', '/TN', taskName, '/XML', xml, '/F']);
  await run('schtasks', ['/Run', '/TN', taskName]);
}

export async function applyUpdate({ port }) {
  if (updateInfo.applying) return { started: false, reason: 'already updating' };
  const info = await checkUpdate({ force: true });
  const asset = cache?.asset;
  if (!info.available || !asset?.browser_download_url) return { started: false, reason: 'no update' };
  const url = new URL(asset.browser_download_url);
  if (url.protocol !== 'https:' || url.hostname !== 'github.com') throw new Error('Unexpected download location');
  updateInfo.applying = true;
  updateInfo.error = null;
  try {
    await fs.rm(UPDATE_DIR, { recursive: true, force: true });
    await fs.mkdir(UPDATE_DIR, { recursive: true });
    const res = await fetch(url, { headers: { 'User-Agent': 'RiftAdvisor-updater' }, signal: AbortSignal.timeout(180000) });
    if (!res.ok) throw new Error(`Download failed (HTTP ${res.status})`);
    const buf = Buffer.from(await res.arrayBuffer());
    // integrity: exact size, zip signature and SHA-256 digest (GitHub publishes it for release assets)
    if (asset.size && buf.length !== asset.size) throw new Error('Download incomplete');
    if (buf.length > 50 * 1024 * 1024 || buf[0] !== 0x50 || buf[1] !== 0x4b) throw new Error('The downloaded file is not a valid package');
    const sha = crypto.createHash('sha256').update(buf).digest('hex');
    if (asset.digest && asset.digest.startsWith('sha256:') && asset.digest.slice(7) !== sha) throw new Error('Checksum mismatch - download corrupted');
    const zip = path.join(UPDATE_DIR, 'package.zip');
    await fs.writeFile(zip, buf);

    const ps1 = path.join(UPDATE_DIR, 'apply.ps1');
    await fs.copyFile(path.join(ROOT, 'scripts', 'apply-update.ps1'), ps1);
    // BOM: Windows PowerShell 5 otherwise reads the file as ANSI and breaks paths with letters like ș or ț
    await fs.writeFile(path.join(UPDATE_DIR, 'params.json'), '\uFEFF' + JSON.stringify({ root: ROOT, zip, newVersion: info.latest, oldVersion: version, serverPid: process.pid, port }));
    await launchHidden(ps1, 'RiftAdvisorUpdate');
    return { started: true, version: info.latest };
  } catch (e) {
    updateInfo.applying = false;
    updateInfo.error = String(e.message || e);
    throw e;
  }
}
