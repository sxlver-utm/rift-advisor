// Light mode: the smallest footprint the app can have. Chosen in Settings, stored in data/settings.json
// because the server has to know it at startup, before any window is open.
//   - nothing runs in the background: no statistics refresh, no match history sync, no pre-loading
//   - data loads when a page asks for it, and leaves memory soon after
//   - Windows gives other programs (the game) priority over this one
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import v8 from 'node:v8';
import vm from 'node:vm';
import { DATA_DIR } from './paths.js';
import { trimMemory } from './meta.js';
import { forgetDetails } from './ddragon.js';

const FILE = path.join(DATA_DIR, 'settings.json');
const QUIET_MS = 20 * 1000;

let lite = false;
try {
  lite = JSON.parse(fs.readFileSync(FILE, 'utf8')).lite === true;
} catch {}

function priority() {
  try {
    os.setPriority(lite ? os.constants.priority.PRIORITY_BELOW_NORMAL : os.constants.priority.PRIORITY_NORMAL);
  } catch {}
}
priority();

export const isLite = () => lite;
export function setLite(on) {
  lite = on;
  priority();
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify({ lite }));
}

// Once the page has been quiet for a moment, drop what it needed and hand the memory back to Windows.
let gc = null;
let timer = null;
export function quietSoon() {
  if (!lite) return;
  clearTimeout(timer);
  timer = setTimeout(() => {
    trimMemory();
    forgetDetails();
    if (!gc) {
      v8.setFlagsFromString('--expose_gc');
      gc = vm.runInNewContext('gc');
    }
    gc();
  }, QUIET_MS);
  timer.unref();
}
