import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DockviewApi } from 'dockview-react';
import { useSettings } from '../settings/settingsStore';
import {
  openInOtherTile,
  useWorkspace,
  wantsBackgroundTab,
  wantsNewTab,
  LAYOUT_FILE,
  type DocumentParams,
} from './workspaceStore';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useUi } from '../../app/uiStore';

/** A tiny stand-in for dockview: one group, panels in a list. Enough for the open/close logic. */
interface FakePanel {
  id: string;
  params: DocumentParams;
  group: { id: string };
  view: { contentComponent: string };
  api: { setActive: () => void; close: () => void };
}

function fakeApi() {
  const state = { panels: [] as FakePanel[], activePanel: undefined as FakePanel | undefined };
  const group = {
    id: 'g1',
    get panels() {
      return state.panels;
    },
    get activePanel() {
      return state.activePanel;
    },
  };
  const api = {
    get panels() {
      return state.panels;
    },
    get activePanel() {
      return state.activePanel;
    },
    activeGroup: group,
    groups: [group],
    onDidAddPanel: () => ({ dispose() {} }),
    onDidActivePanelChange: () => ({ dispose() {} }),
    onDidRemoveGroup: () => ({ dispose() {} }),
    getGroup: () => group,
    addPanel: ({
      id,
      component = 'document',
      params = { path: '' },
      position,
      inactive,
    }: {
      id: string;
      component?: string;
      params?: DocumentParams;
      position?: { index?: number };
      inactive?: boolean;
    }) => {
      const panel: FakePanel = {
        id,
        params,
        group,
        view: { contentComponent: component },
        api: {
          setActive: () => void (state.activePanel = panel),
          close: () => {
            state.panels = state.panels.filter((p) => p !== panel);
            if (state.activePanel === panel) state.activePanel = state.panels.at(-1);
          },
        },
      };
      state.panels.splice(position?.index ?? state.panels.length, 0, panel);
      if (!inactive) state.activePanel = panel;
    },
    clear: () => {
      state.panels = [];
      state.activePanel = undefined;
    },
    fromJSON: (layout: { panels: string[] }) => {
      api.clear();
      for (const path of layout.panels) api.addPanel({ id: `restored-${path}`, params: { path } });
    },
    toJSON: () => ({ panels: state.panels.map((p) => p.params.path) }),
    onDidLayoutChange: () => ({ dispose() {} }),
    onDidRemovePanel: () => ({ dispose() {} }),
  };
  return api;
}

let fs: MemoryFs;
let api: ReturnType<typeof fakeApi>;
const paths = () => api.panels.map((p) => p.params.path);

beforeEach(async () => {
  localStorage.clear();
  fs = new MemoryFs('Test', { 'a.json': '{}', 'b.json': '{}' });
  await useCampaign.getState().openFs(fs, 'folder');
  api = fakeApi();
  useWorkspace.getState().setApi(api as unknown as DockviewApi);
  useUi.setState({ phone: false, filesOpen: false });
});

