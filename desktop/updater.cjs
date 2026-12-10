// Desktop auto-updater: on start, looks for a newer signed release on GitHub and offers to install it.
// See docs/setup/Auto Updates.md#Desktop
const path = require('node:path');
const fs = require('node:fs');
const crypto = require('node:crypto');
const { spawn, spawnSync } = require('node:child_process');
const { Readable } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { app, dialog, net, shell } = require('electron');
const core = require('./updateCore.cjs');

const REPO = 'jvonaesch/DungeonManager';
const RELEASES_API = `https://api.github.com/repos/${REPO}/releases?per_page=20`;
const RELEASES_PAGE = `https://github.com/${REPO}/releases`;
const PUBLIC_KEY_FILE = path.join(__dirname, 'update-public-key.pem');
/** Wait a little after start, so the check never slows down opening the app. */
const START_DELAY_MS = 8000;

/** Updater diary in the user profile (%APPDATA%\\dungeon-manager\\updater.log), for tracing failed updates. */
function log(message) {
  try {
    const file = path.join(app.getPath('userData'), 'updater.log');
    if (fs.existsSync(file) && fs.statSync(file).size > 256 * 1024) fs.renameSync(file, `${file}.old`);
    fs.appendFileSync(file, `${new Date().toISOString()} ${message}\n`);
  } catch {
    // Logging must never break the update.
  }
}

const stateFile = () => path.join(app.getPath('userData'), 'update-state.json');
const readState = () => {
  try {
    return JSON.parse(fs.readFileSync(stateFile(), 'utf8'));
  } catch {
    return {};
  }
};
const writeState = (state) => fs.writeFileSync(stateFile(), JSON.stringify(state, null, 2));

/** The install command waiting for the app to quit (set after a download). */
let pending = null;

/** A request with a time limit (`signal` overrides it, for the download's own stall watch). */
async function fetchOk(url, accept, signal = AbortSignal.timeout(core.LIMITS.requestMs)) {
  let response;
  try {
    response = await net.fetch(url, { headers: { Accept: accept, 'User-Agent': 'DungeonManager-updater' }, signal });
  } catch (error) {
    if (signal.aborted) throw new Error(`GitHub did not answer in time (${new URL(url).host})`, { cause: error });
    throw error;
  }
  if (!response.ok) throw new Error(`GitHub answered HTTP ${response.status} (${new URL(url).host})`);
  return response;
}

/** The newest signed release newer than this version, or null. Throws on network or signature problems. */
async function findUpdate(publicKey) {
  const releases = await (await fetchOk(RELEASES_API, 'application/vnd.github+json')).json();
  const release = core.newestManifestRelease(releases);
  if (!release || core.compareVersions(release.tag, app.getVersion()) <= 0) return null;
  const [text, signature] = await Promise.all([
    fetchOk(release.manifestUrl, 'application/octet-stream').then((r) => r.text()),
    fetchOk(release.signatureUrl, 'application/octet-stream').then((r) => r.text()),
  ]);
  if (!core.verifyManifest(text, signature, publicKey)) throw new Error(`Bad signature on ${release.tag}`);
  const manifest = core.parseManifest(text);
  if (core.compareVersions(manifest.version, app.getVersion()) <= 0) return null;
  const asset = core.pickAsset(manifest, process.platform, process.arch);
  return asset ? { manifest, asset, notesUrl: manifest.notesUrl ?? release.notesUrl } : null;
}

