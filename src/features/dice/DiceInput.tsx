import { useEffect, useRef } from 'react';
import { defaultKeymap, history, historyKeymap } from '@codemirror/commands';
import { Annotation, EditorState, Facet, type Range } from '@codemirror/state';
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
import { openMenu } from '../../app/menu/menuStore';
import { minimalChange } from '../text/minimalChange';
import { MAX_DICE, MAX_GROUPS, MAX_SIDES } from './notation';

/**
 * The text input of the dice roller (experimental): the notation is typed like markdown. Without an outline, a die
 * that reads as a die (`2d6`, `4d6kh3`, `d%`) is drawn as a chip with a cross that removes it, unless the cursor is
 * on it, then it is plain text again. A doubled plus (`+ +`) is reduced to one. Lazy-loaded by `DiceRoller`.
 * See docs/ui/Dice Roller.md#Text input
 */

/** A die as typed: `2d6`, `d20`, `d%`, `4d6kh3`, `4d6dl1`. */
export const DIE_TOKEN = /\b\d*d(?:\d+|%)(?:(?:kh|kl|ke|k|dh|dl)\d*)?(?![\w%])/gi;

const external = Annotation.define<boolean>();

/** What to do after a pill's cross removed a die: normally the focus goes to the roll button, not into the text. */
const afterRemove = Facet.define<(view: EditorView) => void, ((view: EditorView) => void) | undefined>({
  combine: (fns) => fns[0],
});

/** Two dice with only spaces between them: the second one was just typed, a plus goes in between. */
const MISSING_PLUS = new RegExp(`(${DIE_TOKEN.source})(\\s+)(?=${DIE_TOKEN.source})`, 'gi');

/** How far the typed text goes towards the limits: the most dice in a group, the most sides, the number of groups. */
function extent(text: string) {
  let dice = 0;
  let sides = 0;
  let groups = 0;
  for (const m of text.matchAll(DIE_TOKEN)) {
    const die = /^(\d*)d(\d+|%)/i.exec(m[0]);
    if (!die) continue;
    groups++;
    dice = Math.max(dice, die[1] ? Number(die[1]) : 1);
    sides = Math.max(sides, die[2] === '%' ? 100 : Number(die[2]));
  }
  return { dice, sides, groups };
}

/**
 * The roll as shown in the field: with a trailing space, so the cursor (which turns a die it touches back into plain
 * text) does not land on the last pill when the field gets the focus.
 */
const shown = (text: string) => (text && !/\s$/.test(text) ? `${text} ` : text);

/**
 * What Enter does with the text: a dangling plus goes, the trailing space stays (or comes back, so the cursor never
 * lands on the last pill), and the cleaned text is rolled.
 */
function commit(view: EditorView, submit: (text: string) => void) {
  clearTrailingPlus(view);
  const doc = view.state.doc.toString();
  if (doc && !/\s$/.test(doc)) view.dispatch({ changes: { from: doc.length, insert: ' ' } });
  submit(view.state.doc.toString().trim());
}

