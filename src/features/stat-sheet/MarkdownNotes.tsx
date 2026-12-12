import { lazy, Suspense } from 'react';
import { useLinkActions } from '../text/linkActions';
import { Rendered } from '../text/TextView';
import '../../styles/text.css';

// CodeMirror is loaded when the first sheet is edited, not with the app (like the Text view).
const LiveEditor = lazy(() => import('../text/LiveEditor'));

/**
 * The notes of a sheet: markdown, stored as a string in the JSON. Edit mode shows the live-preview editor of the
 * Text view (`[[` links, callouts, lists), view mode the rendered text. Plain text is valid markdown, so notes written
 * before stay as they are. See docs/ui/Stat Sheet View.md#Notes
 */
export function MarkdownNotes({
  path,
  value,
  editable,
  onChange,
}: {
  path: string;
  value: string;
  editable: boolean;
  onChange: (value: string) => void;
}) {
  const actions = useLinkActions(path, editable);
  if (!editable) return value ? <Rendered path={path} text={value} actions={actions} /> : null;
  return (
    <Suspense fallback={<div className="text__editor text__editor--loading" aria-busy="true" />}>
      <LiveEditor
        path={path}
        text={value}
        actions={actions}
        onChange={onChange}
        label="Notes"
        placeholder="Notes (markdown). Link files with [[Name]]."
      />
    </Suspense>
  );
}
