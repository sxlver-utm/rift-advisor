// Publishes a new version for your friends:  npm run release [-- patch|minor|major|x.y.z] [-- --notes "what changed"]
//  1. bumps the version in package.json
//  2. builds the share zip (npm run share)
//  3. commits + pushes the code and creates a GitHub Release with the zip
// Friends' apps see the new release on next start and install it; apps left open offer "Update now" within 30 minutes.
// Needs: release.json -> { "repo": "owner/name" } and the GitHub CLI logged in (gh auth login).
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT } from '../lib/paths.js';

const sh = (cmd, args, opts = {}) => execFileSync(cmd, args, { cwd: ROOT, stdio: 'inherit', ...opts });
const out = (cmd, args) => execFileSync(cmd, args, { cwd: ROOT, encoding: 'utf8' }).trim();

let release;
try {
  release = JSON.parse(await fs.readFile(path.join(ROOT, 'release.json'), 'utf8'));
} catch {
  console.error('Missing release.json ({ "repo": "owner/name" }).');
  process.exit(1);
}
const args = process.argv.slice(2);
const notesIdx = args.indexOf('--notes');
const notes = notesIdx >= 0 ? args[notesIdx + 1] : '';
const bump = args.find((a, i) => !a.startsWith('--') && i !== notesIdx + 1) || 'patch';

const pkgFile = path.join(ROOT, 'package.json');
const pkg = JSON.parse(await fs.readFile(pkgFile, 'utf8'));
const [ma, mi, pa] = pkg.version.split('.').map(Number);
const next = /^\d+\.\d+\.\d+$/.test(bump) ? bump : bump === 'major' ? `${ma + 1}.0.0` : bump === 'minor' ? `${ma}.${mi + 1}.0` : `${ma}.${mi}.${pa + 1}`;

// refuse to release when tests fail
console.log('Running tests…');
try {
  sh('node', ['scripts/test.mjs']);
} catch {
  console.error('\nTests failed - nothing was released.');
  process.exit(1);
}

pkg.version = next;
await fs.writeFile(pkgFile, JSON.stringify(pkg, null, 2) + '\n');
console.log(`\nVersion ${next}`);
sh('node', ['scripts/share.mjs']);
const zip = path.join(ROOT, 'dist', `RiftAdvisor-${next}.zip`);

// code -> GitHub (data/, dist/ and personal files are ignored by .gitignore)
sh('git', ['add', '-A']);
try {
  const trailer = process.env.COMMIT_TRAILER ? `

${process.env.COMMIT_TRAILER}` : '';
  sh('git', ['commit', '-m', `Release v${next}${notes ? `: ${notes}` : ''}${trailer}`]);
} catch {}
sh('git', ['push', 'origin', 'HEAD']);

sh('gh', ['release', 'create', `v${next}`, zip, '--repo', release.repo, '--title', `Rift Advisor ${next}`, '--notes', `${notes || `Rift Advisor ${next}`}\n\n**Install:** download **RiftAdvisor-${next}.zip** below (not "Source code"), unzip it and double-click **INSTALEAZA.bat**.`]);
const url = out('gh', ['release', 'view', `v${next}`, '--repo', release.repo, '--json', 'url', '-q', '.url']);
console.log(`\n  Released v${next}: ${url}`);
console.log(`  Download link for new friends: https://github.com/${release.repo}/releases/latest\n`);
