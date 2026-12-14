import { afterEach, describe, expect, it } from 'vitest';
import { LIBRARY_COMPONENT, manageLibrary, useLibraryPicker, closeLibrary } from './libraryPicker';
import { useSettings, defaultSettings } from '../settings/settingsStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { useUi } from '../../app/uiStore';

function fakeApi() {
  const panels: { view: { contentComponent: string }; api: { setActive: () => void } }[] = [];
  let activated = 0;
  const api = {
    panels,
    activeGroup: { id: 'g1' },
    addPanel: (o: { component: string }) =>
      panels.push({ view: { contentComponent: o.component }, api: { setActive: () => activated++ } }),
  };
  return { api, activated: () => activated };
}

afterEach(() => {
  useSettings.setState(defaultSettings);
  useWorkspace.setState({ api: null });
  useUi.setState({ phone: false });
  closeLibrary();
});

describe('manageLibrary', () => {
  it('opens the tab by default and the dialog with the setting off', () => {
    const { api } = fakeApi();
    useWorkspace.setState({ api: api as never });
    manageLibrary();
    expect(useLibraryPicker.getState().mode).toBeNull();
    expect(api.panels).toHaveLength(1);
    useSettings.setState({ libraryAsTab: false });
    manageLibrary();
    expect(useLibraryPicker.getState().mode).toBe('manage');
    expect(api.panels).toHaveLength(1);
  });

  it('opens one library tab, then focuses it, with the setting on', () => {
    const { api, activated } = fakeApi();
    useWorkspace.setState({ api: api as never });
    useSettings.setState({ libraryAsTab: true });
    manageLibrary();
    manageLibrary();
    expect(useLibraryPicker.getState().mode).toBeNull();
    expect(api.panels.map((p) => p.view.contentComponent)).toEqual([LIBRARY_COMPONENT]);
    expect(activated()).toBe(1);
  });

  it('keeps the dialog on the phone', () => {
    const { api } = fakeApi();
    useWorkspace.setState({ api: api as never });
    useSettings.setState({ libraryAsTab: true });
    useUi.setState({ phone: true });
    manageLibrary();
    expect(useLibraryPicker.getState().mode).toBe('manage');
  });
});
