import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MAX_RECENT, forgetClosed, lastClosed, noteClosed, noteOpened, recentFiles, useRecents } from './recents';

const file = (path: string) => ({ kind: 'file' as const, name: path, path, lastModified: 0 });

beforeEach(() => {
  localStorage.clear();
  useRecents.setState({ recent: [], closed: [] });
  useCampaign.setState({ fs: null, tree: [file('a.json'), file('b.json'), file('c.json')] });
});

describe('recent items', () => {
  it('keeps the latest opened file first and drops files that are gone', () => {
    noteOpened('a.json');
    noteOpened('b.json');
    noteOpened('a.json');
    noteOpened('gone.json');
    expect(recentFiles()).toEqual(['a.json', 'b.json']);
  });

  it('is limited', () => {
    for (let i = 0; i < MAX_RECENT + 5; i++) noteOpened(`f${i}.json`);
    expect(useRecents.getState().recent).toHaveLength(MAX_RECENT);
  });

  it('reopens the last closed file that exists and is not open again', () => {
    noteClosed('a.json');
    noteClosed('b.json');
    noteClosed('gone.json');
    expect(lastClosed(() => false)).toBe('b.json');
    expect(lastClosed((p) => p === 'b.json')).toBe('a.json');
    forgetClosed('b.json');
    expect(lastClosed(() => false)).toBe('a.json');
  });

  it('opening a file takes it off the closed list', () => {
    noteClosed('a.json');
    noteOpened('a.json');
    expect(lastClosed(() => false)).toBeNull();
  });
});
