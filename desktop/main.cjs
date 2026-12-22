// Electron main process of the desktop app. See docs/setup/Desktop App.md
// Serves the built web app (dist/) from the privileged app://dungeon-manager origin, so the File System
// Access API, IndexedDB and localStorage behave like in Chrome, with a fixed origin across updates.
const path = require('node:path');
const fs = require('node:fs');
const { pathToFileURL } = require('node:url');
const { app, BrowserWindow, Menu, dialog, ipcMain, nativeTheme, net, protocol, session, shell } = require('electron');
const { libraryCandidates, pickLibraryDir, readLibrary, writeLibrary } = require('./libraryFiles.cjs');
const { resolveAsset } = require('./assetPath.cjs');
const { startLoopback } = require('./oauthLoopback.cjs');
const { flushPage, setUpUpdater } = require('./updater.cjs');

const SCHEME = 'app';
const HOST = 'dungeon-manager';
const ORIGIN = `${SCHEME}://${HOST}`;
const DIST = path.join(__dirname, '..', 'dist');

// Permissions the app needs: campaign folders (File System Access API), copy/paste, fullscreen.
const ALLOWED_PERMISSIONS = new Set(['fileSystem', 'clipboard-read', 'clipboard-sanitized-write', 'fullscreen']);

protocol.registerSchemesAsPrivileged([
  // secure: a secure context, which the File System Access API requires. No service worker: the app
  // files ship with the package, and updates come as a new download.
  { scheme: SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true } },
]);

/** Set once the app is quitting (not just a window closing), so "Save and close" quits too. */
let quitting = false;

const isOwnUrl = (url) => typeof url === 'string' && (url === ORIGIN || url.startsWith(`${ORIGIN}/`));

function openExternal(url) {
  if (/^(https?|mailto):/i.test(url)) void shell.openExternal(url);
}

function serveApp() {
  protocol.handle(SCHEME, async (request) => {
    const url = new URL(request.url);
    if (url.host !== HOST) return new Response('Not found', { status: 404 });
    const file = resolveAsset(DIST, url.pathname);
    if (!file || !fs.existsSync(file)) return new Response('Not found', { status: 404 });
    return net.fetch(pathToFileURL(file).toString());
  });
}

function setUpPermissions() {
  const ses = session.defaultSession;
  ses.setPermissionRequestHandler((_webContents, permission, callback, details) => {
    callback(ALLOWED_PERMISSIONS.has(permission) && isOwnUrl(details.requestingUrl));
  });
  ses.setPermissionCheckHandler((_webContents, permission, requestingOrigin) => {
    // Electron passes the origin with a trailing slash ("app://dungeon-manager/").
    return ALLOWED_PERMISSIONS.has(permission) && isOwnUrl(requestingOrigin);
  });
  // Chromium blocks sensitive folders (the home folder itself, system folders). Ask instead of failing silently.
  ses.on('file-system-access-restricted', async (_event, details, callback) => {
    const { response } = await dialog.showMessageBox({
      type: 'warning',
      title: 'Protected folder',
      message: `"${details.path}" is a protected system folder.`,
      detail: 'Pick a campaign folder inside it instead, for example in your Documents.',
      buttons: ['Choose another folder', 'Cancel'],
      defaultId: 0,
      cancelId: 1,
    });
    callback(response === 0 ? 'tryAgain' : 'deny');
  });
}

/**
 * The global libraries live in files next to the executable (the installation folder) instead of the page's local
 * storage, which belongs to the user profile. Only our own pages may ask for them.
 */
function setUpLibraryFiles() {
  const dir = pickLibraryDir(libraryCandidates(process.execPath, app.getPath('userData')));
  const own = (event) => isOwnUrl(event.senderFrame?.url);
  ipcMain.on('library:read', (event, name) => {
    event.returnValue = dir && own(event) ? readLibrary(dir, name) : null;
  });
  ipcMain.on('library:write', (event, name, text) => {
    if (dir && own(event)) writeLibrary(dir, name, text);
  });
}

/**
 * Downloads the `.dmext` file of a first-party extension release for the settings (src/extensions/external/firstParty.ts):
 * GitHub's download host sends no CORS header, so the page cannot read it itself. Only release files of the
 * repositories below, only for our own pages, at most 8 MB.
 */
