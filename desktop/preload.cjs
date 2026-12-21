// Preload script of the desktop app: gives the page access to the global library files kept in the installation
// folder (see libraryFiles.cjs). Synchronous reads, so the libraries are there when the app starts.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dungeonManagerDesktop', {
  /** The text of a global library file, or null when there is none yet. */
  readLibrary: (name) => ipcRenderer.sendSync('library:read', String(name)),
  writeLibrary: (name, text) => ipcRenderer.send('library:write', String(name), String(text)),
  /** The text of a first-party extension's `.dmext` release file (see setUpExtensionDownloads in main.cjs). */
  downloadExtension: (url) => ipcRenderer.invoke('extensions:download', String(url)),
  /** The OAuth login in the system browser with a loopback redirect (see desktop/oauthLoopback.cjs). */
  oauth: {
    begin: () => ipcRenderer.invoke('oauth:begin'),
    open: (url) => ipcRenderer.invoke('oauth:open', String(url)),
    wait: () => ipcRenderer.invoke('oauth:wait'),
    cancel: () => ipcRenderer.invoke('oauth:cancel'),
  },
});
