import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpenCampaign } from './recent';

let stored: OpenCampaign | null = null;
let granted = true;

vi.mock('./recent', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./recent')>()),
  loadOpenCampaign: vi.fn(async () => stored),
  rememberOpenCampaign: vi.fn(async (open: OpenCampaign | null) => {
    stored = open;
  }),
  hasPermission: vi.fn(async () => granted),
  ensurePermission: vi.fn(async () => true),
  rememberRecent: vi.fn(async () => []),
}));

/** A folder handle with one JSON file, enough for HandleFs.readTree(). */
function folder(name: string, broken = false): FileSystemDirectoryHandle {
  const file = { kind: 'file', name: 'aria.json', getFile: async () => ({ lastModified: 1 }) };
  return {
    kind: 'directory',
    name,
    async *entries() {
      if (broken) throw new Error('gone');
      yield ['aria.json', file];
    },
    async *values() {
      if (broken) throw new Error('gone');
      yield file;
    },
  } as unknown as FileSystemDirectoryHandle;
}

vi.mock('./browserCopies', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./browserCopies')>()),
  browserCopy: vi.fn(async (name: string) => folder(name)),
}));
vi.mock('./example', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./example')>()),
  exampleFolder: vi.fn(async () => folder('Example Campaign')),
}));

const { useCampaign } = await import('./campaignStore');
const { MemoryFs } = await import('./fs/memoryFs');

beforeEach(() => {
  useCampaign.setState({ fs: null, kind: null, tree: [], resume: null, error: null });
  stored = null;
  granted = true;
});

describe('reopening the last campaign', () => {
  it('remembers what is opened and forgets it on close', async () => {
    const handle = folder('Campaign');
    await useCampaign.getState().openRecent({ id: '1', name: 'Campaign', handle, openedAt: 0 });
    expect(stored).toEqual({ kind: 'folder', handle });
    useCampaign.getState().close();
    await Promise.resolve();
    expect(stored).toBeNull();
  });

  it('does not remember read-only snapshots', async () => {
    stored = { kind: 'example' };
    await useCampaign.getState().openFs(new MemoryFs('Snap', {}, false), 'snapshot');
    expect(stored).toBeNull();
  });

  it('reopens a folder that still has access', async () => {
    stored = { kind: 'folder', handle: folder('Campaign') };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().kind).toBe('folder');
    expect(useCampaign.getState().fs?.name).toBe('Campaign');
  });

  it('offers "Continue with" when the browser wants a click first', async () => {
    granted = false;
    const handle = folder('Campaign');
    stored = { kind: 'folder', handle };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().fs).toBeNull();
    expect(useCampaign.getState().resume).toBe(handle);
    await useCampaign.getState().resumeLast();
    expect(useCampaign.getState().fs?.name).toBe('Campaign');
    expect(useCampaign.getState().resume).toBeNull();
  });

  it('reopens browser copies and the example', async () => {
    stored = { kind: 'browser', name: 'Copy' };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().kind).toBe('browser');
    useCampaign.setState({ fs: null, kind: null });
    stored = { kind: 'example' };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().kind).toBe('example');
  });

  it('forgets a campaign that can no longer be read, without an error', async () => {
    stored = { kind: 'folder', handle: folder('Gone', true) };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().fs).toBeNull();
    expect(useCampaign.getState().error).toBeNull();
    expect(stored).toBeNull();
  });

  it('leaves a campaign alone that is already open', async () => {
    await useCampaign.getState().openFs(new MemoryFs('Open', {}, true), 'folder');
    stored = { kind: 'example' };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().fs?.name).toBe('Open');
  });
});
