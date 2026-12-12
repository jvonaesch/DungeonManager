import type { Extension } from '@codemirror/state';
import { EditorView, keymap, type Command } from '@codemirror/view';
import { acceptCompletion } from '@codemirror/autocomplete';

/** Replaces the selection (or inserts at the cursor) with a tab character. */
export const insertTabChar: Command = (view) => {
  if (view.state.readOnly) return false;
  view.dispatch(view.state.replaceSelection('\t'), { scrollIntoView: true, userEvent: 'input' });
  return true;
};

/**
 * Tab inserts a tab character (and still picks the highlighted `[[` suggestion). Keyboard users can leave the editor:
 * pressing Esc and then Tab lets Tab move the focus as usual. Any other key ends that escape.
 */
export function tabKey(): Extension {
  let escaped = false;
  return [
    keymap.of([
      {
        key: 'Tab',
        run: (view) => {
          if (acceptCompletion(view)) return true;
          if (escaped) {
            escaped = false;
            return false;
          }
          return insertTabChar(view);
        },
      },
      {
        key: 'Escape',
        run: () => {
          escaped = true;
          return false;
        },
      },
    ]),
    EditorView.domEventHandlers({
      keydown: (e) => {
        if (e.key !== 'Tab' && e.key !== 'Escape' && !['Shift', 'Control', 'Alt', 'Meta'].includes(e.key))
          escaped = false;
        return false;
      },
      blur: () => {
        escaped = false;
        return false;
      },
    }),
  ];
}
