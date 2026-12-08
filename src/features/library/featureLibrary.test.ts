import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import {
  FEATURE_LIBRARY_FILE,
  parseFeatureLibrary,
  searchFeatures,
  serializeFeatureLibrary,
  upsertFeature,
  useFeatureLibrary,
} from './featureLibrary';

const darkvision = { name: 'Darkvision', description: 'See in dim light within 60 ft.', source: 'Elf' };
const rage = { name: 'Rage', description: 'Bonus damage while raging.', source: 'Barbarian 1' };

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  useFeatureLibrary.setState({ campaign: [], global: [], error: null });
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
  await useFeatureLibrary.getState().load();
});

describe('feature library helpers', () => {
  it('replaces features with the same name and sorts by name', () => {
    const list = upsertFeature(upsertFeature([], rage), darkvision);
    expect(list.map((f) => f.name)).toEqual(['Darkvision', 'Rage']);
    const updated = upsertFeature(list, { name: 'rage', description: 'New text' });
    expect(updated).toHaveLength(2);
    expect(updated[1]).toEqual({ name: 'rage', description: 'New text' });
  });

  it('searches name, source and description', () => {
    expect(searchFeatures([darkvision, rage], 'barb').map((f) => f.name)).toEqual(['Rage']);
    expect(searchFeatures([darkvision, rage], 'dim 60').map((f) => f.name)).toEqual(['Darkvision']);
    expect(searchFeatures([darkvision, rage], ' ')).toHaveLength(2);
  });

  it('reads and writes the library file, skipping broken entries', () => {
    const text = serializeFeatureLibrary([rage, darkvision]);
    expect(parseFeatureLibrary(text)).toEqual([darkvision, rage]);
    expect(parseFeatureLibrary('{"version":1,"features":[{"name":"Ok","description":""},{"name":3}]}')).toEqual([
      { name: 'Ok', description: '' },
    ]);
    expect(parseFeatureLibrary('nope')).toBeNull();
    expect(parseFeatureLibrary('{"version":2,"features":[]}')).toBeNull();
  });
});

describe('feature library store', () => {
  it('saves campaign features into the campaign folder', async () => {
    await useFeatureLibrary.getState().save('campaign', { ...rage, uses: 3 } as never);
    expect(parseFeatureLibrary((await fs.readText(FEATURE_LIBRARY_FILE)).text)).toEqual([rage]);
    // Reopening the campaign reads it back.
    useFeatureLibrary.setState({ campaign: [] });
    await useFeatureLibrary.getState().load();
    expect(useFeatureLibrary.getState().campaign).toEqual([rage]);
  });

  it('copies a global feature into the campaign library when it is used', async () => {
    await useFeatureLibrary.getState().save('global', darkvision);
    expect(useFeatureLibrary.getState().campaign).toEqual([]);
    const copy = await useFeatureLibrary.getState().use('global', darkvision);
    expect(copy).toEqual(darkvision);
    expect(copy).not.toBe(darkvision);
    expect(useFeatureLibrary.getState().campaign).toEqual([darkvision]);
    expect(await fs.exists(FEATURE_LIBRARY_FILE)).toBe(true);
  });

  it('keeps the campaign version when a global feature with the same name is used', async () => {
    const own = { name: 'Darkvision', description: 'Our house rule: 30 ft.' };
    await useFeatureLibrary.getState().save('campaign', own);
    await useFeatureLibrary.getState().use('global', darkvision);
    expect(useFeatureLibrary.getState().campaign).toEqual([own]);
  });

  it('keeps the global library in this browser across campaigns', async () => {
    await useFeatureLibrary.getState().save('global', rage);
    expect(JSON.parse(localStorage.getItem('dm-feature-library')!).state).toEqual({ global: [rage] });
    await useCampaign.getState().openFs(new MemoryFs('Other', {}), 'folder');
    await useFeatureLibrary.getState().load();
    expect(useFeatureLibrary.getState().campaign).toEqual([]);
    expect(useFeatureLibrary.getState().global).toEqual([rage]);
  });

  it('refuses features without a name and removes entries', async () => {
    expect(await useFeatureLibrary.getState().save('campaign', { name: ' ', description: '' })).toBe(false);
    await useFeatureLibrary.getState().save('campaign', rage);
    await useFeatureLibrary.getState().remove('campaign', 'RAGE');
    expect(useFeatureLibrary.getState().campaign).toEqual([]);
  });
});
