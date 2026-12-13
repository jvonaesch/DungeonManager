// Preload script of the desktop app: gives the page access to the global library files kept in the installation
// folder (see libraryFiles.cjs). Synchronous reads, so the libraries are there when the app starts.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dungeonManagerDesktop', {
  /** The text of a global library file, or null when there is none yet. */
  readLibrary: (name) => ipcRenderer.sendSync('library:read', String(name)),
  writeLibrary: (name, text) => ipcRenderer.send('library:write', String(name), String(text)),
});
