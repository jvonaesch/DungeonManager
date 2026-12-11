import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useDocuments, SAVE_DELAY_MS, hasUnsaved } from './documentStore';
import { isSaveShortcut, useSaveShortcut } from './useSaveShortcut';
import { useSettings } from '../settings/settingsStore';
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

describe('saving only on request', () => {
  beforeEach(() => useSettings.setState({ autosave: false }));
  afterEach(() => useSettings.setState({ autosave: true }));

  it('keeps edits unsaved until Ctrl+S, and keeps unsaved files when their tab closes', async () => {
    vi.useFakeTimers();
    const hook = renderHook(() => useSaveShortcut());
    const edited = sheet.replace('"Aria"', '"Aria the Bold"');
    useDocuments.getState().setText('aria.json', edited);
    await vi.advanceTimersByTimeAsync(SAVE_DELAY_MS * 5);
    expect((await fs.readText('aria.json')).text).toBe(sheet);
    expect(hasUnsaved()).toBe(true);

    await useDocuments.getState().unload('aria.json');
    expect(useDocuments.getState().docs['aria.json']).toBeDefined();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', ctrlKey: true }));
    await vi.advanceTimersByTimeAsync(0);
    expect((await fs.readText('aria.json')).text).toBe(edited);
    expect(hasUnsaved()).toBe(false);
    hook.unmount();
  });
});

describe('save shortcut', () => {
  it('matches Ctrl+S and Cmd+S only', () => {
    const key = (k: Partial<KeyboardEvent>) =>
      isSaveShortcut({ key: 's', ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...k });
    expect(key({ ctrlKey: true })).toBe(true);
    expect(key({ metaKey: true, key: 'S' })).toBe(true);
    expect(key({})).toBe(false);
    expect(key({ ctrlKey: true, shiftKey: true })).toBe(false);
  });
});

describe('markdown texts', () => {
  it('are free text: never rejected as invalid JSON, saved as they are', async () => {
    await useCampaign.getState().createFile('', 'Notes', 'text');
    expect((await fs.readText('Notes.md')).text).toBe('');
    await useDocuments.getState().load('Notes.md');
    useDocuments.getState().setText('Notes.md', '# Notes\n\n[[Aria]] { not json');
    expect(useDocuments.getState().docs['Notes.md'].parsed.status).toBe('unknown');
    await useDocuments.getState().save('Notes.md');
    expect((await fs.readText('Notes.md')).text).toBe('# Notes\n\n[[Aria]] { not json');
    expect(useDocuments.getState().docs['Notes.md'].dirty).toBe(false);
  });

  it('are created with the .md extension, and not twice', async () => {
    expect(await useCampaign.getState().createFile('', 'Plot.md', 'text')).toBe('Plot.md');
    expect(await useCampaign.getState().createFile('', 'Plot', 'text')).toBeNull();
  });
});
