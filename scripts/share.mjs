// Builds a clean package to give to friends:  npm run share  ->  dist/RiftAdvisor-<version>.zip
// - never includes data/ (your match history, summoner name and cache) or node-path.txt
// - coachless.gg is OFF by default in the shared copy (each friend can turn it on in Settings)
// - friends unzip it and double-click INSTALEAZA.bat: Node.js is installed automatically if missing
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../lib/paths.js';

const pkg = JSON.parse(await fs.readFile(path.join(ROOT, 'package.json'), 'utf8'));
const DIST = path.join(ROOT, 'dist');
const STAGE = path.join(DIST, 'RiftAdvisor');
const ZIP = path.join(DIST, `RiftAdvisor-${pkg.version}.zip`);

// whitelist: only what the app needs
const INCLUDE = ['server.js', 'package.json', 'start.bat', 'README.md', 'lib', 'public', 'assets', 'scripts'];
const EXCLUDE = new Set(['share.mjs', 'release.mjs']); // not useful for friends

async function copy(src, dst) {
  const st = await fs.stat(src);
  if (st.isDirectory()) {
    await fs.mkdir(dst, { recursive: true });
    for (const f of await fs.readdir(src)) if (!EXCLUDE.has(f) && !f.endsWith('.tmp')) await copy(path.join(src, f), path.join(dst, f));
  } else await fs.copyFile(src, dst);
}

await fs.rm(STAGE, { recursive: true, force: true });
await fs.mkdir(STAGE, { recursive: true });
for (const f of INCLUDE) {
  try {
    await copy(path.join(ROOT, f), path.join(STAGE, f));
  } catch (e) {
    if (e.code !== 'ENOENT') throw e;
  }
}

// shared copies update themselves from the GitHub repo in release.json (if configured)
let updateRepo = null;
try {
  updateRepo = JSON.parse(await fs.readFile(path.join(ROOT, 'release.json'), 'utf8')).repo || null;
} catch {}
await fs.writeFile(path.join(STAGE, 'config.json'), JSON.stringify({ coachlessDefault: false, updateRepo }, null, 2));

const bat = (script) => `@echo off\r\ntitle Rift Advisor\r\ncd /d "%~dp0"\r\npowershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\\${script}"\r\necho.\r\npause\r\n`;
await fs.writeFile(path.join(STAGE, 'INSTALEAZA.bat'), bat('install.ps1'));
await fs.writeFile(path.join(STAGE, 'DEZINSTALEAZA.bat'), bat('uninstall.ps1'));
await fs.writeFile(
  path.join(STAGE, 'CITESTE-MA.txt'),
  [
    'RIFT ADVISOR - build-uri League of Legends adaptate la echipa adversa',
    '',
    'INSTALARE (Windows 10/11):',
    '  1. Dezarhiveaza zip-ul (click dreapta > Extract All / Extrage tot).',
    '  2. Dublu-click pe INSTALEAZA.bat.',
    '     - Daca nu ai Node.js, se instaleaza automat (poate cere permisiune de administrator - apasa Da).',
    '     - Aplicatia se copiaza in %LOCALAPPDATA%\\RiftAdvisor si apare iconita "Rift Advisor" pe Desktop.',
    '  3. Gata! Folderul dezarhivat il poti sterge dupa instalare.',
    '',
    'Daca Windows afiseaza "Windows protected your PC": apasa "More info" > "Run anyway".',
    '',
    'ACTUALIZARE: cand primesti o versiune noua, ruleaza din nou INSTALEAZA.bat (meciurile tale salvate raman).',
    'DEZINSTALARE: dublu-click pe DEZINSTALEAZA.bat.',
    '',
    'CE FACE:',
    '  - Cel mai bun build din meta pentru orice campion, pe orice combinatie de ranguri.',
    '  - Il adapteaza la echipa adversa (anti-heal, armura, magic resist...) si iti explica de ce.',
    '  - "Import from client": citeste champion select-ul din clientul LoL (doar citire).',
    '  - "My games": analiza meciurilor tale (impact, CS, vision, sfaturi). Datele raman doar pe calculatorul tau.',
    '  - Setari (rotita): poti activa a doua sursa de statistici (coachless.gg).',
    '',
    'Proiect gratuit facut de un fan, pentru uz personal. Nu se vinde si nu se publica.',
    "Rift Advisor was created under Riot Games' \"Legal Jibber Jabber\" policy using assets owned by Riot Games.",
    'Riot Games does not endorse or sponsor this project.',
    '',
  ].join('\r\n'),
);

// safety net: nothing personal may end up in the package
const walk = async (d) => (await Promise.all((await fs.readdir(d, { withFileTypes: true })).map((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])))).flat();
const files = await walk(STAGE);
const bad = files.filter((f) => /[\\/](data|dist|node_modules|\.git)[\\/]|node-path\.txt$|_me\.json$/.test(path.relative(STAGE, f)));
if (bad.length) throw new Error('Personal files in package: ' + bad.join(', '));

await fs.rm(ZIP, { force: true });
execFileSync('powershell', ['-NoProfile', '-Command', `Compress-Archive -Path '${STAGE}' -DestinationPath '${ZIP}' -CompressionLevel Optimal`], { stdio: 'inherit' });
const size = (await fs.stat(ZIP)).size;
console.log(`\n  Package ready: ${ZIP}`);
console.log(`  ${files.length} files, ${(size / 1024).toFixed(0)} KB. Send it to your friends: they unzip it and double-click INSTALEAZA.bat.\n`);
