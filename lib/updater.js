// Automatic updates: checks for a new patch every hour and refreshes all statistics every 6 hours.
// If the very first download fails (offline at start), it retries with backoff instead of waiting an hour.
import { updateStatic, loadStatic } from './ddragon.js';
import { refreshAll } from './meta.js';
import { isLite } from './lite.js';
import { refreshWiki, clearNotesCache, getWiki } from './extras.js';

const PATCH_CHECK_MS = 60 * 60 * 1000;
const META_REFRESH_MS = 6 * 60 * 60 * 1000;
const RETRY_STEPS_MS = [20e3, 60e3, 3 * 60e3, 10 * 60e3];

export const updateState = { running: false, lastRun: null, lastError: null, lastMetaRefresh: null, message: 'idle', patchChangedAt: null };

const log = (m) => {
  updateState.message = m;
  console.log(`${new Date().toLocaleTimeString()} ${m}`);
};

export async function runUpdate({ force = false, meta = true } = {}) {
  if (updateState.running) return false;
  updateState.running = true;
  try {
    const { version, changed } = await updateStatic({ force, log });
    log(changed ? `[ddragon] new patch installed: ${version}` : `[ddragon] patch ${version} is up to date`);
    if (changed || force) {
      updateState.patchChangedAt = changed ? new Date().toISOString() : updateState.patchChangedAt;
      refreshWiki();
      clearNotesCache();
      getWiki().catch(() => {});
    }
    // light mode: statistics load per champion when you open one
    if ((meta || changed) && (force || !isLite())) {
      await refreshAll({ log, force });
      updateState.lastMetaRefresh = new Date().toISOString();
    }
    updateState.lastError = null;
    return true;
  } catch (e) {
    updateState.lastError = String(e?.message || e);
    log(`[update] error: ${updateState.lastError}`);
    return false;
  } finally {
    updateState.running = false;
    updateState.lastRun = new Date().toISOString();
  }
}

async function firstRun(attempt = 0) {
  const ok = await runUpdate();
  if (!ok && !(await loadStatic())) {
    const wait = RETRY_STEPS_MS[Math.min(attempt, RETRY_STEPS_MS.length - 1)];
    log(`[update] no game data yet - retrying in ${Math.round(wait / 1000)}s`);
    setTimeout(() => firstRun(attempt + 1), wait).unref?.();
  }
}

export function startScheduler() {
  firstRun();
  setInterval(() => runUpdate({ meta: false }), PATCH_CHECK_MS).unref?.();
  setInterval(() => runUpdate({ meta: true }), META_REFRESH_MS).unref?.();
}
