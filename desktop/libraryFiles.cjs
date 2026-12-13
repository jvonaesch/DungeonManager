// Where the desktop app keeps the global libraries (features, spells, stat sheets, tables): files in the `library`
// folder next to the app's executable (the installation folder), so they travel with a portable copy. When that
// folder can't be written (an app in Program Files, a macOS .app bundle, a development run) the app's user data
// folder is used instead. See docs/setup/Desktop App.md#Global library
const fs = require('node:fs');
const path = require('node:path');

/** `name` as a safe file name: letters, digits, dashes only (the storage names of the libraries are such). */
function fileFor(dir, name) {
  const safe = String(name).replace(/[^a-z0-9-]/gi, '_');
  return path.join(dir, `${safe}.json`);
}

/** The first folder of `candidates` that exists or can be created and is writable, else null. */
function pickLibraryDir(candidates) {
  for (const dir of candidates) {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.accessSync(dir, fs.constants.W_OK);
      return dir;
    } catch {
      // Try the next one.
    }
  }
  return null;
}

/** Folders to try, in order: next to the executable, then the user data folder. */
function libraryCandidates(execPath, userData) {
  return [path.join(path.dirname(execPath), 'library'), path.join(userData, 'library')];
}

function readLibrary(dir, name) {
  try {
    return fs.readFileSync(fileFor(dir, name), 'utf8');
  } catch {
    return null;
  }
}

function writeLibrary(dir, name, text) {
  fs.mkdirSync(dir, { recursive: true });
  const file = fileFor(dir, name);
  fs.writeFileSync(`${file}.tmp`, text);
  fs.renameSync(`${file}.tmp`, file);
}

module.exports = { fileFor, libraryCandidates, pickLibraryDir, readLibrary, writeLibrary };
