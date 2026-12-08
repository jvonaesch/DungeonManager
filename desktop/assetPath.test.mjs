import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { resolveAsset } from './assetPath.cjs';

const root = path.resolve('/app/dist');

describe('resolveAsset', () => {
  it('maps request paths into the dist folder', () => {
    expect(resolveAsset(root, '/assets/index-abc.js')).toBe(path.join(root, 'assets', 'index-abc.js'));
    expect(resolveAsset(root, '/icons/icon%20192.png')).toBe(path.join(root, 'icons', 'icon 192.png'));
  });

  it('serves index.html for the root and for paths without an extension', () => {
    expect(resolveAsset(root, '/')).toBe(path.join(root, 'index.html'));
    expect(resolveAsset(root, '/some/route')).toBe(path.join(root, 'index.html'));
  });

  it('never leaves the dist folder', () => {
    expect(resolveAsset(root, '/../package.json')).toBe(path.join(root, 'package.json'));
    expect(resolveAsset(root, '/%2e%2e/%2e%2e/secret.txt')).toBe(path.join(root, 'secret.txt'));
    expect(resolveAsset(root, '/..%5C..%5Csecret.txt')).toBe(path.join(root, 'secret.txt'));
    expect(resolveAsset(root, '/%E0%A4%A')).toBeNull();
    expect(resolveAsset(root, '/a%00.js')).toBeNull();
  });
});
