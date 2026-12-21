import type { IDockviewPanelProps } from 'dockview-react';
import { getExtension, useRegistryVersion } from '../../systems/registry';
import type { ExtensionViewParams } from './extensionUi';

/** The tab of an extension's view. If the extension is switched off or removed the tab says so. */
export function ExtensionViewPanel({ params }: IDockviewPanelProps<ExtensionViewParams>) {
  useRegistryVersion((s) => s.version);
  const View = getExtension(params.extensionId)?.views?.find((v) => v.id === params.viewId)?.component;
  if (!View) return <p className="text-muted extension-view__missing">This extension is not available.</p>;
  return (
    <div className="extension-view">
      <View />
    </div>
  );
}
