// Maps app:// request paths to files in the built app (dist/). See docs/setup/Desktop App.md
const path = require('node:path');

/**
 * Returns the absolute file path for a request path such as `/assets/index.js`, or `null` when the
 * path would leave `root` (e.g. `/../secret`). Query strings and hashes must already be stripped.
 * `/` and paths without a file extension map to `index.html`, so the single-page app always loads.
 */
function resolveAsset(root, requestPath) {
  let decoded;
  try {
    decoded = decodeURIComponent(requestPath);
  } catch {
    return null;
  }
  if (decoded.includes('\0')) return null;
  const base = path.resolve(root);
  const file = path.resolve(base, '.' + path.posix.normalize('/' + decoded.replace(/\\/g, '/')));
  if (file !== base && !file.startsWith(base + path.sep)) return null;
  if (file === base || path.extname(file) === '') return path.join(base, 'index.html');
  return file;
}

module.exports = { resolveAsset };
