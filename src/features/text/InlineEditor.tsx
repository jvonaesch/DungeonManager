import { useEffect, useRef, type MouseEvent } from 'react';
import { acceptCompletion, autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { Annotation, EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { markdownPairing } from './pairing';
import { markdownLanguage } from './markdownLanguage';
import { asksTab, followLink, linkOf, type LinkActions } from './linkActions';
import { cursorInElement, livePreview, refreshLive } from './livePreview';
import { wikiCompletion } from './wikiCompletion';
import { minimalChange } from './minimalChange';

/**
 * The one-line markdown editor of short fields (names, notes of a row): the live preview of the Text view, reduced to
 * bold, italic, strikethrough, highlights, inline code and links, with the symbols hidden while the cursor is not in
 * the element. No headings, lists, tables, pictures or roll buttons, and no line breaks. Lazy-loaded by `InlineField`.
 * See docs/ui/Markdown Fields.md#Inline fields
 */

const external = Annotation.define<boolean>();

/** What `InlineField` needs to focus the editor, like an input. */
export interface FocusHandle {
  focus: () => void;
}

export default function InlineEditor({
  path,
  text,
  actions,
  onChange,
  onCommit,
  onEnter,
  onEscape,
  label,
  placeholder: hint = '',
  focusRef,
  commitOnBlur = true,
  wrap = false,
}: {
  path: string;
  text: string;
  actions: LinkActions;
  onChange: (text: string) => void;
  /** Enter pressed or the field left, with its text. */
  onCommit?: (text: string) => void;
  /** Enter pressed: instead of `onCommit` when given (blur still commits), e.g. to add the next row of a list. */
  onEnter?: (text: string) => void;
  /** Escape pressed. */
  onEscape?: () => void;
  label: string;
  placeholder?: string;
  focusRef?: (handle: FocusHandle | null) => void;
  /** Whether leaving the field also commits (default); an "add" field commits on Enter only. */
  commitOnBlur?: boolean;
  /** Long text wraps onto more lines (still one paragraph) instead of scrolling sideways. */
  wrap?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ actions, onChange, onCommit, onEnter, onEscape, text, focusRef, commitOnBlur });
  useEffect(() => {
    latest.current = { actions, onChange, onCommit, onEnter, onEscape, text, focusRef, commitOnBlur };
  });

  useEffect(() => {
    if (!host.current) return;
    // Destroying the editor blurs it; that is no "field left" (React's StrictMode remounts it in development,
    // which used to end a rename right after it started).
    let alive = true;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: latest.current.text.replace(/\n/g, ' '),
        extensions: [
          history(),
          ...(wrap ? [EditorView.lineWrapping] : []),
          closeBrackets(),
          markdownLanguage,
          livePreview(() => latest.current.actions, { inline: true }),
          autocompletion({ override: [wikiCompletion(() => latest.current.actions)], icons: false }),
          keymap.of([
            // Tab picks the highlighted suggestion while the `[[` list is open, otherwise it moves to the next field.
            { key: 'Tab', run: acceptCompletion },
            {
              key: 'Enter',
              run: (v) => {
                const { onEnter: enter, onCommit: commit } = latest.current;
                (enter ?? commit)?.(v.state.doc.toString());
                return true;
              },
            },
            {
              key: 'Escape',
              run: () => {
                if (!latest.current.onEscape) return false;
                latest.current.onEscape();
                return true;
              },
            },
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          markdownPairing,
          // One line: pasted line breaks become spaces.
          EditorState.transactionFilter.of((tr) => {
            if (!tr.docChanged || !tr.newDoc.toString().includes('\n')) return tr;
            // Each line break becomes a space, in place (same length, so the cursor stays where it is).
            const text = tr.newDoc.toString();
            const changes = [...text.matchAll(/\n/g)].map((m) => ({ from: m.index, to: m.index + 1, insert: ' ' }));
            return [tr, { changes, sequential: true }];
          }),
          ...(hint ? [placeholder(hint)] : []),
          EditorView.contentAttributes.of({ 'aria-label': label, spellcheck: 'true', enterkeyhint: 'done' }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((tr) => tr.annotation(external)))
              latest.current.onChange(u.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            blur: (_e, v) => {
              if (alive && latest.current.commitOnBlur) latest.current.onCommit?.(v.state.doc.toString());
            },
            mousedown: (e, v) => {
              const hit = linkOf(e.target);
              if (!hit || e.button !== 0) return false;
              const onCursor = cursorInElement(v, v.posAtDOM(hit.el));
              if (onCursor && !(e.ctrlKey || e.metaKey)) return false;
              e.preventDefault();
              followLink(hit.link, latest.current.actions, asksTab(e));
              return true;
            },
          }),
        ],
      }),
    });
    view.current = editor;
    latest.current.focusRef?.({ focus: () => editor.focus() });
    return () => {
      alive = false;
      latest.current.focusRef?.(null);
      editor.destroy();
      view.current = null;
    };
    // Created once; props are read through `latest`.
  }, [path, label, hint]);

  // Changes from outside (undo, the file reloaded).
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    const next = text.replace(/\n/g, ' ');
    if (current !== next) v.dispatch({ changes: minimalChange(current, next), annotations: external.of(true) });
  }, [text]);

  useEffect(() => {
    view.current?.dispatch({ effects: refreshLive.of(null) });
  }, [actions.files, path]);

  // A click on the field's padding puts the cursor at the end.
  const focusEnd = (e: MouseEvent<HTMLDivElement>) => {
    const v = view.current;
    if (!v || e.button !== 0) return;
    if (e.target instanceof Element && e.target.closest('.cm-content')) return;
    e.preventDefault();
    v.focus();
    v.dispatch({ selection: { anchor: v.state.doc.length } });
  };

  return <div className="text__editor inline-editor" ref={host} onMouseDown={focusEnd} />;
}
