import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildManifest, signManifest, targetOf } from './update-manifest.mjs';

describe('targetOf', () => {
  it('maps release files to update targets', () => {
    expect(targetOf('DungeonManager-0.3.0-win32-x64-setup.exe')).toBe('win32-x64');
    expect(targetOf('DungeonManager-0.3.0-win32-x64.zip')).toBeNull();
    expect(targetOf('DungeonManager-0.3.0-linux-x64.tar.gz')).toBe('linux-x64');
    expect(targetOf('DungeonManager-0.3.0-darwin-arm64.zip')).toBe('darwin-arm64');
    expect(targetOf('DungeonManager-0.3.0-android.apk')).toBe('android');
    expect(targetOf('update-manifest.json')).toBeNull();
  });
});

describe('buildManifest and signManifest', () => {
  it('lists every target with its URL and checksum, and signs the exact text', () => {
    const text = buildManifest({
      tag: 'v0.3.0-alpha',
      repo: 'o/r',
      date: '2026-12-10T00:00:00.000Z',
      files: [
        { name: 'DungeonManager-0.3.0-alpha-linux-x64.tar.gz', size: 5, sha256: 'b'.repeat(64) },
        { name: 'notes.txt', size: 1, sha256: 'c'.repeat(64) },
      ],
    });
    const manifest = JSON.parse(text);
    expect(manifest.version).toBe('0.3.0-alpha');
    expect(Object.keys(manifest.files)).toEqual(['linux-x64']);
    expect(manifest.files['linux-x64'].url).toBe(
      'https://github.com/o/r/releases/download/v0.3.0-alpha/DungeonManager-0.3.0-alpha-linux-x64.tar.gz',
    );

    const { privateKey } = generateKeyPairSync('ed25519', { privateKeyEncoding: { type: 'pkcs8', format: 'pem' } });
    const signature = signManifest(text, privateKey);
    expect(verify(null, Buffer.from(text), createPublicKey(privateKey), Buffer.from(signature, 'base64'))).toBe(true);
  });
});
