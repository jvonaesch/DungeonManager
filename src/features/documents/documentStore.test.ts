import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useDocuments, SAVE_DELAY_MS } from './documentStore';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newDataFile, serializeDataFile } from '../../types/dataFile';

const sheet = serializeDataFile(newDataFile('statSheet', 'Aria'));
let fs: MemoryFs;

beforeEach(async () => {
  fs = new MemoryFs('Test', { 'aria.json': sheet });
  await useCampaign.getState().openFs(fs, 'folder');
  useDocuments.setState({ docs: {} });
  await useDocuments.getState().load('aria.json');
});

afterEach(() => vi.useRealTimers());

describe('documents', () => {
  it('loads and validates a file', () => {
    expect(useDocuments.getState().docs['aria.json'].parsed.status).toBe('valid');
  });

  it('autosaves after a short pause', async () => {
    vi.useFakeTimers();
    const edited = sheet.replace('"Aria"', '"Aria Windrunner"');
    useDocuments.getState().setText('aria.json', edited);
    expect(useDocuments.getState().docs['aria.json'].dirty).toBe(true);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS + 10);
    expect((await fs.readText('aria.json')).text).toBe(edited);
    expect(useDocuments.getState().docs['aria.json'].dirty).toBe(false);
  });

  it('does not save text that is not valid JSON', async () => {
    useDocuments.getState().setText('aria.json', '{ broken');
    await useDocuments.getState().save('aria.json');
    expect((await fs.readText('aria.json')).text).toBe(sheet);
  });

  it('reloads files changed outside the app, or flags a conflict when there are unsaved edits', async () => {
    await fs.writeText('aria.json', sheet.replace('"Aria"', '"Changed"'));
    await useCampaign.getState().refresh();
    await useDocuments.getState().syncWithDisk();
    expect(useDocuments.getState().docs['aria.json'].text).toContain('Changed');

    useDocuments.setState((s) => ({ docs: { ...s.docs, 'aria.json': { ...s.docs['aria.json'], dirty: true } } }));
    await fs.writeText('aria.json', sheet.replace('"Aria"', '"Again"'));
    await useCampaign.getState().refresh();
    await useDocuments.getState().syncWithDisk();
    expect(useDocuments.getState().docs['aria.json'].conflict).toBe(true);
  });

  it('follows renames', async () => {
    await useCampaign.getState().rename('aria.json', 'hero');
    expect(Object.keys(useDocuments.getState().docs)).toEqual(['hero.json']);
  });
});
