import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { NumberField } from './fields';

describe('NumberField', () => {
  it('keeps what is typed, but shows a value changed from elsewhere (undo)', () => {
    const field = (value: number) => (
      <NumberField label="Round" value={value} min={1} max={99} editable onChange={vi.fn()} />
    );
    const { rerender } = render(field(1));
    const input = screen.getByRole('textbox', { name: 'Round' }) as HTMLInputElement;
    fireEvent.change(input, { target: { value: '' } });
    expect(input.value).toBe('');
    fireEvent.change(input, { target: { value: '4' } });
    rerender(field(4));
    expect(input.value).toBe('4');
    fireEvent.change(input, { target: { value: '04' } });
    rerender(field(4));
    expect(input.value).toBe('04');
    rerender(field(1));
    expect(input.value).toBe('1');
  });

  it('lets the app undo handle Ctrl+Z', () => {
    render(<NumberField label="Round" value={1} editable onChange={vi.fn()} />);
    expect(screen.getByRole('textbox', { name: 'Round' })).toHaveAttribute('data-app-undo');
  });
});
