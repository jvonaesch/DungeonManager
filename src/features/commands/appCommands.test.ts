import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { listCommands, unregisterCommand } from './registry';
import { registerAppCommands, campaignItems, reopenClosed, closedPath } from './appCommands';
import { hasViewCommand, runViewCommand } from './viewCommands';
import { noteClosed, useRecents } from './recents';
import { useWorkspace } from '../workspace/workspaceStore';
import { libraryItems } from './libraryItems';
import { useFeatureLibrary } from '../library/featureLibrary';

const file = (path: string) => ({ kind: 'file' as const, name: path, path, lastModified: 0 });

beforeEach(() => {
  useRecents.setState({ recent: [], closed: [] });
  useCampaign.setState({ fs: null, tree: [file('a.json')], recent: [], nativeRecent: [], browserCopies: ['Copy'] });
});

afterEach(() => {
  for (const c of listCommands()) unregisterCommand(c.id);
  useWorkspace.setState({ api: null });
  document.body.innerHTML = '';
});

describe('app commands', () => {
  it('registers create, workspace, initiative and file commands, gated by their conditions', () => {
    registerAppCommands();
    const ids = listCommands().map((c) => c.id);
    // Without a campaign: nothing to create or export, and no initiative buttons.
    expect(ids).not.toContain('create.statSheet');
    expect(ids).not.toContain('initiative.next');
    expect(ids).not.toContain('file.export');
    expect(ids).toContain('dice.roll');
    useCampaign.setState({
      fs: { writable: true, name: 'x', readText: async () => Promise.reject(new Error('none')) } as never,
    });
    expect(listCommands().map((c) => c.id)).toEqual(expect.arrayContaining(['create.statSheet', 'create.initiative']));
  });

  it('presses the buttons of the focused tile', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<button data-command="next-turn">Next</button><button data-command="sort-initiative" disabled>Sort</button>';
    const next = vi.fn();
    root.querySelector('button')!.addEventListener('click', next);
    useWorkspace.setState({ api: { activeGroup: { element: root } } } as never);
    expect(hasViewCommand('next-turn')).toBe(true);
    expect(hasViewCommand('sort-initiative')).toBe(false);
    expect(runViewCommand('next-turn')).toBe(true);
    expect(next).toHaveBeenCalledOnce();
    expect(runViewCommand('missing')).toBe(false);
  });

  it('reopens the last closed tab in a new tab', () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile, api: { panels: [] } } as never);
    noteClosed('a.json');
    expect(closedPath()).toBe('a.json');
    expect(reopenClosed()).toBe(true);
    expect(openFile).toHaveBeenCalledWith('a.json', { newTab: true });
    expect(reopenClosed()).toBe(false);
  });

  it('lists the campaigns to switch to', () => {
    expect(campaignItems().map((i) => i.title)).toEqual(['Switch campaign: Copy', 'Switch campaign: Example campaign']);
  });
});

describe('library mode', () => {
  it('lists library entries of the campaign and this browser', () => {
    useFeatureLibrary.setState({ campaign: [{ name: 'Second Wind' }], global: [{ name: 'Sneak Attack' }] } as never);
    const items = libraryItems('wind');
    expect(items.map((i) => i.title)).toEqual(['Second Wind']);
    expect(items[0]!.detail).toBe('Feature · campaign library');
    expect(libraryItems('sneak')[0]!.detail).toBe('Feature · global library');
    useFeatureLibrary.setState({ campaign: [], global: [] });
  });
});
