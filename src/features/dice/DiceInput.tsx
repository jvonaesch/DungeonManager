import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { Annotation, EditorState, type Range } from '@codemirror/state';
import {
  Decoration,
  EditorView,
  keymap,
  placeholder,
  ViewPlugin,
  WidgetType,
  type DecorationSet,
} from '@codemirror/view';
import type { ViewUpdate } from '@codemirror/view';
import { minimalChange } from '../text/minimalChange';

/**
 * The text input of the dice roller (experimental): the notation is typed like markdown. Without an outline, a die
 * that reads as a die (`2d6`, `4d6kh3`, `d%`) is drawn as a chip with a cross that removes it, unless the cursor is
 * on it, then it is plain text again. A doubled plus (`+ +`) is reduced to one. Lazy-loaded by `DiceRoller`.
 * See docs/ui/Dice Roller.md#Text input
 */

/** A die as typed: `2d6`, `d20`, `d%`, `4d6kh3`, `4d6dl1`. */
export const DIE_TOKEN = /\b\d*d(?:\d+|%)(?:(?:kh|kl|k|dh|dl)\d*)?(?![\w%])/gi;

const external = Annotation.define<boolean>();

class ChipWidget extends WidgetType {
  constructor(
    readonly label: string,
    readonly from: number,
    readonly to: number,
  ) {
    super();
  }
  eq(other: ChipWidget) {
    return other.label === this.label && other.from === this.from && other.to === this.to;
  }
  toDOM(view: EditorView) {
    const chip = document.createElement('span');
    chip.className = 'dice-input__chip';
    chip.append(this.label);
    const cross = document.createElement('button');
    cross.type = 'button';
    cross.className = 'dice-input__remove';
    cross.tabIndex = -1;
    cross.textContent = '×';
    cross.title = `Remove ${this.label}`;
    cross.setAttribute('aria-label', `Remove ${this.label}`);
    cross.addEventListener('mousedown', (e) => {
      e.preventDefault();
      const { from, to } = this;
      // Remove the die and the plus after it (or before it, for the last one).
      const doc = view.state.doc.toString();
      const after = /^\s*\+\s*/.exec(doc.slice(to));
      const before = /\s*\+\s*$/.exec(doc.slice(0, from));
      const start = after || !before ? from : from - before[0].length;
      const end = after ? to + after[0].length : to;
      view.dispatch({ changes: { from: start, to: end } });
      view.focus();
    });
    chip.append(cross);
    return chip;
  }
  ignoreEvent() {
    return false;
  }
}

function chips(view: EditorView): DecorationSet {
  const text = view.state.doc.toString();
  const { from: cursorFrom, to: cursorTo } = view.state.selection.main;
  const found: Range<Decoration>[] = [];
  for (const m of text.matchAll(DIE_TOKEN)) {
    const from = m.index;
    const to = from + m[0].length;
    // The cursor on the die (or touching it) shows the text.
    if (view.hasFocus && cursorTo >= from && cursorFrom <= to) continue;
    found.push(Decoration.replace({ widget: new ChipWidget(m[0], from, to) }).range(from, to));
  }
  return Decoration.set(found);
}

const chipPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = chips(view);
    }
    update(u: ViewUpdate) {
      if (u.docChanged || u.selectionSet || u.focusChanged) this.decorations = chips(u.view);
    }
  },
  { decorations: (p) => p.decorations },
);

export default function DiceInput({
  text,
  onSubmit,
  onChange,
  label,
  placeholder: hint = '',
  invalid = false,
  describedBy,
}: {
  text: string;
  /** Enter pressed, with the typed notation. */
  onSubmit: (text: string) => void;
  onChange?: (text: string) => void;
  label: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onSubmit, onChange, text });
  useEffect(() => {
    latest.current = { onSubmit, onChange, text };
  });

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: latest.current.text,
        extensions: [
          history(),
          keymap.of([
            {
              key: 'Enter',
              run: (v) => {
                latest.current.onSubmit(v.state.doc.toString());
                return true;
              },
            },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          chipPlugin,
          // One line, and no doubled plus.
          EditorState.transactionFilter.of((tr) => {
            if (!tr.docChanged) return tr;
            const text = tr.newDoc.toString();
            const changes = [...text.matchAll(/\+(?:\s*\+)+/g)].map((m) => ({
              from: m.index + 1,
              to: m.index + m[0].length,
            }));
            const lines = [...text.matchAll(/\n/g)].map((m) => ({ from: m.index, to: m.index + 1, insert: ' ' }));
            if (!changes.length && !lines.length) return tr;
            return [tr, { changes: [...changes, ...lines], sequential: true }];
          }),
          ...(hint ? [placeholder(hint)] : []),
          EditorView.contentAttributes.of({
            'aria-label': label,
            spellcheck: 'false',
            autocapitalize: 'off',
            enterkeyhint: 'go',
            ...(describedBy ? { 'aria-describedby': describedBy } : {}),
          }),
          EditorView.updateListener.of((u) => {
            if (u.docChanged && !u.transactions.some((tr) => tr.annotation(external)))
              latest.current.onChange?.(u.state.doc.toString());
          }),
        ],
      }),
    });
    view.current = editor;
    return () => {
      editor.destroy();
      view.current = null;
    };
    // Created once; props are read through `latest`.
  }, [label, hint, describedBy]);

  // The roll changed elsewhere (the dice controls, a common roll): show its notation.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    if (current !== text) v.dispatch({ changes: minimalChange(current, text), annotations: external.of(true) });
  }, [text]);

  return <div className="dice-input" data-invalid={invalid || undefined} ref={host} />;
}