/** Removes a plus (and the spaces) left dangling at the end of the text; true if there was one. */
function clearTrailingPlus(view: EditorView): boolean {
  const text = view.state.doc.toString();
  const m = /(?:\s*\+)+\s*$/.exec(text);
  if (!m) return false;
  view.dispatch({ changes: { from: m.index, to: text.length } });
  return true;
}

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
    const remove = () => {
      const { from, to } = this;
      // Remove the die and the plus after it (or before it, for the last one).
      const doc = view.state.doc.toString();
      const after = /^\s*\+\s*/.exec(doc.slice(to));
      const before = /\s*\+\s*$/.exec(doc.slice(0, from));
      const start = after || !before ? from : from - before[0].length;
      const end = after ? to + after[0].length : to;
      view.dispatch({ changes: { from: start, to: end } });
      const done = view.state.facet(afterRemove);
      if (done) done(view);
      else view.focus();
    };
    cross.addEventListener('mousedown', (e) => {
      e.preventDefault();
      remove();
    });
    chip.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      openMenu(
        { x: e.clientX, y: e.clientY },
        [{ label: `Remove ${this.label}`, icon: 'trash', danger: true, onSelect: remove }],
        `${this.label} options`,
      );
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
  onDone,
  commitRef,
  label,
  placeholder: hint = '',
  invalid = false,
  describedBy,
}: {
  text: string;
  /** Enter pressed, with the typed notation. */
  onSubmit: (text: string) => void;
  onChange?: (text: string) => void;
  /** After Enter: where the focus goes (the roll button). Without it the field just loses the focus. */
  onDone?: () => void;
  /** Filled with a function that does what Enter does with the text, for a button outside the field (*Roll again*). */
  commitRef?: { current: (() => void) | null };
  label: string;
  placeholder?: string;
  invalid?: boolean;
  describedBy?: string;
}) {
  const host = useRef<HTMLDivElement>(null);
  const view = useRef<EditorView | null>(null);
  const latest = useRef({ onSubmit, onChange, onDone, text });
  useEffect(() => {
    latest.current = { onSubmit, onChange, onDone, text };
  });

  useEffect(() => {
    if (!host.current) return;
    const editor = new EditorView({
      parent: host.current,
      state: EditorState.create({
        doc: shown(latest.current.text),
        extensions: [
          history(),
          keymap.of([
            {
              key: 'Enter',
              run: (v) => {
                commit(v, latest.current.onSubmit);
                // The roll is done: leave the field (the cursor is gone, the dice show as pills again), by default
                // to the roll button, so that Enter rolls again.
                if (latest.current.onDone) latest.current.onDone();
                else v.contentDOM.blur();
                return true;
              },
            },
            ...defaultKeymap,
            ...historyKeymap,
          ]),
          chipPlugin,
          afterRemove.of((v) => (latest.current.onDone ? latest.current.onDone() : v.focus())),
          // Several lines on screen (wrapping), but one in the text; no doubled plus; a plus as soon as a second die is typed.
          EditorView.lineWrapping,
          // Typing past the limits (too many dice in a group, too many sides, too many groups) is blocked at once. A
          // text that is already over a limit (a common roll, a paste) can still be edited down.
          EditorState.transactionFilter.of((tr) => {
            if (!tr.docChanged || tr.annotation(external)) return tr;
            const before = extent(tr.startState.doc.toString());
            const after = extent(tr.newDoc.toString());
            const over =
              (after.dice > MAX_DICE && after.dice > before.dice) ||
              (after.sides > MAX_SIDES && after.sides > before.sides) ||
              (after.groups > MAX_GROUPS && after.groups > before.groups);
            return over ? [] : tr;
          }),
          EditorState.transactionFilter.of((tr) => {
            if (!tr.docChanged) return tr;
            const text = tr.newDoc.toString();
            const changes: { from: number; to: number; insert?: string }[] = [...text.matchAll(/\+(?:\s*\+)+/g)].map(
              (m) => ({
                from: m.index + 1,
                to: m.index + m[0].length,
              }),
            );
            if (!tr.annotation(external)) {
              for (const m of text.matchAll(MISSING_PLUS)) {
                const from = m.index + m[1].length;
                changes.push({ from, to: from + m[2].length, insert: ' + ' });
              }
            }
            const lines = [...text.matchAll(/\n/g)].map((m) => ({ from: m.index, to: m.index + 1, insert: ' ' }));
            if (!changes.length && !lines.length) return tr;
            return [tr, { changes: [...changes, ...lines], sequential: true }];
          }),
          // Typing a plus puts a space on each side of it (`1d10+2d6` becomes `1d10 + 2d6`). Only when something is typed
          // or pasted: deleting must be able to take the space after a plus away again.
          EditorState.transactionFilter.of((tr) => {
            if (!tr.docChanged || tr.annotation(external) || !tr.isUserEvent('input')) return tr;
            const text = tr.newDoc.toString();
            const changes: { from: number; to: number; insert: string }[] = [];
            // Only the spaces around the plus are touched (never the plus itself), so a cursor right after it stays there.
            for (const m of text.matchAll(/\s*\+\s*/g)) {
              const lead = m[0].length - m[0].trimStart().length;
              const plus = m.index + lead;
              const trail = m[0].length - lead - 1;
              const wantedLead = m.index === 0 ? '' : ' ';
              if (m[0].slice(0, lead) !== wantedLead) changes.push({ from: m.index, to: plus, insert: wantedLead });
              if (m[0].slice(lead + 1) !== ' ') changes.push({ from: plus + 1, to: plus + 1 + trail, insert: ' ' });
            }
            return changes.length ? [tr, { changes, sequential: true }] : tr;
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
    if (commitRef) commitRef.current = () => commit(editor, latest.current.onSubmit);
    return () => {
      if (commitRef) commitRef.current = null;
      editor.destroy();
      view.current = null;
    };
    // Created once; props are read through `latest`.
  }, [label, hint, describedBy, commitRef]);

  // The roll changed elsewhere (the dice controls, a common roll): show its notation.
  useEffect(() => {
    const v = view.current;
    if (!v) return;
    const current = v.state.doc.toString();
    if (current.trimEnd() !== text.trimEnd())
      v.dispatch({ changes: minimalChange(current, shown(text)), annotations: external.of(true) });
  }, [text]);

  return <div className="dice-input" data-invalid={invalid || undefined} ref={host} />;
}
