import { describe, expect, it, vi } from 'vitest';
import { render } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import DiceInput from './DiceInput';

function setup(text: string, onSubmit = vi.fn()) {
  const { container } = render(<DiceInput text={text} label="Roll" onSubmit={onSubmit} />);
  const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
  return { view, container, onSubmit };
}

describe('dice text input', () => {
  it('draws a die as a chip while the cursor is elsewhere', () => {
    const { container } = setup('2d6 + 1d8');
    expect(container.querySelectorAll('.dice-input__chip')).toHaveLength(2);
  });

  it('removes a die with the cross of its chip, with the plus after it', () => {
    const { view, container } = setup('2d6 + 1d8');
    const cross = container.querySelector('.dice-input__remove') as HTMLElement;
    cross.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(view.state.doc.toString().trimEnd()).toBe('1d8');
  });

  it('hands the focus to onDone after the cross removed a die, instead of focusing the text', () => {
    const onDone = vi.fn();
    const { container } = render(<DiceInput text="2d6 + 1d8" label="Roll" onSubmit={vi.fn()} onDone={onDone} />);
    const cross = container.querySelector('.dice-input__remove') as HTMLElement;
    cross.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('reduces a doubled plus to one', () => {
    const { view } = setup('1d8');
    view.dispatch({ changes: { from: 3, insert: ' ++ 2d6' } });
    expect(view.state.doc.toString().trimEnd()).toBe('1d8 + 2d6');
    view.dispatch({ changes: { from: 5, insert: '+' } });
    expect(view.state.doc.toString().trimEnd()).toBe('1d8 + 2d6');
  });

  it('inserts the plus as soon as a second die is typed after a space', () => {
    const { view } = setup('1d8 ');
    view.dispatch({ changes: { from: 4, insert: '2d6' }, selection: { anchor: 7 } });
    expect(view.state.doc.toString().trimEnd()).toBe('1d8 + 2d6');
    expect(view.state.selection.main.head).toBe(9);
  });

  it('does not add a plus while a die is still being typed', () => {
    const { view } = setup('1d8 ');
    view.dispatch({ changes: { from: 4, insert: '2' } });
    expect(view.state.doc.toString().trimEnd()).toBe('1d8 2');
  });

  it('blocks typing more dice, sides or groups than allowed', () => {
    const { view } = setup('2d6');
    view.dispatch({ changes: { from: 0, to: 1, insert: '21' } });
    expect(view.state.doc.toString().trimEnd()).toBe('2d6');
    view.dispatch({ changes: { from: 3, insert: '0000' } });
    expect(view.state.doc.toString().trimEnd()).toBe('2d6');
    const six = setup('1d6 + 1d6 + 1d6 + 1d6 + 1d6 + 1d6').view;
    six.dispatch({ changes: { from: 33, insert: ' + 1d4' } });
    expect(six.state.doc.toString().trimEnd()).toBe('1d6 + 1d6 + 1d6 + 1d6 + 1d6 + 1d6');
    view.dispatch({ changes: { from: 0, to: 1, insert: '20' } });
    expect(view.state.doc.toString().trimEnd()).toBe('20d6');
  });

  it('clears a trailing plus on Enter', () => {
    const { view, onSubmit } = setup('2d6 + 1d8 + ');
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSubmit).toHaveBeenCalledWith('2d6 + 1d8');
    expect(view.state.doc.toString()).toBe('2d6 + 1d8 ');
  });

  it('puts a space on each side of a typed plus, but lets a space after it be deleted', () => {
    const { view } = setup('1d10');
    view.dispatch({ changes: { from: 4, insert: '+' }, selection: { anchor: 5 }, userEvent: 'input.type' });
    expect(view.state.doc.toString()).toBe('1d10 + ');
    expect(view.state.selection.main.head).toBe(6); // right after the plus, before the trailing space
    view.dispatch({ changes: { from: 6, to: 7 }, userEvent: 'delete.backward' });
    expect(view.state.doc.toString().trimEnd()).toBe('1d10 +');
  });

  it('shows the roll with a trailing space, so the cursor does not land on the last pill', () => {
    const { view } = setup('2d6');
    expect(view.state.doc.toString()).toBe('2d6 ');
  });

  it('does what Enter does for a button outside the field (commitRef)', () => {
    const onSubmit = vi.fn();
    const commitRef: { current: (() => void) | null } = { current: null };
    const { container } = render(<DiceInput text="2d6 + " label="Roll" onSubmit={onSubmit} commitRef={commitRef} />);
    const view = EditorView.findFromDOM(container.querySelector('.cm-editor') as HTMLElement)!;
    commitRef.current!();
    expect(onSubmit).toHaveBeenCalledWith('2d6');
    expect(view.state.doc.toString()).toBe('2d6 ');
  });

  it('submits the text on Enter', () => {
    const { view, onSubmit } = setup('4d6kh3');
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSubmit).toHaveBeenCalledWith('4d6kh3');
  });
});