/** Downloads the package to the temp folder, showing progress on the taskbar icon, and checks its SHA-256. */
async function download(win, asset) {
  const dir = path.join(app.getPath('temp'), 'dungeon-manager-update');
  // Start fresh, but keep the logs of earlier attempts (as *.old.log) for tracing a failed update.
  fs.mkdirSync(dir, { recursive: true });
  for (const name of fs.readdirSync(dir)) {
    const entry = path.join(dir, name);
    if (/(?<!\.old)\.log$/.test(name)) fs.renameSync(entry, entry.replace(/\.log$/, '.old.log'));
    else if (!name.endsWith('.log')) fs.rmSync(entry, { recursive: true, force: true });
  }
  const file = path.join(dir, path.basename(asset.name));
  // Two limits: no data for LIMITS.stallMs, or the whole download longer than LIMITS.downloadMs.
  const controller = new AbortController();
  let reason = null;
  const abort = (why) => {
    reason = why;
    controller.abort();
  };
  let stall;
  const watch = () => {
    clearTimeout(stall);
    stall = setTimeout(() => abort(`no data for ${core.LIMITS.stallMs / 1000} seconds`), core.LIMITS.stallMs);
  };
  const overall = setTimeout(
    () => abort(`it took longer than ${core.LIMITS.downloadMs / 60000} minutes`),
    core.LIMITS.downloadMs,
  );
  const hash = crypto.createHash('sha256');
  let received = 0;
  try {
    watch();
    const response = await fetchOk(asset.url, 'application/octet-stream', controller.signal);
    const body = Readable.fromWeb(response.body);
    body.on('data', (chunk) => {
      watch();
      hash.update(chunk);
      received += chunk.length;
      if (!win.isDestroyed()) win.setProgressBar(Math.min(received / asset.size, 1));
    });
    await pipeline(body, fs.createWriteStream(file), { signal: controller.signal });
  } catch (error) {
    throw reason ? new Error(`The download stopped: ${reason}.`, { cause: error }) : error;
  } finally {
    clearTimeout(stall);
    clearTimeout(overall);
    if (!win.isDestroyed()) win.setProgressBar(-1);
  }
  if (received !== asset.size || hash.digest('hex') !== asset.sha256)
    throw new Error('The download does not match the signed manifest');
  return { dir, file };
}

/**
 * Saves every open file with unsaved changes through the page (registerPwa.ts sets window.__dungeonManagerFlush in
 * the desktop app). Gives up after a few seconds, so a stuck save never blocks quitting.
 */
async function flushPage(win) {
  if (!win || win.isDestroyed()) return;
  const flush = win.webContents.executeJavaScript('window.__dungeonManagerFlush?.()', true).catch(() => undefined);
  await Promise.race([flush, new Promise((resolve) => setTimeout(resolve, 5000))]);
}

/** Linux and macOS: unpack the archive and return the folder that holds install.sh. */
function unpack(dir, file) {
  const out = path.join(dir, 'unpacked');
  fs.mkdirSync(out);
  const result =
    process.platform === 'darwin'
      ? spawnSync('ditto', ['-x', '-k', file, out], { timeout: 120_000 })
      : spawnSync('tar', ['-xzf', file, '-C', out], { timeout: 120_000 });
  if (result.status !== 0) throw new Error('Could not unpack the update');
  const folder = fs.readdirSync(out).find((name) => fs.existsSync(path.join(out, name, 'install.sh')));
  if (!folder) throw new Error('The update has no install.sh');
  return path.join(out, folder);
}

/**
 * Ubuntu 23.10+ restricts user namespaces; there Electron's chrome-sandbox must belong to root, which a quiet
 * update cannot do (it needs sudo). Those systems get the download page instead.
 */
function linuxNeedsSudo() {
  if (process.platform !== 'linux') return false;
  try {
    return fs.readFileSync('/proc/sys/kernel/apparmor_restrict_unprivileged_userns', 'utf8').trim() === '1';
  } catch {
    return false;
  }
}