const EXTENSION_DOWNLOAD =
  /^https:\/\/github\.com\/jvonaesch\/dungeon-manager-[a-z0-9-]+\/releases\/download\/[^?#]+\.dmext$/;
const MAX_EXTENSION_BYTES = 8 * 1024 * 1024;

function setUpExtensionDownloads() {
  ipcMain.handle('extensions:download', async (event, url) => {
    if (!isOwnUrl(event.senderFrame?.url)) throw new Error('Not allowed');
    if (!EXTENSION_DOWNLOAD.test(String(url))) throw new Error('Not a first-party extension download');
    const response = await net.fetch(String(url));
    if (!response.ok) throw new Error(`GitHub answered ${response.status}`);
    const text = await response.text();
    if (text.length > MAX_EXTENSION_BYTES) throw new Error('The file is too large for an extension package.');
    return text;
  });
}

/**
 * The OAuth login of an extension, for the page, src/features/oauth/oauth.ts: the system browser opens the provider's login
 * page and the provider sends it back to a loopback address this listens on (oauthLoopback.cjs). Only https pages are
 * opened, only for our own pages, one login at a time.
 */
function setUpOAuth() {
  let current;
  ipcMain.handle('oauth:begin', async (event) => {
    if (!isOwnUrl(event.senderFrame?.url)) throw new Error('Not allowed');
    current?.close();
    current = await startLoopback();
    return current.redirectUri;
  });
  ipcMain.handle('oauth:open', (event, url) => {
    if (!isOwnUrl(event.senderFrame?.url)) throw new Error('Not allowed');
    if (!/^https:\/\//i.test(String(url))) throw new Error('Only https addresses can be opened');
    void shell.openExternal(String(url));
  });
  ipcMain.handle('oauth:wait', async (event) => {
    if (!isOwnUrl(event.senderFrame?.url)) throw new Error('Not allowed');
    if (!current) throw new Error('No login in progress.');
    return current.result;
  });
  ipcMain.handle('oauth:cancel', (event) => {
    if (isOwnUrl(event.senderFrame?.url)) current?.close();
  });
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 720,
    minHeight: 480,
    title: 'Dungeon Manager',
    // Matches --color-bg in src/styles/theme.css, so the window doesn't flash white while loading.
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#151a22' : '#f2f4f7',
    icon: path.join(DIST, 'icons', 'icon-512.png'),
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: true,
    },
  });
  win.once('ready-to-show', () => win.show());

  // Without autosave, the page's beforeunload handler holds back closing while files have unsaved changes.
  // Electron would then silently ignore the close button, so ask like a browser does.
  win.webContents.on('will-prevent-unload', (event) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'question',
      title: 'Unsaved changes',
      message: 'Some files have unsaved changes.',
      buttons: ['Save and close', 'Close without saving', 'Cancel'],
      defaultId: 0,
      cancelId: 2,
      noLink: true,
    });
    if (choice === 1) event.preventDefault(); // ignore beforeunload: close
    if (choice === 0) void flushPage(win).then(() => (quitting ? app.quit() : win.close()));
  });

  // Links to websites open in the system browser; the app window only ever shows the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (event, url) => {
    if (isOwnUrl(url)) return;
    event.preventDefault();
    openExternal(url);
  });

  // There is no menu bar, so wire up the usual browser shortcuts by hand.
  win.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const mod = input.control || input.meta;
    const wc = win.webContents;
    if (input.key === 'F12' || (mod && input.shift && input.key.toLowerCase() === 'i')) wc.toggleDevTools();
    else if (input.key === 'F11') win.setFullScreen(!win.isFullScreen());
    else if (mod && (input.key === '=' || input.key === '+')) wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 5));
    else if (mod && input.key === '-') wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3));
    else if (mod && input.key === '0') wc.setZoomLevel(0);
    else return;
    event.preventDefault();
  });

  void win.loadURL(`${ORIGIN}/`);
  return win;
}

// One window: starting the app again focuses the running one.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    const win = BrowserWindow.getAllWindows()[0];
    if (!win) return;
    if (win.isMinimized()) win.restore();
    win.focus();
  });

  if (process.platform === 'win32') app.setAppUserModelId('app.dungeonmanager.desktop');

  app.on('before-quit', () => (quitting = true));

  app.whenReady().then(() => {
    // macOS needs the Edit menu roles for copy/paste shortcuts; Windows and Linux get no menu bar.
    Menu.setApplicationMenu(
      process.platform === 'darwin'
        ? Menu.buildFromTemplate([{ role: 'appMenu' }, { role: 'editMenu' }, { role: 'windowMenu' }])
        : null,
    );
    serveApp();
    setUpPermissions();
    setUpLibraryFiles();
    setUpExtensionDownloads();
    setUpOAuth();
    createWindow();
    setUpUpdater(() => BrowserWindow.getAllWindows()[0]);
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
