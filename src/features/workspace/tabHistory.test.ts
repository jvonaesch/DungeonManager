import { beforeEach, describe, expect, it } from 'vitest';
import type { DockviewApi } from 'dockview-react';
import { canGo, goInHistory, resetHistory, trackHistory } from './tabHistory';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';

interface P {
  id: string;
  params: { path?: string };
  group: G;
  api: { close: () => void; setActive: () => void };
}
interface G {
  id: string;
  panels: P[];
  activePanel?: P;
}

/** A stand-in for dockview with one tile: panels, events and the addPanel/close calls the history uses. */
function fake() {
  const group: G = { id: 'g1', panels: [] };
  const listeners = {
    add: [] as ((p: P) => void)[],
    remove: [] as ((p: P) => void)[],
    active: [] as ((e: { panel?: P }) => void)[],
  };
  const api = {
    groups: [group],
    getGroup: (id: string) => (id === group.id ? group : undefined),
    onDidAddPanel: (f: (p: P) => void) => (listeners.add.push(f), { dispose() {} }),
    onDidRemovePanel: (f: (p: P) => void) => (listeners.remove.push(f), { dispose() {} }),
    onDidActivePanelChange: (f: (e: { panel?: P }) => void) => (listeners.active.push(f), { dispose() {} }),
    onDidRemoveGroup: () => ({ dispose() {} }),
    addPanel: ({
      id,
      params = {},
      position,
    }: {
      id: string;
      params?: { path?: string };
      position?: { index?: number };
    }) => {
      const panel: P = {
        id,
        params,
        group,
        api: {
          close: () => {
            group.panels = group.panels.filter((p) => p !== panel);
            if (group.activePanel === panel) group.activePanel = group.panels.at(-1);
            listeners.remove.forEach((f) => f(panel));
          },
          setActive: () => {
            group.activePanel = panel;
            listeners.active.forEach((f) => f({ panel }));
          },
        },
      };
      group.panels.splice(position?.index ?? group.panels.length, 0, panel);
      group.activePanel = panel;
      listeners.add.forEach((f) => f(panel));
      listeners.active.forEach((f) => f({ panel }));
      return panel;
    },
  };
  const open = (path: string, replace = false) => {
    const old = group.activePanel;
    api.addPanel({ id: `p-${path}-${Math.random()}`, params: { path } });
    if (replace) old?.api.close();
  };
  const paths = () => group.panels.map((p) => p.params.path ?? null);
  return { api: api as unknown as DockviewApi, group, open, paths };
}

const tick = () => Promise.resolve();

beforeEach(async () => {
  await useCampaign.getState().openFs(new MemoryFs('T', { 'a.md': '', 'b.md': '', 'c.md': '' }), 'folder');
});

describe('tab history', () => {
  it('starts with nothing to go back or forward to', () => {
    const t = fake();
    t.open('a.md');
    resetHistory(t.api);
    expect(canGo('g1', 'back')).toBe(false);
    expect(canGo('g1', 'forward')).toBe(false);
  });

  it('goes back and forward over opened and replaced tabs', async () => {
    const t = fake();
    resetHistory(null); // a new tile: its first tab is the starting point
    trackHistory(t.api);
    t.open('a.md');
    await tick();
    t.open('b.md', true); // replaces a
    await tick();
    t.open('c.md'); // new tab
    await tick();
    expect(t.paths()).toEqual(['b.md', 'c.md']);
    goInHistory(t.api, 'g1', 'back');
    expect(t.paths()).toEqual(['b.md']);
    goInHistory(t.api, 'g1', 'back');
    expect(t.paths()).toEqual(['a.md']);
    expect(canGo('g1', 'back')).toBe(false);
    goInHistory(t.api, 'g1', 'forward');
    goInHistory(t.api, 'g1', 'forward');
    expect(t.paths()).toEqual(['b.md', 'c.md']);
    expect(canGo('g1', 'forward')).toBe(false);
  });

  it('brings back a closed tab and drops the forward steps after a new action', async () => {
    const t = fake();
    resetHistory(t.api);
    trackHistory(t.api);
    t.open('a.md');
    t.open('b.md');
    await tick();
    t.group.panels[1]!.api.close();
    await tick();
    expect(t.paths()).toEqual(['a.md']);
    goInHistory(t.api, 'g1', 'back');
    expect(t.paths()).toEqual(['a.md', 'b.md']);
    expect(t.group.activePanel?.params.path).toBe('b.md');
    goInHistory(t.api, 'g1', 'back');
    t.open('c.md');
    await tick();
    expect(canGo('g1', 'forward')).toBe(false);
  });

  it('selects the tab that was active before the action, and the one after it on forward', async () => {
    const t = fake();
    resetHistory(null);
    trackHistory(t.api);
    t.open('a.md');
    t.open('b.md');
    await tick();
    t.group.panels[0]!.api.setActive(); // a is selected, then a new tab opens right of it
    t.open('c.md');
    t.group.panels.splice(2, 0, t.group.panels.pop()!); // dockview would have inserted it at index 1; order is irrelevant here
    await tick();
    goInHistory(t.api, 'g1', 'back');
    expect(t.paths()).toEqual(['a.md', 'b.md']);
    expect(t.group.activePanel?.params.path).toBe('a.md');
    goInHistory(t.api, 'g1', 'forward');
    expect(t.group.activePanel?.params.path).toBe('c.md');
  });

  it('skips files that were deleted in the meantime', async () => {
    const t = fake();
    resetHistory(t.api);
    trackHistory(t.api);
    t.open('a.md');
    await tick();
    t.open('b.md', true);
    await tick();
    t.open('gone.md', true);
    await tick();
    useCampaign.setState({ tree: useCampaign.getState().tree.filter((n) => n.name !== 'a.md') });
    goInHistory(t.api, 'g1', 'back');
    goInHistory(t.api, 'g1', 'back');
    expect(t.paths()).toEqual([]);
  });
});
