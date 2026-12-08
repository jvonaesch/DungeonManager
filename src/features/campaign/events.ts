/** Notifies open tabs and documents when files are moved or deleted. See docs/concepts/Campaign Vault.md */
export type PathEvent = { type: 'moved'; from: string; to: string } | { type: 'removed'; path: string };

type Listener = (event: PathEvent) => void;
const listeners = new Set<Listener>();

export function onPathEvent(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function emitPathEvent(event: PathEvent): void {
  listeners.forEach((l) => l(event));
}
