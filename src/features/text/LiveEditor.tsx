import { useEffect, useRef, type MouseEvent } from 'react';
import { autocompletion, closeBrackets, closeBracketsKeymap } from '@codemirror/autocomplete';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { defineLanguageFacet, Language } from '@codemirror/language';
import { GFM, parser as markdownParser } from '@lezer/markdown';
import { Annotation, EditorState } from '@codemirror/state';
import { EditorView, keymap, placeholder } from '@codemirror/view';
import { asksNewTab, followLink, type EditorLink, type LinkActions } from './linkActions';
import { livePreview, refreshLive } from './livePreview';
import { tableField, widgetContext } from './tableField';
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

/** Markdown with tables, strikethrough and task lists. Not `@codemirror/lang-markdown`: it drags in the HTML, CSS and JavaScript languages (about 350 kB) for code blocks we do not highlight. */
const markdownLanguage = new Language(defineLanguageFacet(), markdownParser.configure(GFM), [], 'markdown');

/** Marks a change that came from the `text` prop, so it is not reported back as an edit. */
const external = Annotation.define<boolean>();

function linkOf(target: EventTarget | null): { el: HTMLElement; link: EditorLink } | null {
  const el = target instanceof Element ? target.closest<HTMLElement>('[data-link-kind]') : null;
  if (!el) return null;
  return {
    el,
    link: {
      kind: el.dataset.linkKind === 'wiki' ? 'wiki' : 'markdown',
      target: el.dataset.linkTarget ?? '',
      heading: el.dataset.linkHeading ?? '',
    },
  };
}

export default function LiveEditor({
  path,
  text,
  actions,
  onChange,
  onBlur,
  label,
  placeholder: hint = '',
}: {
  /** Accessible name of the editor; defaults to the text of the file. */
  label?: string;
  placeholder?: string;
  path: string;
  text: string;
  actions: LinkActions;
  onChange: (text: string) => void;
  onBlur?: () => void;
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
          closeBrackets(),
          markdownLanguage,
          calloutFolding,
          widgetContext.of(() => latest.current.actions),
          tableField,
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
          EditorState.languageData.of(() => [{ closeBrackets: { brackets: ['['] } }]),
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
                    disabled: sel.empty,
                    onSelect: () => {
                      void clip?.writeText(v.state.sliceDoc(sel.from, sel.to));
                      v.dispatch({ changes: sel, selection: { anchor: sel.from } });
                      v.focus();
                    },
                  },
                  {
                    label: 'Copy',
                    disabled: sel.empty,
                    onSelect: () => {
                      void clip?.writeText(v.state.sliceDoc(sel.from, sel.to));
                      v.focus();
                    },
                  },
                  {
                    label: 'Paste',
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
            // A link on a line the cursor is not on opens at once (also by touch); on the cursor's line it takes Ctrl or Cmd.
            mousedown: (e, v) => {
              const rollEl = (e.target as Element | null)?.closest?.<HTMLElement>('[data-roll]');
              if (rollEl && e.button === 0) {
                const roll = parseRollCode(`dice: ${rollEl.dataset.roll} | ${rollEl.dataset.rollLabel ?? ''}`);
                const lineNo = v.state.doc.lineAt(v.posAtDOM(rollEl)).number;
                const onCursorLine =
                  v.hasFocus && v.state.selection.ranges.some((r) => v.state.doc.lineAt(r.head).number === lineNo);
                if (roll && (!onCursorLine || e.ctrlKey || e.metaKey)) {
                  e.preventDefault();
                  useRoller.getState().openRoller(roll.dice, roll.label);
                  return true;
                }
              }
              const hit = linkOf(e.target);
              if (!hit || e.button !== 0) return false;
              const pos = v.posAtDOM(hit.el);
              const lineNo = v.state.doc.lineAt(pos).number;
              const onCursorLine =
                v.hasFocus && v.state.selection.ranges.some((r) => v.state.doc.lineAt(r.head).number === lineNo);
              if (onCursorLine && !(e.ctrlKey || e.metaKey)) return false;
              e.preventDefault();
              followLink(hit.link, latest.current.actions, asksNewTab(e));
              return true;
            },
          }),
        ],
      }),
    });
    editor.dispatch({ effects: initialFolds(editor.state) });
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
  }, [path, label, hint]);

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

  return <div className="text__editor" ref={host} onMouseDown={focusEnd} />;
}