describe('workspace in the phone layout', () => {
  it('keeps several tabs on the desktop when asked for new tabs', () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json', { newTab: true });
    expect(paths()).toEqual(['a.json', 'b.json']);
  });

  it('inserts a new tab directly right of the active tab', () => {
    const { openFile } = useWorkspace.getState();
    openFile('a.json');
    openFile('b.json', { newTab: true });
    openFile('c.json', { newTab: true });
    api.panels[0]!.api.setActive();
    openFile('d.json', { newTab: true });
    expect(paths()).toEqual(['a.json', 'd.json', 'b.json', 'c.json']);
    useWorkspace.getState().addBlankTab('g1');
    expect(paths()).toEqual(['a.json', 'd.json', '', 'b.json', 'c.json']);
  });

  it('opens a background tab right of the active tab without switching to it', () => {
    const { openFile } = useWorkspace.getState();
    openFile('a.json');
    openFile('z.json', { newTab: true });
    api.panels[0]!.api.setActive();
    openFile('b.json', { newTab: 'background' });
    openFile('c.json', { newTab: 'background' });
    expect(paths()).toEqual(['a.json', 'b.json', 'c.json', 'z.json']);
    expect(api.activePanel?.params.path).toBe('a.json');
    // A file that is open already stays where it is, unfocused.
    openFile('z.json', { newTab: 'background' });
    expect(api.activePanel?.params.path).toBe('a.json');
    expect(wantsBackgroundTab({ ctrlKey: true, shiftKey: false })).toBe(true);
    expect(wantsBackgroundTab({ ctrlKey: true, shiftKey: true })).toBe(false);
    expect(wantsBackgroundTab({ ctrlKey: false, shiftKey: false })).toBe(false);
  });

  it('replaces the active tab with the next file by default', () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json');
    expect(paths()).toEqual(['b.json']);
  });

  it('focuses a file that is already open instead of replacing the tab', () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json', { newTab: true });
    useWorkspace.getState().openFile('a.json');
    expect(paths()).toEqual(['a.json', 'b.json']);
    expect(api.activePanel?.params.path).toBe('a.json');
  });

  it('fills an empty tab from the + button', () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().addBlankTab();
    expect(api.panels).toHaveLength(2);
    useWorkspace.getState().openFile('b.json');
    expect(paths()).toEqual(['a.json', 'b.json']);
  });

  it('always reads Ctrl+Shift as a new tab, whatever the setting says', () => {
    const keys = { ctrlKey: true, shiftKey: true };
    useSettings.setState({ alwaysNewTab: false });
    expect(wantsNewTab(keys)).toBe(true);
    expect(wantsNewTab({ ctrlKey: false, metaKey: true, shiftKey: true })).toBe(true);
    expect(wantsNewTab({ ctrlKey: true, shiftKey: false })).toBe(false);
    expect(wantsNewTab({ ctrlKey: false, shiftKey: true })).toBe(false);
  });

  it('shows one tab at a time, closes the files popup and remembers the file', () => {
    useUi.setState({ phone: true, filesOpen: true });
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json', { direction: 'right' });
    expect(paths()).toEqual(['b.json']);
    expect(useUi.getState().filesOpen).toBe(false);
    expect(localStorage.getItem('dm-phone-file:folder:Test')).toBe('b.json');
  });

  it('reopens the remembered file instead of the desktop layout', async () => {
    useUi.setState({ phone: true });
    localStorage.setItem('dm-phone-file:folder:Test', 'a.json');
    await useWorkspace.getState().restoreLayout();
    expect(paths()).toEqual(['a.json']);
  });

  it('reopens the remembered extension view (even before its extension is registered) and forgets it once a file opens', async () => {
    useUi.setState({ phone: true });
    localStorage.setItem('dm-phone-view', JSON.stringify({ extensionId: 'bard', viewId: 'music', title: 'Music' }));
    await useWorkspace.getState().restoreLayout();
    expect(api.panels.map((p) => p.id)).toEqual(['ext-bard-music']);
    expect(api.panels[0].view.contentComponent).toBe('extensionView');
    useWorkspace.getState().openFile('a.json');
    expect(localStorage.getItem('dm-phone-view')).toBeNull();
  });

  it('keeps only the active tab when switching to the phone layout', () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json', { newTab: true });
    useUi.setState({ phone: true });
    useWorkspace.getState().keepActiveTab();
    expect(paths()).toEqual(['b.json']);
  });

  it('keeps the focused desktop tab as the phone tab and remembers it', async () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json', { newTab: true });
    api.panels[0].api.setActive();
    useUi.setState({ phone: true });
    await useWorkspace.getState().switchLayout();
    expect(paths()).toEqual(['a.json']);
    expect(localStorage.getItem('dm-phone-file:folder:Test')).toBe('a.json');
  });

  it('brings the stored desktop tiles back after the phone and focuses the phone file', async () => {
    useWorkspace.getState().openFile('a.json');
    useWorkspace.getState().openFile('b.json', { newTab: true });
    api.panels[0].api.setActive();
    useUi.setState({ phone: true });
    await useWorkspace.getState().switchLayout();
    expect(paths()).toEqual(['a.json']);
    useUi.setState({ phone: false });
    await useWorkspace.getState().switchLayout();
    expect(paths()).toEqual(['a.json', 'b.json']);
    expect(api.activePanel?.params.path).toBe('a.json');
  });

  it('adds the phone file as a tab when it is not in the stored desktop layout', async () => {
    await fs.writeText(LAYOUT_FILE, JSON.stringify({ version: 1, layout: { panels: ['a.json'] } }));
    useUi.setState({ phone: true });
    useWorkspace.getState().openFile('b.json');
    useUi.setState({ phone: false });
    await useWorkspace.getState().switchLayout();
    expect(paths()).toEqual(['a.json', 'b.json']);
    expect(api.activePanel?.params.path).toBe('b.json');
  });

  it('never overwrites the saved desktop layout', async () => {
    useUi.setState({ phone: true });
    useWorkspace.getState().openFile('a.json');
    await useWorkspace.getState().saveLayout();
    await expect(fs.readText(LAYOUT_FILE)).rejects.toThrow();
    useUi.setState({ phone: false });
    await useWorkspace.getState().saveLayout();
    expect((await fs.readText(LAYOUT_FILE)).text).toContain('a.json');
  });
});

describe('opening a file from a view in another tile', () => {
  const setup = (groups: string[]) => {
    const openFile = vi.fn();
    useWorkspace.setState({ api: { groups: groups.map((id) => ({ id })) } as unknown as DockviewApi, openFile });
    return openFile;
  };

  it('uses the most recently added other tile, never a new one', () => {
    const openFile = setup(['g1', 'g2', 'g3']);
    openInOtherTile('a.json', 'g1', false);
    expect(openFile).toHaveBeenCalledWith('a.json', { referenceGroup: 'g3', newTab: false });
  });

  it('falls back to its own tile when it is the only one', () => {
    const openFile = setup(['g1']);
    openInOtherTile('a.json', 'g1', true);
    expect(openFile).toHaveBeenCalledWith('a.json', { referenceGroup: 'g1', newTab: true });
  });
});
