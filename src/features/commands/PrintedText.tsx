import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { Rendered } from '../text/TextView';
import { useLinkActions } from '../text/linkActions';
import { displayName } from '../campaign/fs/paths';

/** A text file as it reads in view mode: its name and the rendered markdown, nothing to edit. */
function PrintedText({ path, text }: { path: string; text: string }) {
  const actions = useLinkActions(path, false);
  return (
    <div className="text">
      <h1 className="text__title">{displayName(path)}</h1>
      <Rendered path={path} text={text} actions={actions} scroll={false} />
    </div>
  );
}

/**
 * Renders a text file into `container` right away (the live editor only draws the lines near the visible part, so
 * its tab cannot simply be copied). Returns the function that removes it again.
 */
export function renderTextForPrint(container: HTMLElement, path: string, text: string): () => void {
  const root = createRoot(container);
  flushSync(() => root.render(<PrintedText path={path} text={text} />));
  return () => root.unmount();
}
