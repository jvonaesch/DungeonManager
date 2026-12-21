import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { CommandPalette, useCommandShortcut } from './CommandPalette';
import { usePalette } from './paletteStore';
import { listCommands, registerCommand, unregisterCommand } from './registry';

function Harness() {
  useCommandShortcut();
  return <CommandPalette />;
}

afterEach(() => {
  usePalette.setState({ open: false });
  for (const c of listCommands()) unregisterCommand(c.id);
  vi.useRealTimers();
});

describe('command palette', () => {
  it('opens with Ctrl+P, filters, moves with the arrows and runs with Enter', () => {
    vi.useFakeTimers();
    const first = vi.fn();
    const second = vi.fn();
    registerCommand({ id: 't.alpha', title: 'Alpha thing', shortcut: 'Ctrl+A', run: first });
    registerCommand({ id: 't.beta', title: 'Beta thing', run: second });
    render(<Harness />);

    const press = fireEvent.keyDown(window, { key: 'p', ctrlKey: true });
    expect(press).toBe(false); // default prevented: no browser print dialog
    expect(usePalette.getState().open).toBe(true);
    expect(screen.getByText('Ctrl+A')).toBeInTheDocument();

    const input = screen.getByPlaceholderText('Type a command…');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(screen.getByRole('option', { name: /Beta thing/, hidden: true })).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(input, { key: 'Enter' });
    act(() => void vi.runAllTimers());
    expect(second).toHaveBeenCalledOnce();
    expect(first).not.toHaveBeenCalled();
    expect(usePalette.getState().open).toBe(false);
  });

  it('filters by typed text and shows an empty message', () => {
    registerCommand({ id: 't.alpha', title: 'Alpha thing', run: () => {} });
    render(<Harness />);
    act(() => usePalette.getState().setOpen(true));
    const input = screen.getByPlaceholderText('Type a command…');
    fireEvent.change(input, { target: { value: 'zzz' } });
    expect(screen.getByText('No matching command')).toBeInTheDocument();
    fireEvent.change(input, { target: { value: 'alp' } });
    expect(screen.getByRole('option', { name: /Alpha thing/, hidden: true })).toBeInTheDocument();
  });

  it('hides commands whose condition fails', () => {
    registerCommand({ id: 't.hidden', title: 'Hidden', when: () => false, run: () => {} });
    render(<Harness />);
    act(() => usePalette.getState().setOpen(true));
    expect(screen.queryByText('Hidden')).toBeNull();
  });
});
