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
    expect(view.state.doc.toString()).toBe('1d8');
  });

  it('reduces a doubled plus to one', () => {
    const { view } = setup('1d8');
    view.dispatch({ changes: { from: 3, insert: ' ++ 2d6' } });
    expect(view.state.doc.toString()).toBe('1d8 + 2d6');
    view.dispatch({ changes: { from: 5, insert: '+' } });
    expect(view.state.doc.toString()).toBe('1d8 + 2d6');
  });

  it('submits the text on Enter', () => {
    const { view, onSubmit } = setup('4d6kh3');
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(onSubmit).toHaveBeenCalledWith('4d6kh3');
  });
});
