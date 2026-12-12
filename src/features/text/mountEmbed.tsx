import type { TabOpen } from '../workspace/workspaceStore';
import { createRoot } from 'react-dom/client';
import { EmbedPreview } from './EmbedPreview';
import { RollButton } from './RollButton';
import type { EmbedTarget } from './embeds';

/** Mounts the tile into `host` (a widget of the live editor); the returned function unmounts it. */
export function mountEmbed(
  host: HTMLElement,
  target: EmbedTarget,
  open: (target: EmbedTarget, newTab: TabOpen) => void,
): () => void {
  host.classList.add('embed');
  const root = createRoot(host);
  root.render(<EmbedPreview target={target} open={open} />);
  return () => setTimeout(() => root.unmount());
}

/** Mounts a roll button into `host` (a widget of the live editor); the returned function unmounts it. */
export function mountRoll(host: HTMLElement, node: Parameters<typeof RollButton>[0]['node']): () => void {
  const root = createRoot(host);
  root.render(<RollButton node={node} />);
  return () => setTimeout(() => root.unmount());
}
