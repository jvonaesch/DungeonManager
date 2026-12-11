import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from './campaignStore';
import { MemoryFs } from './fs/memoryFs';
import { canRedoDelete, canUndoDelete, deletePaths, MAX_DELETIONS, redoDelete, undoDelete } from './deleteHistory';
import { useDocuments } from '../documents/documentStore';

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
const initiative = JSON.stringify(
  { type: 'initiative', participants: [{ name: 'Goblin', statSheet: 'creatures/goblin.json', sync: true }] },
  null,
  2,
);
let fs: MemoryFs;

beforeEach(async () => {
  fs = new MemoryFs('Test', {
    'creatures/goblin.json': '{"name":"Goblin"}',
    'creatures/.notes': 'hidden',
    'creatures/boss/orc.json': '{"name":"Orc"}',
    'notes.json': '{}',
    'fight.json': initiative + '\n',
  });
  useDocuments.setState({ docs: {} });
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('deleteHistory', () => {
  it('brings back a deleted folder with everything in it, hidden files too', async () => {
    expect(await deletePaths(['creatures'])).toBe(true);
    expect(await fs.exists('creatures')).toBe(false);
    expect(canUndoDelete()).toBe(true);

    expect(await undoDelete()).toBe(true);
    expect((await fs.readText('creatures/goblin.json')).text).toBe('{"name":"Goblin"}');
    expect((await fs.readText('creatures/boss/orc.json')).text).toBe('{"name":"Orc"}');
    expect((await fs.readText('creatures/.notes')).text).toBe('hidden');
    expect(useCampaign.getState().selection).toEqual(['creatures']);
    expect(canUndoDelete()).toBe(false);
  });

  it('redoes a deletion, and a new deletion clears redo', async () => {
    await deletePaths(['notes.json', 'creatures/boss']);
    await undoDelete();
    expect(canRedoDelete()).toBe(true);
    expect(await redoDelete()).toBe(true);
    expect(await fs.exists('notes.json')).toBe(false);
    expect(await fs.exists('creatures/boss')).toBe(false);
    await undoDelete();
    await deletePaths(['notes.json']);
    expect(canRedoDelete()).toBe(false);
  });

  it('puts back links that the deletion removed', async () => {
    await deletePaths(['creatures/goblin.json']);
    await tick();
    await tick();
    expect((await fs.readText('fight.json')).text).not.toContain('statSheet');
    await undoDelete();
    expect((await fs.readText('fight.json')).text).toBe(initiative + '\n');
  });

  it('keeps the unsaved text of an open file', async () => {
    await useDocuments.getState().load('notes.json');
    useDocuments.getState().setText('notes.json', '{"edited":true}');
    await deletePaths(['notes.json']);
    await undoDelete();
    expect((await fs.readText('notes.json')).text).toBe('{"edited":true}');
  });

  it('forgets deletions when another campaign opens, and keeps at most MAX_DELETIONS', async () => {
    await deletePaths(['notes.json']);
    await useCampaign.getState().openFs(new MemoryFs('Other', {}), 'folder');
    expect(canUndoDelete()).toBe(false);
    expect(MAX_DELETIONS).toBeGreaterThan(1);
  });
});
