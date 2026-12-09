import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useFeatureLibrary } from './featureLibrary';
import {
  SPELL_LIBRARY_FILE,
  parseSpellLibrary,
  searchSpells,
  serializeSpellLibrary,
  spellDetailRows,
  toLibrarySpell,
  upsertSpell,
  useSpellLibrary,
} from './spellLibrary';

const fireball = { name: 'Fireball', level: 3, damage: '8d6', description: 'Boom.', source: 'SRD 5.1' };
const light = { name: 'Light', level: 0 };

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  useSpellLibrary.setState({ campaign: [], global: [], error: null });
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('spell library', () => {
  it('keeps only library fields and drops empty ones', () => {
    expect(toLibrarySpell({ ...light, prepared: true, description: ' ', damage: '' } as never)).toEqual(light);
    expect(upsertSpell([fireball], { ...light, name: ' Light ' })).toEqual([fireball, light]);
  });

  it('searches name, level, source and description', () => {
    expect(searchSpells([fireball, light], 'cantrip')).toEqual([light]);
    expect(searchSpells([fireball, light], 'level 3 boom')).toEqual([fireball]);
  });

  it('reads and writes its own file, skipping invalid spells', () => {
    expect(parseSpellLibrary(serializeSpellLibrary([light, fireball]))).toEqual([fireball, light]);
    expect(parseSpellLibrary('{"version":1,"spells":[{"name":"Odd","level":12},{"name":"Ok","level":1}]}')).toEqual([
      { name: 'Ok', level: 1 },
    ]);
    expect(parseSpellLibrary('{"version":1,"features":[]}')).toBeNull();
  });

  it('saves campaign spells next to the feature library without touching it', async () => {
    await useSpellLibrary.getState().save('campaign', fireball);
    expect(parseSpellLibrary((await fs.readText(SPELL_LIBRARY_FILE)).text)).toEqual([fireball]);
    expect(useFeatureLibrary.getState().campaign).toEqual([]);
    await useSpellLibrary.getState().save('global', light);
    expect(JSON.parse(localStorage.getItem('dm-spell-library')!).state).toEqual({ global: [light] });
  });
});

describe('spell details', () => {
  it('keeps casting details and lists them with concentration in the duration', () => {
    const spell = toLibrarySpell({
      name: ' Bless ',
      level: 1,
      castingTime: ' 1 action ',
      range: '',
      duration: 'Up to 1 minute',
      concentration: true,
    });
    expect(spell).toEqual({
      name: 'Bless',
      level: 1,
      castingTime: '1 action',
      duration: 'Up to 1 minute',
      concentration: true,
    });
    expect(spellDetailRows(spell)).toEqual([
      ['Casting time', '1 action'],
      ['Duration', 'Concentration, Up to 1 minute'],
    ]);
    expect(spellDetailRows({ concentration: true })).toEqual([['Duration', 'Concentration']]);
  });
});