async function offer(win, update, install) {
  const { manifest, asset, notesUrl } = update;
  const automatic = install.kind !== 'portable' && !linuxNeedsSudo();
  const buttons = automatic
    ? ['Update now', "What's new", 'Later', 'Skip this version']
    : ['Open download page', 'Later', 'Skip this version'];
  const { response } = await dialog.showMessageBox(win, {
    type: 'info',
    title: 'Update available',
    message: `Dungeon Manager ${manifest.version} is available.`,
    detail: automatic
      ? `You have ${app.getVersion()}. The update downloads now (${Math.round(asset.size / 1e6)} MB); Dungeon Manager then restarts to install it.`
      : `You have ${app.getVersion()}. ${
          install.kind === 'portable'
            ? 'This copy runs from an unpacked folder, so download the new version and replace the folder.'
            : 'Installing needs sudo on this system: download the new version and run its install.sh.'
        }`,
    buttons,
    defaultId: 0,
    cancelId: automatic ? 2 : 1,
    noLink: true,
  });
  const choice = buttons[response];
  if (choice === 'Skip this version') writeState({ ...readState(), skipped: manifest.version });
  if (choice === "What's new") void shell.openExternal(notesUrl);
  if (choice === 'Open download page') void shell.openExternal(notesUrl ?? RELEASES_PAGE);
  if (choice !== 'Update now') return;

  for (;;) {
    try {
      pending = prepareInstall(await download(win, asset), install);
      break;
    } catch (error) {
      log(`Download failed: ${error.message}`);
      // The user asked for this one, so say what went wrong (the start check itself stays silent).
      if (!(await showFailure(win, 'The update could not be downloaded.', error.message, notesUrl))) return;
    }
  }
  if (!pending) return;
  const ready = await dialog.showMessageBox(win, {
    type: 'info',
    title: 'Update ready',
    message: `Dungeon Manager ${manifest.version} is ready to install.`,
    detail: 'Dungeon Manager saves open files, closes, installs the update and starts again.',
    buttons: ['Restart now', 'When I quit'],
    defaultId: 0,
    cancelId: 1,
    noLink: true,
  });
  if (ready.response !== 0) {
    log('Update waits for the app to quit');
    return;
  }
  await flushPage(win);
  // Start the helper while the app still runs, so a failure can be shown; only then quit.
  const helper = pending;
  pending = null;
  try {
    await startHelper(helper);
  } catch (error) {
    pending = helper; // try again when the app quits
    await showFailure(win, 'The installer could not be started.', error.message, notesUrl);
    return;
  }
  log('Quitting for the update');
  app.quit();
}

/**
 * Error dialog with Retry, the release page (to install by hand) and Close. Resolves true for Retry.
 */
async function showFailure(win, message, detail, notesUrl) {
  if (!win || win.isDestroyed()) return false;
  const { response } = await dialog.showMessageBox(win, {
    type: 'warning',
    title: 'Update failed',
    message,
    detail: `${detail}\n\nDungeon Manager keeps working as before. You can retry, or download the new version from the release page and install it by hand.`,
    buttons: ['Retry', 'Open release page', 'Close'],
    defaultId: 0,
    cancelId: 2,
    noLink: true,
  });
  if (response === 1) void shell.openExternal(notesUrl ?? RELEASES_PAGE);
  return response === 0;
}

/**
 * After the download: the installer command, wrapped in a helper script next to the download. The script waits
 * for the app to exit, runs the installer with a time limit, and starts the old app with --update-failed=<reason>
 * if it fails or hangs (updateCore.installScript).
 */
function prepareInstall({ dir, file }, install) {
  const unpackedDir = process.platform === 'win32' ? null : unpack(dir, file);
  const inner = core.installCommand({
    platform: process.platform,
    kind: install.kind,
    dir: install.dir,
    file,
    unpackedDir,
    programFiles: process.env.ProgramFiles,
  });
  if (!inner) return null;
  const scriptFile = path.join(dir, process.platform === 'win32' ? 'run-update.ps1' : 'run-update.sh');
  const script = core.installScript({
    platform: process.platform,
    inner,
    pid: process.pid,
    appExe: process.execPath,
    logFile: path.join(dir, 'update.log'),
    setupLogFile: path.join(dir, 'install.log'),
  });
  // Kept on disk to look at (and run by hand); Windows passes it inline, see scriptLauncher.
  fs.writeFileSync(scriptFile, script, { mode: 0o755 });
  log(`Update ready: ${file}; helper ${scriptFile}`);
  return { ...core.scriptLauncher(process.platform, scriptFile, script), logFile: path.join(dir, 'update.log') };
}

