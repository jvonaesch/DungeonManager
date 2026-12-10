// Writes the signed update manifest for a release: update-manifest.json and update-manifest.json.sig next to the
// packages. The desktop app downloads both, checks the signature with desktop/update-public-key.pem and only then
// trusts the SHA-256 sums inside. See docs/setup/Auto Updates.md#Manifest
//   UPDATE_SIGNING_KEY="<PEM>" node scripts/update-manifest.mjs --dir=release --tag=v0.2.4 --repo=owner/name
// Run by the Release workflow (release.yml) before it publishes the release.
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { readdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const MANIFEST_NAME = 'update-manifest.json';
export const SIGNATURE_NAME = 'update-manifest.json.sig';

/**
 * Which update target a release file is for, from its name, or null. Windows updates use the setup wizard (it
 * updates both setup and script installs), so the Windows .zip is not an update target.
 */
export function targetOf(name) {
  if (/-win32-x64-setup\.exe$/.test(name)) return 'win32-x64';
  const match = /-(linux|darwin)-(x64|arm64)\.(tar\.gz|zip)$/.exec(name);
  if (match) return `${match[1]}-${match[2]}`;
  if (/-android\.apk$/.test(name)) return 'android';
  return null;
}

/** The manifest text (stable key order, trailing newline): version, tag, date and one entry per target. */
export function buildManifest({ tag, repo, date, files }) {
  const entries = {};
  for (const file of [...files].sort((a, b) => a.name.localeCompare(b.name))) {
    const target = targetOf(file.name);
    if (!target) continue;
    entries[target] = {
      name: file.name,
      url: `https://github.com/${repo}/releases/download/${encodeURIComponent(tag)}/${encodeURIComponent(file.name)}`,
      sha256: file.sha256,
      size: file.size,
    };
  }
  const manifest = {
    version: tag.replace(/^v/, ''),
    tag,
    date,
    notesUrl: `https://github.com/${repo}/releases/tag/${encodeURIComponent(tag)}`,
    files: entries,
  };
  return JSON.stringify(manifest, null, 2) + '\n';
}

/** Ed25519 signature (base64) of the manifest's exact bytes. */
export function signManifest(text, privateKeyPem) {
  return sign(null, Buffer.from(text, 'utf8'), createPrivateKey(privateKeyPem)).toString('base64');
}

function sha256(file) {
  return new Promise((resolve, reject) => {
    const hash = createHash('sha256');
    createReadStream(file)
      .on('data', (chunk) => hash.update(chunk))
      .on('error', reject)
      .on('end', () => resolve(hash.digest('hex')));
  });
}

async function main() {
  const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
  const dir = arg('dir') ?? 'release';
  const tag = arg('tag');
  const repo = arg('repo');
  const key = process.env.UPDATE_SIGNING_KEY;
  if (!tag || !repo) throw new Error('Pass --tag=<tag> and --repo=<owner/name>');
  if (!key) throw new Error('UPDATE_SIGNING_KEY is not set');

  const files = [];
  for (const name of await readdir(dir)) {
    if (!targetOf(name)) continue;
    const file = path.join(dir, name);
    files.push({ name, size: (await stat(file)).size, sha256: await sha256(file) });
  }
  const text = buildManifest({ tag, repo, date: new Date().toISOString(), files });
  await writeFile(path.join(dir, MANIFEST_NAME), text);
  await writeFile(path.join(dir, SIGNATURE_NAME), signManifest(text, key) + '\n');
  console.log(text);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
