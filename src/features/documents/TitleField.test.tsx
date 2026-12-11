import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { TitleField } from './TitleField';

function Harness({ editable = true, onCommit }: { editable?: boolean; onCommit?: (name: string) => void }) {
  const [name, setName] = useState('Goblin ambush');
  return (
    <TitleField
      label="Encounter name"
      value={name}
      fallback="Unnamed encounter"
      editable={editable}
      onChange={setName}
      onCommit={onCommit}
    />
  );
}

const heading = (name: string) => screen.getByRole('heading', { level: 2, name });

describe('TitleField', () => {
  it('shows the name as a heading and turns into an input in its place when clicked', () => {
    const onCommit = vi.fn();
    render(<Harness onCommit={onCommit} />);
    expect(screen.queryByRole('textbox')).toBeNull();
    fireEvent.click(heading('Goblin ambush'));
    const input = screen.getByRole('textbox', { name: 'Encounter name' });
    expect(input).toHaveFocus();
    expect(input).not.toHaveClass('text-input');
    // The input sits inside the heading, so it keeps the heading's font.
    expect(input.closest('h2')).not.toBeNull();
    fireEvent.change(input, { target: { value: 'Orc raid' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onCommit).toHaveBeenCalledWith('Orc raid', 'Goblin ambush');
    expect(heading('Orc raid')).toBeInTheDocument();
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('restores the name on Escape and shows the fallback while the name is empty', () => {
    render(<Harness />);
    fireEvent.click(heading('Goblin ambush'));
    const input = screen.getByRole('textbox', { name: 'Encounter name' });
    fireEvent.change(input, { target: { value: 'Typo' } });
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(heading('Goblin ambush')).toBeInTheDocument();

    fireEvent.click(heading('Goblin ambush'));
    fireEvent.change(screen.getByRole('textbox'), { target: { value: '' } });
    expect(screen.getByRole('textbox')).toHaveAttribute('placeholder', 'Unnamed encounter');
    fireEvent.blur(screen.getByRole('textbox'));
    expect(heading('Unnamed encounter')).toBeInTheDocument();
  });

  it('opens when reached with Tab', () => {
    render(<Harness />);
    fireEvent.focus(heading('Goblin ambush'));
    expect(screen.getByRole('textbox', { name: 'Encounter name' })).toHaveFocus();
  });

  it('stays plain text when not editable', () => {
    render(<Harness editable={false} />);
    fireEvent.click(heading('Goblin ambush'));
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(heading('Goblin ambush')).not.toHaveAttribute('tabindex');
  });
});