/** Resolves once `file` contains `text`; rejects after `ms`. */
async function waitForLogLine(file, text, ms) {
  const until = Date.now() + ms;
  while (Date.now() < until) {
    try {
      if (fs.readFileSync(file, 'utf8').includes(text)) return;
    } catch {
      // not written yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`The update helper did not report back within ${ms / 1000} seconds.`);
}

/** Runs a launcher to its end (Windows WMI launcher) and rejects unless it exits with 0. */
function runLauncher({ command, args }) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: 'ignore', windowsHide: true });
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error('Starting the update helper took too long.'));
    }, 20_000);
    child.once('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once('exit', (code) => {
      clearTimeout(timer);
      if (code === 0) resolve();
      else reject(new Error(`Windows did not start the update helper (code ${code}).`));
    });
  });
}

/** Starts a detached helper (Linux, macOS) and resolves once the system started it. */
function spawnDetached({ command, args }) {
  return new Promise((resolve, reject) => {
    let child;
    try {
      child = spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: true });
    } catch (error) {
      reject(error);
      return;
    }
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
    child.once('error', reject);
  });
}

/**
 * Starts the helper and resolves only once the helper itself wrote its first log line, so the app never quits
 * for an update that is not on its way. The helper then waits for this app to exit before it runs the installer.
 */
async function startHelper(helper) {
  try {
    if (helper.waitForExit) await runLauncher(helper);
    else await spawnDetached(helper);
    await waitForLogLine(helper.logFile, core.HELPER_STARTED, 15_000);
    log('Helper started and reported back');
  } catch (error) {
    log(`Helper did not start: ${error.message}`);
    throw error;
  }
}

/** "When I quit": starts the waiting helper as the app quits (all windows closed). */
function runPendingOnQuit() {
  app.on('will-quit', () => {
    if (!pending) return;
    const helper = pending;
    pending = null;
    log('Quitting with an update waiting');
    try {
      // Synchronous: the app is about to exit. The WMI launcher returns within a second or two.
      if (helper.waitForExit) {
        const result = spawnSync(helper.command, helper.args, { stdio: 'ignore', windowsHide: true, timeout: 20_000 });
        log(`Launcher exited with ${result.status}`);
      } else {
        spawn(helper.command, helper.args, { detached: true, stdio: 'ignore' }).unref();
      }
    } catch (error) {
      log(`Helper did not start: ${error.message}`);
    }
  });
}

/** Looks for an update and offers it. `manual`: also offered when skipped, and errors are shown. */
async function checkAndOffer(getWindow, publicKey, { manual = false } = {}) {
  try {
    const update = await findUpdate(publicKey);
    if (!update || (!manual && readState().skipped === update.manifest.version)) return;
    log(`Offering ${update.manifest.version} (running ${app.getVersion()})`);
    const win = getWindow();
    if (!win || win.isDestroyed()) return;
    const install = core.installKind({ platform: process.platform, execPath: process.execPath, exists: fs.existsSync });
    await offer(win, update, install);
  } catch (error) {
    console.warn('Update check failed:', error);
    log(`Check failed: ${error.message}`);
    if (manual && (await showFailure(getWindow(), 'Could not check for updates.', error.message)))
      await checkAndOffer(getWindow, publicKey, { manual });
  }
}

/**
 * Checks once, a few seconds after start. Silent when there is nothing to do or anything goes wrong (offline,
 * GitHub rate limit, bad signature): the app keeps working and the next start tries again.
 * Off when the app runs from the repository (`npm run desktop`), without a public key, or with
 * DUNGEON_MANAGER_NO_UPDATE=1.
 */
function setUpUpdater(getWindow) {
  runPendingOnQuit();
  if (!app.isPackaged || process.env.DUNGEON_MANAGER_NO_UPDATE === '1' || !fs.existsSync(PUBLIC_KEY_FILE)) return;
  const publicKey = fs.readFileSync(PUBLIC_KEY_FILE, 'utf8');
  // Started again by the helper script after a failed or hung install: say so, and offer to retry.
  const failure = core.updateFailure(process.argv);
  if (failure) log(`Started after a failed update: ${failure}`);
  setTimeout(
    async () => {
      if (!failure) return checkAndOffer(getWindow, publicKey);
      if (await showFailure(getWindow(), 'The update was not installed.', failure))
        await checkAndOffer(getWindow, publicKey, { manual: true });
    },
    failure ? 1500 : START_DELAY_MS,
  );
}

module.exports = { flushPage, setUpUpdater };
