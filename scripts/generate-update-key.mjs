// Creates the key pair that signs desktop updates. Run once: node scripts/generate-update-key.mjs
// See docs/setup/Auto Updates.md#One-time setup
// - Public key  → desktop/update-public-key.pem (commit it: the app ships it and checks every update against it)
// - Private key → update-signing-key.pem in the repository root (git-ignored). Paste its whole text into the
//   repository secret UPDATE_SIGNING_KEY, keep a copy somewhere safe (password manager), then delete the file.
// A new key pair locks out every installed copy that has the old public key, so the script refuses to replace an
// existing public key unless you pass --force.
import { generateKeyPairSync } from 'node:crypto';
import { existsSync } from 'node:fs';
import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const publicFile = path.join(root, 'desktop', 'update-public-key.pem');
const privateFile = path.join(root, 'update-signing-key.pem');

if (existsSync(publicFile) && !process.argv.includes('--force')) {
  console.error(
    'desktop/update-public-key.pem already exists. Installed apps only accept updates signed with its private key.\n' +
      'Pass --force to make a new pair anyway (installed copies then need one manual update).',
  );
  process.exit(1);
}

const { publicKey, privateKey } = generateKeyPairSync('ed25519', {
  publicKeyEncoding: { type: 'spki', format: 'pem' },
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
});
await writeFile(publicFile, publicKey);
await writeFile(privateFile, privateKey, { mode: 0o600 });

console.log(`Public key:  desktop/update-public-key.pem  (commit this)
Private key: update-signing-key.pem            (never commit this)

Next:
1. GitHub → Settings → Secrets and variables → Actions → New repository secret
   Name: UPDATE_SIGNING_KEY   Value: the whole text of update-signing-key.pem (including the BEGIN/END lines)
2. Keep a copy of the private key somewhere safe, then delete update-signing-key.pem.
3. Commit desktop/update-public-key.pem and release as usual.`);
