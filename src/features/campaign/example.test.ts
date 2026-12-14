import { describe, expect, it } from 'vitest';
import { addMissingEntries, exampleFiles } from './example';

const bundled = JSON.stringify({ version: 1, items: [{ name: 'Lucky Tooth' }, { name: 'Crude Map Scrap' }] });

describe('addMissingEntries', () => {
  it('adds the bundled entries a stored library lacks and keeps the others', () => {
    const next = JSON.parse(
      addMissingEntries(
        JSON.stringify({ version: 1, items: [{ name: 'lucky tooth', notes: 'mine' }, { name: 'Own' }] }),
        bundled,
      )!,
    );
    expect(next.items.map((i: { name: string }) => i.name)).toEqual(['lucky tooth', 'Own', 'Crude Map Scrap']);
    expect(next.items[0].notes).toBe('mine');
  });
  it('changes nothing when every entry is there, or the stored text is not JSON', () => {
    expect(addMissingEntries(bundled, bundled)).toBeNull();
    expect(addMissingEntries('nope', bundled)).toBeNull();
  });
});

describe('exampleFiles', () => {
  // Regression: the hidden folder was left out of the bundle, so a fresh browser started with empty libraries.
  it('bundles the libraries of the hidden .dungeon-manager folder', () => {
    expect(Object.keys(exampleFiles)).toEqual(
      expect.arrayContaining(['.dungeon-manager/spell-library.json', '.dungeon-manager/item-library.json']),
    );
  });
});

describe('example bundle (production build)', () => {
  // The vitest transform finds dot folders on its own, so only a real build shows whether they are bundled.
  it('contains the library files of the hidden folder', async () => {
    const { build } = await import('vite');
    const result = (await build({
      configFile: false,
      logLevel: 'silent',
      build: { write: false, lib: { entry: 'src/features/campaign/example.ts', formats: ['es'] } },
    })) as { output: { type: string; code?: string }[] }[];
    const code = result.flatMap((r) => r.output).find((o) => o.type === 'chunk')?.code ?? '';
    expect(code).toContain('.dungeon-manager/spell-library.json');
    expect(code).toContain('.dungeon-manager/item-library.json');
  }, 60_000);
});
