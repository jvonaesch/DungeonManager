import { useWorkspace } from '../workspace/workspaceStore';
import { getExtension } from '../../systems/registry';
import { useUi } from '../../app/uiStore';
import { EXTENSION_VIEW_COMPONENT, rememberPhoneView, type ExtensionViewParams } from './phoneView';

export { EXTENSION_VIEW_COMPONENT, type ExtensionViewParams };

/**
 * Opens a view of an extension as a tab in the active tile, or brings its tab to the front when it is open already.
 * With `newWindow` (Ctrl+Shift on the toolbar button) it opens one more tab of the view in a tile to the right of the
 * active one, so two of them can be side by side (to drag between them); the extension's own state is shared.
 * On the phone (one tab) the view replaces what is on screen and is remembered for the next start.
 * Returns false when the extension or view is not registered or there is no canvas. See docs/concepts/Extension UI.md
 */
export function openExtensionView(extensionId: string, viewId: string, options: { newWindow?: boolean } = {}): boolean {
  const view = getExtension(extensionId)?.views?.find((v) => v.id === viewId);
  const workspace = useWorkspace.getState();
  const api = workspace.api;
  if (!view || !api) return false;
  const phone = useUi.getState().phone;
  const open = api.panels.find(
    (p) =>
      p.view.contentComponent === EXTENSION_VIEW_COMPONENT &&
      (p.params as Partial<ExtensionViewParams> | undefined)?.extensionId === extensionId &&
      (p.params as Partial<ExtensionViewParams> | undefined)?.viewId === viewId,
  );
  if (open && (phone || !options.newWindow)) {
    open.api.setActive();
  } else {
    const group = api.activeGroup;
    const id = `ext-${extensionId}-${viewId}${open ? `-${Date.now().toString(36)}` : ''}`;
    api.addPanel<ExtensionViewParams>({
      id,
      component: EXTENSION_VIEW_COMPONENT,
      title: view.title,
      params: { extensionId, viewId },
      ...(group
        ? { position: { referenceGroup: group.id, direction: open ? ('right' as const) : ('within' as const) } }
        : {}),
    });
  }
  if (phone) {
    rememberPhoneView({ extensionId, viewId, title: view.title });
    useUi.getState().setFilesOpen(false);
    workspace.keepActiveTab();
  }
  return true;
}
