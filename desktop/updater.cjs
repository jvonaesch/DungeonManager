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

async function fetchOk(url, accept) {
  const response = await net.fetch(url, { headers: { Accept: accept, 'User-Agent': 'DungeonManager-updater' } });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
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
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, path.basename(asset.name));
  const response = await fetchOk(asset.url, 'application/octet-stream');
  const hash = crypto.createHash('sha256');
  let received = 0;
  const body = Readable.fromWeb(response.body);
  body.on('data', (chunk) => {
    hash.update(chunk);
    received += chunk.length;
    if (!win.isDestroyed()) win.setProgressBar(Math.min(received / asset.size, 1));
  });
  try {
    await pipeline(body, fs.createWriteStream(file));
  } finally {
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
      ? spawnSync('ditto', ['-x', '-k', file, out])
      : spawnSync('tar', ['-xzf', file, '-C', out]);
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

  try {
    const { dir, file } = await download(win, asset);
    const unpackedDir = process.platform === 'win32' ? null : unpack(dir, file);
    pending = core.installCommand({
      platform: process.platform,
      kind: install.kind,
      dir: install.dir,
      file,
      unpackedDir,
      programFiles: process.env.ProgramFiles,
    });
  } catch (error) {
    // The user asked for this one, so say what went wrong (the start check itself stays silent).
    await dialog.showMessageBox(win, {
      type: 'warning',
      title: 'Update failed',
      message: 'The update could not be downloaded.',
      detail: `${error.message}\n\nDungeon Manager keeps running as before; it tries again on the next start.`,
    });
    return;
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
  if (ready.response === 0) {
    await flushPage(win);
    app.quit();
  }
}

/** Starts the waiting installer once the app really quits (all windows closed). */
function runPendingOnQuit() {
  app.on('will-quit', () => {
    if (!pending) return;
    const { command, args } = pending;
    pending = null;
    spawn(command, args, { detached: true, stdio: 'ignore', windowsHide: false }).unref();
  });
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
  setTimeout(async () => {
    try {
      const update = await findUpdate(publicKey);
      if (!update || readState().skipped === update.manifest.version) return;
      const win = getWindow();
      if (!win || win.isDestroyed()) return;
      const install = core.installKind({
        platform: process.platform,
        execPath: process.execPath,
        exists: fs.existsSync,
      });
      await offer(win, update, install);
    } catch (error) {
      console.warn('Update check failed:', error);
    }
  }, START_DELAY_MS);
}

module.exports = { flushPage, setUpUpdater };
