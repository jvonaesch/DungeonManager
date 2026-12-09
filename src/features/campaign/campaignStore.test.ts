import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from './campaignStore';
import { MemoryFs } from './fs/memoryFs';
import { onPathEvent, type PathEvent } from './events';
import { newStatSheet } from '../../types/statSheet';

let fs: MemoryFs;

beforeEach(async () => {
  fs = new MemoryFs('Test', { 'characters/aria.json': '{}', 'creatures/goblin.json': '{}' });
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('campaign store', () => {
  it('reads the tree when a campaign opens', () => {
    expect(useCampaign.getState().tree.map((n) => n.name)).toEqual(['characters', 'creatures']);
  });

  it('creates folders and typed files with a .json extension', async () => {
    const { createFolder, createFile } = useCampaign.getState();
    expect(await createFolder('', 'Encounters')).toBe('Encounters');
    const path = await createFile('Encounters', 'Ambush', 'initiative');
    expect(path).toBe('Encounters/Ambush.json');
    expect(JSON.parse((await fs.readText(path!)).text)).toMatchObject({ type: 'initiative', name: 'Ambush' });
    expect(useCampaign.getState().selected).toBe(path);
  });

  it('writes given content to a new file and numbers taken names', async () => {
    const { createFileWith } = useCampaign.getState();
    const sheet = { ...newStatSheet('Goblin'), kind: 'creature' as const };
    expect(await createFileWith('creatures', 'goblin', sheet)).toBe('creatures/goblin 2.json');
    expect(await createFileWith('creatures', 'Owl/Bear', sheet)).toBe('creatures/Owl-Bear.json');
    expect(JSON.parse((await fs.readText('creatures/goblin 2.json')).text)).toMatchObject({ kind: 'creature' });
    expect(useCampaign.getState().selected).toBe('creatures/Owl-Bear.json');
  });

  it('uses the selected folder (or the folder of the selected file) for new items', () => {
    const s = useCampaign.getState();
    s.select('characters/aria.json');
    expect(useCampaign.getState().currentFolder()).toBe('characters');
    s.select('creatures');
    expect(useCampaign.getState().currentFolder()).toBe('creatures');
    s.select(null);
    expect(useCampaign.getState().currentFolder()).toBe('');
  });

  it('keeps the file extension on rename and reports the move', async () => {
    const events: PathEvent[] = [];
    const off = onPathEvent((e) => events.push(e));
    expect(await useCampaign.getState().rename('characters/aria.json', 'Aria the Bold')).toBe(
      'characters/Aria the Bold.json',
    );
    off();
    expect(events).toEqual([{ type: 'moved', from: 'characters/aria.json', to: 'characters/Aria the Bold.json' }]);
  });

  it('moves files into folders and refuses invalid targets', async () => {
    const s = useCampaign.getState();
    expect(await s.move('creatures/goblin.json', 'characters')).toBe('characters/goblin.json');
    expect(await s.move('characters', 'characters')).toBeNull();
    expect(await useCampaign.getState().createFile('characters', 'goblin', 'statSheet')).toBeNull();
    expect(useCampaign.getState().error).toContain('already exists');
  });

  it('deletes and reports invalid names', async () => {
    const s = useCampaign.getState();
    expect(await s.remove('creatures')).toBe(true);
    expect(useCampaign.getState().tree.map((n) => n.name)).toEqual(['characters']);
    expect(await s.createFolder('', 'bad/name')).toBeNull();
    expect(useCampaign.getState().error).toMatch(/cannot contain/);
  });

  it('notices files added outside the app on refresh', async () => {
    await fs.writeText('notes.json', '{}');
    expect(await useCampaign.getState().refresh()).toBe(true);
    expect(await useCampaign.getState().refresh()).toBe(false);
  });

  it('does not write to read-only campaigns', async () => {
    await useCampaign.getState().openFs(new MemoryFs('RO', { 'a.json': '{}' }, false), 'snapshot');
    expect(await useCampaign.getState().createFolder('', 'x')).toBeNull();
    expect(useCampaign.getState().error).toContain('read-only');
  });
});
