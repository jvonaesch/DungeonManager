import { useWorkspace } from '../workspace/workspaceStore';
import { getExtension } from '../../systems/registry';

export const EXTENSION_VIEW_COMPONENT = 'extensionView';

export interface ExtensionViewParams {
  extensionId: string;
  viewId: string;
}

/**
 * Opens a view of an extension as a tab in the active tile, or brings its tab to the front when it is open already.
 * Returns false when the extension or view is not registered or there is no canvas. See docs/concepts/Extension UI.md
 */
export function openExtensionView(extensionId: string, viewId: string): boolean {
  const view = getExtension(extensionId)?.views?.find((v) => v.id === viewId);
  const api = useWorkspace.getState().api;
  if (!view || !api) return false;
  const open = api.panels.find((p) => p.id === `ext-${extensionId}-${viewId}`);
  if (open) {
    open.api.setActive();
    return true;
  }
  const group = api.activeGroup;
  api.addPanel<ExtensionViewParams>({
    id: `ext-${extensionId}-${viewId}`,
    component: EXTENSION_VIEW_COMPONENT,
    title: view.title,
    params: { extensionId, viewId },
    ...(group ? { position: { referenceGroup: group.id, direction: 'within' as const } } : {}),
  });
  return true;
}
