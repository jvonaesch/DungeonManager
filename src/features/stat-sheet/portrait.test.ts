import { beforeEach, describe, expect, it } from 'vitest';
import { deleteUnusedPortrait, portraitPathFor, savePortrait } from './portrait';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';

let fs: MemoryFs;

beforeEach(async () => {
  fs = new MemoryFs('Test', {
    'characters/aria.json': '{"portrait":"portraits/aria.png"}',
    'characters/twin.json': '{"portrait":"portraits/shared.png"}',
    'portraits/aria.png': new Blob(['old']),
    'portraits/shared.png': new Blob(['shared']),
    'art/map.png': new Blob(['map']),
  });
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('portraits', () => {
  it('names the file after the sheet and avoids existing files', async () => {
    const path = await portraitPathFor('characters/aria.json', { name: 'me.png', type: 'image/png' }, (p) =>
      fs.exists(p),
    );
    expect(path).toBe('portraits/aria-2.png');
    expect(await portraitPathFor('goblin.json', { name: 'g.JPEG', type: '' }, async () => false)).toBe(
      'portraits/goblin.jpeg',
    );
  });

  it('saves the image into the campaign folder', async () => {
    const file = new File(['png-bytes'], 'face.webp', { type: 'image/webp' });
    const path = await savePortrait('characters/aria.json', file);
    expect(path).toBe('portraits/aria.webp');
    expect(await (await fs.readBlob(path)).text()).toBe('png-bytes');
    expect(useCampaign.getState().tree.some((n) => n.name === 'portraits')).toBe(true);
  });

  it('refuses files that are not images', async () => {
    await expect(
      savePortrait('characters/aria.json', new File(['x'], 'notes.txt', { type: 'text/plain' })),
    ).rejects.toThrow('image');
  });

  it('deletes a removed portrait image that no other sheet uses', async () => {
    expect(await deleteUnusedPortrait('portraits/aria.png', 'characters/aria.json')).toBe(true);
    expect(await fs.exists('portraits/aria.png')).toBe(false);
  });

  it('keeps images that another sheet references or that lie outside the portraits folder', async () => {
    expect(await deleteUnusedPortrait('portraits/shared.png', 'characters/aria.json')).toBe(false);
    expect(await fs.exists('portraits/shared.png')).toBe(true);
    expect(await deleteUnusedPortrait('art/map.png', 'characters/aria.json')).toBe(false);
    expect(await fs.exists('art/map.png')).toBe(true);
  });
});
