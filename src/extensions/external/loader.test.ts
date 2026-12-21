import { beforeEach, describe, expect, it } from 'vitest';
import { getExtension, getSystem, listExtensionExamples } from '../../systems/registry';
import { importStep, loadPackage, unloadPackage } from './loader';
import { compareVersions, parsePackage, HOST_API_VERSION } from './package';
import '../index';

/** A minimal extension bundle, shaped like the IIFE the extension repository builds. */
const script = `var DungeonManagerExtension = (function (exports, host) {
  exports.default = {
    id: 'demo',
    name: 'Demo',
    description: 'A test extension',
    systems: [],
    sections: { 'demo.hello': { Component: function () { return null; } } },
    usesHost: typeof host.dice === 'function',
  };
  return exports;
})({}, DungeonManagerHost);`;

const base = {
  format: 'dungeon-manager-extension',
  apiVersion: HOST_API_VERSION,
  id: 'demo',
  name: 'Demo',
  version: '1.0.0',
  script,
  styles: '.demo { color: red; }',
  examples: [{ id: 'demo', label: 'Demo example', folder: 'Demo Example', files: { 'a.md': '# A' } }],
};

describe('parsePackage', () => {
  it('accepts a package and fills the defaults', () => {
    const r = parsePackage(JSON.stringify(base));
    expect(r.ok && r.package.description).toBe('');
  });
  it('refuses what is not a package', () => {
    expect(parsePackage('nope')).toMatchObject({ ok: false });
    expect(parsePackage('{}')).toMatchObject({ ok: false });
  });
  it('refuses another API version and built-in ids', () => {
    expect(parsePackage(JSON.stringify({ ...base, apiVersion: HOST_API_VERSION + 1 }))).toMatchObject({
      ok: false,
      error: expect.stringContaining('Update Dungeon Manager'),
    });
    expect(parsePackage(JSON.stringify({ ...base, id: 'dnd5e' }))).toMatchObject({ ok: false });
  });
});

describe('compareVersions', () => {
  it('compares numbers, not text', () => {
    expect(compareVersions('1.2.10', '1.2.9')).toBe(1);
    expect(compareVersions('v1.0.0', '1.0.0')).toBe(0);
    expect(compareVersions('0.9', '1.0.0')).toBe(-1);
  });
});

describe('loadPackage', () => {
  beforeEach(() => unloadPackage('demo'));

  it('registers the extension with its version, styles and examples, and takes it out again', () => {
    const pkg = parsePackage(JSON.stringify(base));
    if (!pkg.ok) throw new Error(pkg.error);
    loadPackage(pkg.package);
    expect(getExtension('demo')).toMatchObject({ external: true, version: '1.0.0' });
    expect(listExtensionExamples().map((e) => e.example.id)).toContain('demo');
    expect(document.head.querySelector('style[data-extension="demo"]')?.textContent).toContain('.demo');
    unloadPackage('demo');
    expect(getExtension('demo')).toBeUndefined();
    expect(document.head.querySelector('style[data-extension="demo"]')).toBeNull();
  });

  it('refuses a script that fails, exports nothing or has another id', () => {
    const p = (script: string) => ({ ...(parsePackage(JSON.stringify(base)) as { package: object }).package, script });
    expect(() => loadPackage(p('throw new Error("x")') as never)).toThrow(/failed to run/);
    expect(() => loadPackage(p('var a = 1;') as never)).toThrow(/does not export/);
    expect(() =>
      loadPackage(
        p('var DungeonManagerExtension = { default: { id: "other", name: "O", description: "" } };') as never,
      ),
    ).toThrow(/“other”/);
  });

  it('never replaces the built-in core or its systems', () => {
    expect(getSystem('dnd5e')).toBeDefined();
    expect(getExtension('core')).toBeDefined();
  });
});

describe('canStoreExtensions', () => {
  it('is false without IndexedDB (jsdom has none)', async () => {
    const { canStoreExtensions } = await import('./installed');
    expect(await canStoreExtensions()).toBe(false);
  });
});

describe('experimental flag', () => {
  it('is not applied to imported extensions or their systems', () => {
    const script = `var DungeonManagerExtension = { default: { id: 'demo', name: 'D', description: '', experimental: true, systems: [{ id: 'demosys', experimental: true }] } };`;
    const pkg = parsePackage(JSON.stringify({ ...base, script }));
    if (!pkg.ok) throw new Error(pkg.error);
    loadPackage(pkg.package);
    expect(getExtension('demo')?.experimental).toBe(false);
    expect(getSystem('demosys')?.experimental).toBe(false);
    unloadPackage('demo');
  });
});

describe('importStep', () => {
  it('asks before a first import and updates an imported extension right away', () => {
    expect(importStep('new', false)).toBe('confirm');
    expect(importStep('newer', false)).toBe('update');
    expect(importStep('same', false)).toBe('update');
    expect(importStep('older', false)).toBe('older');
  });

  it('never quietly replaces a first-party extension with a file', () => {
    expect(importStep('new', true)).toBe('confirm');
    expect(importStep('same', true)).toBe('same');
    expect(importStep('newer', true)).toBe('replace');
    expect(importStep('older', true)).toBe('replace');
  });
});
