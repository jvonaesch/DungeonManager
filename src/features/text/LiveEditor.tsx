import { useEffect, useRef, type MouseEvent } from 'react';
import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { markdownPairing } from './pairing';
import { markdownLanguage } from './markdownLanguage';
import { Annotation, EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { asksTab, followLink, linkOf, type LinkActions } from './linkActions';
import { cursorInElement, frontMatterEnd, livePreview, refreshLive } from './livePreview';
import { hiddenFrontMatter } from './hiddenFrontMatter';
import { tableExtensions, widgetContext } from './tableField';
import { wikiCompletion } from './wikiCompletion';
import { calloutFolding, initialFolds } from './calloutFold';
import { continueListCommand } from './listKeys';
import { tabKey } from './tabKey';
import { insertTableChange } from './tableEdit';
import { focusTableCell } from './editorWidgets';
import { openMenu } from '../../app/menu/menuStore';
import { minimalChange } from './minimalChange';
import { headingsOf, parseMarkdown, sameHeading } from './markdown';
import { useTextUi } from './textUi';
import { parseRollCode } from '../dice/rollCode';
import { useRoller } from '../dice/rollerStore';

/**
 * The markdown editor of the Text view: CodeMirror 6 with a live preview (`livePreview.ts`), `[[` autocomplete of
 * the campaign's files and the same links as the rendered text. The file stays plain markdown; the editor only
 * draws it. Loaded on demand (the Text view lazy-loads this module), see docs/ui/Text View.md#Live editing
 */

/** The context menu of the text: a markdown table (and the clipboard, which it replaces); Shift keeps the browser's. */
function openTextMenu(
  e: { shiftKey: boolean; clientX: number; clientY: number; preventDefault(): void },
  v: EditorView,
): boolean {
  if (e.shiftKey) return false;
  e.preventDefault();
  const pos = v.posAtCoords({ x: e.clientX, y: e.clientY }, false);
  const sel = v.state.selection.main;
  const clip = navigator.clipboard;
  openMenu(
    { x: e.clientX, y: e.clientY },
    [
      {
        label: 'Insert table',
        icon: 'table',
        onSelect: () => {
          const c = insertTableChange(v.state.doc.toString(), pos);
          v.dispatch({
            changes: { from: c.from, to: c.to, insert: c.insert },
            selection: { anchor: c.cursor },
            scrollIntoView: true,
          });
          // The table is drawn (the cursor is below it): start in its first header cell.
          focusTableCell(v, c.tableFrom, -1, 0);
        },
      },
      'separator',
      {
        label: 'Cut',
        icon: 'scissors',
        disabled: sel.empty,
        onSelect: () => {
          void clip?.writeText(v.state.sliceDoc(sel.from, sel.to));
          v.dispatch({ changes: sel, selection: { anchor: sel.from } });
          v.focus();
        },
      },
      {
        label: 'Copy',
        icon: 'copy',
        disabled: sel.empty,
        onSelect: () => {
          void clip?.writeText(v.state.sliceDoc(sel.from, sel.to));
          v.focus();
        },
      },
      {
        label: 'Paste',
        icon: 'paste',
        onSelect: () => {
          void clip?.readText().then((t) => {
            v.dispatch(v.state.replaceSelection(t));
            v.focus();
          });
        },
      },
    ],
    'Text actions',
  );
  return true;
}

/** Marks a change that came from the `text` prop, so it is not reported back as an edit. */
const external = Annotation.define<boolean>();

export default function LiveEditor({
  path,
  text,
  actions,
  onChange,
  onBlur,
  label,
  placeholder: hint = '',
  hideFrontMatter = false,
}: {
  /** Accessible name of the editor; defaults to the text of the file. */
  label?: string;
  placeholder?: string;
  path: string;
  text: string;
  actions: LinkActions;
  onChange: (text: string) => void;
  onBlur?: () => void;
  /** The front matter is hidden by the page (CSS); the cursor starts below it. */
  hideFrontMatter?: boolean;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  // The latest props, read by the editor's callbacks.
  const latest = useRef({ actions, onChange, onBlur, text });
  useEffect(() => {
    latest.current = { actions, onChange, onBlur, text };
  });

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: latest.current.text,
        extensions: [
          history(),
          ...(hideFrontMatter ? hiddenFrontMatter(external) : []),
          closeBrackets(),
          markdownLanguage,
          calloutFolding,
          widgetContext.of(() => latest.current.actions),
          tableExtensions,
          livePreview(() => latest.current.actions),
          autocompletion({ override: [wikiCompletion(() => latest.current.actions)], icons: false }),
          // Tab picks the highlighted suggestion of the `[[` list, otherwise it inserts a tab character (Esc, Tab leaves).
          tabKey(),
          keymap.of([
            { key: 'Enter', run: continueListCommand },
            ...closeBracketsKeymap,
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          markdownPairing,
          ...(hint ? [placeholder(hint)] : []),
          EditorView.lineWrapping,
          EditorView.contentAttributes.of({
            'aria-label': label ?? `Text of ${path}`,
            spellcheck: 'true',
            // Phones: sentence capitals, autocorrect and a plain Enter key (the text is prose).
            autocapitalize: 'sentences',
            autocorrect: 'on',
            enterkeyhint: 'enter',
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((tr) => tr.annotation(external)))
              latest.current.onChange(u.state.doc.toString());
          }),
          EditorView.domEventHandlers({
            blur: () => latest.current.onBlur?.(),
            // The context menu offers a markdown table (and the clipboard, which it replaces); Shift keeps the browser's.
            contextmenu: (e, v) => {
              if (e.shiftKey) return false;
              e.preventDefault();
              const pos = v.posAtCoords({ x: e.clientX, y: e.clientY }) ?? v.state.selection.main.head;
              const sel = v.state.selection.main;
              const clip = navigator.clipboard;
              openMenu(
                { x: e.clientX, y: e.clientY },
                [
                  {
                    label: 'Insert table',
                    icon: 'grid',
                    onSelect: () => {
                      const c = insertTableChange(v.state.doc.toString(), pos);
                      v.dispatch({
                        changes: { from: c.from, to: c.to, insert: c.insert },
                        selection: { anchor: c.cursor },
                        scrollIntoView: true,
                      });
                      // The table is drawn (the cursor is below it): start in its first header cell.
                      focusTableCell(v, c.tableFrom, -1, 0);
                    },
                  },
                  'separator',
                  {
                    label: 'Cut',
                    icon: 'scissors',
                    disabled: sel.empty,
                    onSelect: () => {
                      void clip?.writeText(v.state.sliceDoc(sel.from, sel.to));
                      v.dispatch({ changes: sel, selection: { anchor: sel.from } });
                      v.focus();
                    },
                  },
                  {
                    label: 'Copy',
                    icon: 'copy',
                    disabled: sel.empty,
                    onSelect: () => {
                      void clip?.writeText(v.state.sliceDoc(sel.from, sel.to));
                      v.focus();
                    },
                  },
                  {
                    label: 'Paste',
                    icon: 'paste',
                    onSelect: () => {
                      void clip?.readText().then((t) => {
                        v.dispatch(v.state.replaceSelection(t));
                        v.focus();
                      });
                    },
                  },
                ],
                'Text actions',
              );
              return true;
            },
            // A link the cursor is not in opens at once (also by touch); in the link being edited it takes Ctrl or Cmd.
            mousedown: (e, v) => {
              const rollEl = (e.target as Element | null)?.closest?.<HTMLElement>('[data-roll]');
              if (rollEl && e.button === 0) {
                const roll = parseRollCode(`dice: ${rollEl.dataset.roll} | ${rollEl.dataset.rollLabel ?? ''}`);
                const onCursorLine = cursorInElement(v, v.posAtDOM(rollEl));
                if (roll && (!onCursorLine || e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  useRoller.getState().openRoller(roll.dice, roll.label);
                  return true;
                }
              }
              const hit = linkOf(e.target);
              if (!hit || e.button !== 0) return false;
              const pos = v.posAtDOM(hit.el);
              const onCursorLine = cursorInElement(v, pos);
              if (onCursorLine && !(e.ctrlKey || e.metaKey)) return false;
              e.preventDefault();
              followLink(hit.link, latest.current.actions, asksTab(e));
              return true;
            },
          }),
        ],
      }),
    });
    editor.dispatch({ effects: initialFolds(editor.state) });
    // Hidden front matter must not hold the cursor: start in the first line below it.
    const fmEnd = hideFrontMatter ? frontMatterEnd(editor.state.doc) : 0;
    if (fmEnd) {
      // A note that is only front matter gets the line the cursor lives in (the front matter has no line after it).
      if (editor.state.doc.length === fmEnd) editor.dispatch({ changes: { from: fmEnd, insert: '\n' } });
      editor.dispatch({ selection: { anchor: fmEnd + 1 } });
    }
    // The on-screen keyboard shrinks the visual viewport without resizing the page: keep the cursor above it.
    const viewport = window.visualViewport;
    const keepCursorVisible = () => {
      if (editor.hasFocus)
        editor.dispatch({
          effects: EditorView.scrollIntoView(editor.state.selection.main.head, { y: 'nearest', yMargin: 48 }),
        });
    };
    viewport?.addEventListener('resize', keepCursorVisible);
    view.current = editor;
    return () => {
      viewport?.removeEventListener('resize', keepCursorVisible);
      editor.destroy();
      view.current = null;
    };
    // The editor is created once per file; props are read through `latest`.
  }, [path, label, hint, hideFrontMatter]);

  // Changes from outside (undo of the tab, the file reloaded from disk).
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    if (current !== text) v.dispatch({ changes: minimalChange(current, text), annotations: external.of(true) });
  }, [text]);

  // New or removed files change which `[[links]]` are missing.
  useEffect(() => {
    view.current?.dispatch({ effects: refreshLive.of(null) });
  }, [actions.files, path]);

  // Scroll to the heading a link asked for.
  const anchor = useTextUi((s) => s.anchor);
  useEffect(() => {
    const v = view.current;
    if (!v || !anchor || anchor.path !== path) return;
    const heading = headingsOf(parseMarkdown(v.state.doc.toString())).find((h) => sameHeading(h.text, anchor.heading));
    if (heading) {
      for (let n = 1; n <= v.state.doc.lines; n++) {
        const line = v.state.doc.line(n);
        const m = /^ {0,3}#{1,6}\s+(.*?)\s*#*\s*$/.exec(line.text);
        if (m && sameHeading(m[1].replace(/[*_`=~[\]]/g, ''), heading.text)) {
          v.dispatch({ effects: EditorView.scrollIntoView(line.from, { y: 'start' }) });
          break;
        }
      }
    }
    useTextUi.getState().clear();
  }, [anchor, path]);

  // The whole area focuses the editor: a click on the padding puts the cursor at the nearest text position,
  // below the last line at the end.
  const focusEnd = (e: MouseEvent<HTMLDivElement>) => {
    const v = view.current;
    if (!v || e.button !== 0) return;
    const t = e.target;
    if (t instanceof Element && t.closest('.cm-content')) return;
    e.preventDefault();
    v.focus();
    const pos = v.posAtCoords({ x: e.clientX, y: e.clientY }, false);
    v.dispatch({ selection: { anchor: pos ?? v.state.doc.length }, scrollIntoView: true });
  };

  // The padding and the empty area below the text are part of the editor: right-click opens the same menu.
  const menuOutside = (e: MouseEvent<HTMLDivElement>) => {
    const v = view.current;
    if (!v || (e.target instanceof Element && e.target.closest('.cm-content'))) return;
    openTextMenu(e, v);
  };

  return <div className="text__editor" ref={host} onMouseDown={focusEnd} onContextMenu={menuOutside} />;
}
