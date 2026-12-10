// Pure helpers of the desktop auto-updater (no Electron imports, tested in updateCore.test.mjs).
// See docs/setup/Auto Updates.md
const path = require('node:path');
const crypto = require('node:crypto');

/** Name of the signed manifest attached to every release, and of its signature. */
const MANIFEST_NAME = 'update-manifest.json';
const SIGNATURE_NAME = 'update-manifest.json.sig';

/**
 * Splits "v0.2.3-alpha.1" into numbers and pre-release parts. Returns null for anything that is not a
 * version (so a stray tag never counts as an update).
 */
function parseVersion(text) {
  const match = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+.*)?$/.exec(String(text).trim());
  if (!match) return null;
  return { core: match.slice(1, 4).map(Number), pre: match[4] ? match[4].split('.') : [] };
}

/** Semantic version order: < 0 when a is older than b, 0 when equal, > 0 when newer. Invalid versions sort first. */
function compareVersions(a, b) {
  const x = parseVersion(a);
  const y = parseVersion(b);
  if (!x || !y) return (x ? 1 : 0) - (y ? 1 : 0);
  for (let i = 0; i < 3; i++) if (x.core[i] !== y.core[i]) return x.core[i] - y.core[i];
  // A release (no pre-release part) is newer than its pre-releases: 1.0.0 > 1.0.0-beta.
  if (!x.pre.length || !y.pre.length) return y.pre.length - x.pre.length;
  for (let i = 0; i < Math.max(x.pre.length, y.pre.length); i++) {
    const p = x.pre[i];
    const q = y.pre[i];
    if (p === undefined) return -1;
    if (q === undefined) return 1;
    const pn = /^\d+$/.test(p);
    const qn = /^\d+$/.test(q);
    if (pn && qn) {
      if (Number(p) !== Number(q)) return Number(p) - Number(q);
    } else if (pn !== qn) {
      return pn ? -1 : 1; // numbers sort before words
    } else if (p !== q) {
      return p < q ? -1 : 1;
    }
  }
  return 0;
}

/** Checks the Ed25519 signature (base64) of the manifest's exact bytes against the PEM public key. */
function verifyManifest(manifestText, signatureBase64, publicKeyPem) {
  try {
    const key = crypto.createPublicKey(publicKeyPem);
    return crypto.verify(null, Buffer.from(manifestText, 'utf8'), key, Buffer.from(signatureBase64.trim(), 'base64'));
  } catch {
    return false;
  }
}

/** Parses a manifest (already verified) and checks its shape. Throws on anything unexpected. */
function parseManifest(text) {
  const manifest = JSON.parse(text);
  if (!manifest || typeof manifest !== 'object') throw new Error('Manifest is not an object');
  if (!parseVersion(manifest.version)) throw new Error('Manifest has no valid version');
  if (!manifest.files || typeof manifest.files !== 'object') throw new Error('Manifest has no files');
  for (const [key, file] of Object.entries(manifest.files)) {
    const ok =
      file &&
      typeof file.name === 'string' &&
      typeof file.url === 'string' &&
      file.url.startsWith('https://') &&
      /^[0-9a-f]{64}$/.test(file.sha256) &&
      Number.isInteger(file.size);
    if (!ok) throw new Error(`Manifest entry ${key} is incomplete`);
  }
  return manifest;
}

/** The package for this system from the manifest's `files` ("win32-x64", "linux-x64", "darwin-arm64", ...). */
function pickAsset(manifest, platform, arch) {
  return manifest.files[`${platform}-${arch}`] ?? null;
}

/**
 * The newest release (drafts skipped, pre-releases included: all releases so far are pre-releases) that has a
 * signed manifest, from the GitHub "list releases" API response. Returns the two download URLs and the tag.
 */
function newestManifestRelease(releases) {
  let best = null;
  for (const release of Array.isArray(releases) ? releases : []) {
    if (!release || release.draft || !parseVersion(release.tag_name)) continue;
    const assets = Array.isArray(release.assets) ? release.assets : [];
    const manifest = assets.find((a) => a.name === MANIFEST_NAME);
    const signature = assets.find((a) => a.name === SIGNATURE_NAME);
    if (!manifest || !signature) continue;
    if (best && compareVersions(release.tag_name, best.tag) <= 0) continue;
    best = {
      tag: release.tag_name,
      notesUrl: release.html_url,
      manifestUrl: manifest.browser_download_url,
      signatureUrl: signature.browser_download_url,
    };
  }
  return best;
}

/**
 * How this copy was installed, from the running executable's path:
 * - `setup`: the Windows setup wizard (unins000.exe next to the app) or the Windows install script (version.txt);
 *   both are updated by running the new setup over the same folder.
 * - `script`: the Linux / macOS install script (version.txt in the install folder); updated by its new install.sh.
 * - `portable`: running from an unpacked folder; the user downloads the new version by hand.
 * `exists(file)` is injected for tests.
 */
function installKind({ platform, execPath, exists }) {
  if (platform === 'win32') {
    const dir = path.win32.dirname(execPath);
    if (exists(path.win32.join(dir, 'unins000.exe')) || exists(path.win32.join(dir, 'version.txt')))
      return { kind: 'setup', dir };
    return { kind: 'portable', dir };
  }
  // macOS: <dir>/Dungeon Manager.app/Contents/MacOS/Dungeon Manager; Linux: <dir>/dungeon-manager
  const levels = platform === 'darwin' ? 4 : 1;
  let dir = execPath;
  for (let i = 0; i < levels; i++) dir = path.posix.dirname(dir);
  return { kind: exists(path.posix.join(dir, 'version.txt')) ? 'script' : 'portable', dir };
}

/**
 * The command that installs a downloaded update and starts the app again, run detached right before the app quits.
 * Windows: the setup wizard, silent, into the current folder (for all users when it lives in Program Files).
 * Linux / macOS: install.sh from the unpacked archive, quiet, into the current folder.
 */
function installCommand({ platform, kind, dir, file, unpackedDir, programFiles }) {
  if (platform === 'win32' && kind === 'setup') {
    const allUsers = !!programFiles && dir.toLowerCase().startsWith(programFiles.toLowerCase().replace(/\\?$/, '\\'));
    return {
      command: file,
      args: [
        '/SILENT',
        '/SUPPRESSMSGBOXES',
        '/NORESTART',
        `/DIR=${dir}`,
        allUsers ? '/ALLUSERS' : '/CURRENTUSER',
        '/Relaunch=1',
      ],
    };
  }
  if ((platform === 'linux' || platform === 'darwin') && kind === 'script') {
    return {
      command: '/bin/sh',
      args: [path.posix.join(unpackedDir, 'install.sh'), '--quiet', '--launch', '--dir', dir],
    };
  }
  return null;
}

module.exports = {
  MANIFEST_NAME,
  SIGNATURE_NAME,
  parseVersion,
  compareVersions,
  verifyManifest,
  parseManifest,
  pickAsset,
  newestManifestRelease,
  installKind,
  installCommand,
};
