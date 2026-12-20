import { useUi } from '../../app/uiStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { useSettings } from './settingsStore';

export const SETTINGS_COMPONENT = 'settings';

/**
 * Opens the settings: as a tab in the active tile with the setting `settingsAsTab` (not on the phone, and only while
 * a canvas is there), else as the dialog. A settings tab that is already open is brought to the front.
 * See docs/ui/Settings.md
 */
export function openSettings(): void {
  const { api } = useWorkspace.getState();
  if (useSettings.getState().settingsAsTab && api && !useUi.getState().phone) {
    const open = api.panels.find((p) => p.view.contentComponent === SETTINGS_COMPONENT);
    if (open) open.api.setActive();
    else {
      const group = api.activeGroup;
      api.addPanel({
        id: 'settings',
        component: SETTINGS_COMPONENT,
        title: 'Settings',
        ...(group ? { position: { referenceGroup: group.id, direction: 'within' as const } } : {}),
      });
    }
    return;
  }
  useUi.getState().setSettingsOpen(true);
}
