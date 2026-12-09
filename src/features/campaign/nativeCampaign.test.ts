import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OpenCampaign } from './recent';
import type { NativeRecent } from './nativeRecent';

// The Android app: native platform, with a fake folder plugin.
let stored: OpenCampaign | null = null;
let recentList: NativeRecent[] = [];
let granted = true;
const released: string[] = [];

vi.mock('../../app/pwa/native', () => ({ isNativeApp: () => true }));
vi.mock('./recent', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./recent')>()),
  loadOpenCampaign: vi.fn(async () => stored),
  rememberOpenCampaign: vi.fn(async (open: OpenCampaign | null) => {
    stored = open;
  }),
  listRecent: vi.fn(async () => []),
}));
vi.mock('./nativeRecent', () => ({
  listNativeRecent: vi.fn(async () => recentList),
  rememberNativeRecent: vi.fn(async (f: NativeRecent) => {
    recentList = [{ ...f, id: f.uri + (f.base ?? ''), openedAt: 1 }];
    return recentList;
  }),
  forgetNativeRecent: vi.fn(async (id: string) => {
    const gone = recentList.find((r) => r.id === id);
    recentList = recentList.filter((r) => r.id !== id);
    return { list: recentList, uri: gone?.uri, shared: false };
  }),
}));
vi.mock('./browserCopies', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./browserCopies')>()),
  listBrowserCopies: vi.fn(async () => []),
}));
vi.mock('./fs/nativeFolder', () => ({
  isCancelled: (e: { code?: string }) => e?.code === 'CANCELLED',
  CampaignFolder: {
    pickFolder: vi.fn(async () => ({ uri: 'content://tree/campaign', name: 'Campaign' })),
    hasAccess: vi.fn(async () => ({ granted })),
    release: vi.fn(async ({ uri }: { uri: string }) => void released.push(uri)),
    readTree: vi.fn(async () => ({
      entries: [{ name: 'aria.json', directory: false, lastModified: 5 }],
    })),
  },
}));

const { useCampaign } = await import('./campaignStore');
const { NativeFs } = await import('./fs/nativeFs');
const { CampaignFolder } = await import('./fs/nativeFolder');

beforeEach(() => {
  useCampaign.setState({ fs: null, kind: null, tree: [], nativeRecent: [], error: null });
  stored = null;
  recentList = [];
  granted = true;
  released.length = 0;
});

describe('campaign folders in the Android app', () => {
  it('opens a folder from the system picker and remembers it', async () => {
    await useCampaign.getState().openFolder();
    const { fs, kind, tree, nativeRecent } = useCampaign.getState();
    expect(fs).toBeInstanceOf(NativeFs);
    expect(kind).toBe('folder');
    expect(tree.map((n) => n.path)).toEqual(['aria.json']);
    expect(nativeRecent.map((r) => r.name)).toEqual(['Campaign']);
    expect(stored).toEqual({ kind: 'native', folder: { uri: 'content://tree/campaign', name: 'Campaign', base: '' } });
  });

  it('shows no error when the picker is closed', async () => {
    vi.mocked(CampaignFolder.pickFolder).mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'CANCELLED' }));
    await useCampaign.getState().openFolder();
    expect(useCampaign.getState().error).toBeNull();
    expect(useCampaign.getState().fs).toBeNull();
  });

  it('reopens the last folder on start while access is kept', async () => {
    stored = { kind: 'native', folder: { uri: 'content://tree/campaign', name: 'Campaign', base: '' } };
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().fs).toBeInstanceOf(NativeFs);
    expect(useCampaign.getState().kind).toBe('folder');
  });

  it('starts with the picker when access was lost', async () => {
    stored = { kind: 'native', folder: { uri: 'content://tree/campaign', name: 'Campaign', base: '' } };
    granted = false;
    await useCampaign.getState().restoreLast();
    expect(useCampaign.getState().fs).toBeNull();
    expect(stored).toBeNull();
  });

  it('explains a recent folder that is gone, and releases forgotten folders', async () => {
    granted = false;
    const item = { id: 'a', uri: 'content://tree/old', name: 'Old', base: '', openedAt: 1 };
    recentList = [item];
    await useCampaign.getState().openNativeRecent(item);
    expect(useCampaign.getState().error).toContain('no longer available');
    await useCampaign.getState().forgetNative('a');
    expect(released).toEqual(['content://tree/old']);
    expect(useCampaign.getState().nativeRecent).toEqual([]);
  });

  it('can save a browser campaign to a picked folder', () => {
    useCampaign.setState({ kind: 'browser' });
    expect(useCampaign.getState().canSaveAs()).toBe(true);
  });
});
