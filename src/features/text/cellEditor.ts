import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { EditorState } from '@codemirror/state';
import { EditorView, keymap, type KeyBinding } from '@codemirror/view';
import { asksTab, followLink, linkOf, type LinkActions } from './linkActions';
import { livePreview } from './livePreview';
import { markdownLanguage } from './markdownLanguage';
import { wikiCompletion } from './wikiCompletion';

/**
 * The editor of a table cell: a one-line CodeMirror with the same extensions as the text's editor (markdown
 * language, live preview, `[[` autocomplete), so formatting and links behave exactly as outside a table.
 * See docs/ui/Text View.md#Tables
 */
export function createCellEditor({
  parent,
  doc,
  actions,
  mainText,
  keys,
  onBlur,
}: {
  parent: HTMLElement;
  doc: string;
  actions: () => LinkActions;
  /** The text the cell belongs to (for `[[#` heading suggestions). */
  mainText: () => string;
  /** Keys of the table (Tab, Enter, Escape); `shift` is the Shift+key variant. */
  keys: KeyBinding[];
  onBlur: () => void;
}): EditorView {
  return new EditorView({
    parent,
    state: EditorState.create({
      doc,
      extensions: [
        history(),
        closeBrackets(),
        markdownLanguage,
        livePreview(() => actions()),
        autocompletion({ override: [wikiCompletion(actions, mainText)], icons: false }),
        keymap.of([
          // Tab picks the highlighted suggestion while the `[[` list is open, otherwise it moves to the next cell.
          { key: 'Tab', run: acceptCompletion },
          ...keys,
          ...closeBracketsKeymap,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorState.languageData.of(() => [{ closeBrackets: { brackets: ['['] } }]),
        // A cell is one line.
        EditorState.transactionFilter.of((tr) => (tr.newDoc.lines > 1 ? [] : tr)),
        EditorView.lineWrapping,
        EditorView.contentAttributes.of({ 'aria-label': 'Table cell' }),
        EditorView.domEventHandlers({
          blur: () => {
            onBlur();
            return false;
          },
          paste: (e, v) => {
            const text = e.clipboardData?.getData('text/plain');
            if (text == null || !/[\r\n]/.test(text)) return false;
            e.preventDefault();
            v.dispatch(v.state.replaceSelection(text.replace(/\s*[\r\n]+\s*/g, ' ')), { userEvent: 'input.paste' });
            return true;
          },
          // A link follows with Ctrl or Cmd (a plain click puts the cursor in the cell).
          mousedown: (e) => {
            const link = linkOf(e.target)?.link;
            if (!link || e.button !== 0 || !(e.ctrlKey || e.metaKey)) return false;
            e.preventDefault();
            followLink(link, actions(), asksTab(e));
            return true;
          },
        }),
      ],
    }),
  });
}
