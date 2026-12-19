import { beforeEach, describe, expect, it } from 'vitest';
import type { CreatureSource } from '../../systems/types';
import { filterByName, importFiles, resolveOptions, useSourcePrefs } from './creatureSources';

const source: CreatureSource = {
  id: 'demo',
  name: 'Demo',
  description: '',
  options: [
    { id: 'repo', label: 'Repo', type: 'text', default: 'a/b' },
    { id: 'icons', label: 'Icons', type: 'boolean', default: false },
  ],
};

describe('resolveOptions', () => {
  it('uses the defaults, the saved values and ignores saved values of the wrong kind or unknown options', () => {
    expect(resolveOptions(source, undefined)).toEqual({ repo: 'a/b', icons: false });
    expect(resolveOptions(source, { repo: 'c/d', icons: true, gone: 'x' })).toEqual({ repo: 'c/d', icons: true });
    expect(resolveOptions(source, { icons: 'yes' })).toEqual({ repo: 'a/b', icons: false });
  });
});

describe('source prefs', () => {
  beforeEach(() => useSourcePrefs.setState({ options: {}, last: null }));
  it('sets and resets an option', () => {
    useSourcePrefs.getState().setOption('demo', 'repo', 'x/y');
    expect(resolveOptions(source, useSourcePrefs.getState().options.demo).repo).toBe('x/y');
    useSourcePrefs.getState().resetOptions('demo');
    expect(useSourcePrefs.getState().options.demo).toBeUndefined();
  });
});

describe('filterByName', () => {
  const list = [{ name: 'Goblin Warrior' }, { name: 'Goblin Monarch' }, { name: 'Zombie' }];
  it('matches all words in any order, case-insensitively, and lists all for no query', () => {
    expect(filterByName(list, 'warrior goblin')).toEqual([{ name: 'Goblin Warrior' }]);
    expect(filterByName(list, '')).toHaveLength(3);
    expect(filterByName(list, 'gob', 1)).toHaveLength(1);
  });
});

describe('importFiles', () => {
  it('reports files that cannot be read, and sources without file support', async () => {
    const parse: CreatureSource = {
      ...source,
      parseFile: (name) => {
        throw new Error(`bad ${name}`);
      },
    };
    expect((await importFiles(parse, [{ name: 'a.json', text: '' }], {})).failed[0].error).toBe('bad a.json');
    expect((await importFiles(source, [{ name: 'a.json', text: '' }], {})).failed[0].error).toMatch(/no files/);
  });
});
