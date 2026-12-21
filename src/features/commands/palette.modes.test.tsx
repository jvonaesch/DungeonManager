import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { CommandPalette } from './CommandPalette';
import { usePalette } from './paletteStore';
import { listCommands, registerCommand, unregisterCommand } from './registry';
import { noteClosed, useRecents } from './recents';
import { useRoller } from '../dice/rollerStore';

const file = (path: string) => ({ kind: 'file' as const, name: path, path, lastModified: 0 });

beforeEach(() => {
  localStorage.clear();
  useRecents.setState({ recent: [], closed: [] });
  useCampaign.setState({ fs: null, tree: [file('goblin.json'), file('lair.md')] });
});

afterEach(() => {
  usePalette.setState({ open: false });
  for (const c of listCommands()) unregisterCommand(c.id);
  useWorkspace.setState({ api: null });
  vi.useRealTimers();
});

function open() {
  render(<CommandPalette />);
  act(() => usePalette.getState().setOpen(true));
  return screen.getByRole('combobox', { hidden: true });
}

const option = (name: RegExp) => screen.getByRole('option', { name, hidden: true });

describe('palette modes', () => {
  it('shows recent files and the way to reopen the last closed tab while empty', () => {
    noteClosed('lair.md');
    const input = open();
    expect(input).toHaveValue('');
    expect(option(/Reopen closed tab: lair/)).toBeInTheDocument();
  });

  it('finds files without a prefix and opens them', () => {
    vi.useFakeTimers();
    const openFile = vi.fn();
    useWorkspace.setState({ openFile } as never);
    registerCommand({ id: 't.other', title: 'Something else', run: () => {} });
    const input = open();
    fireEvent.change(input, { target: { value: 'gobl' } });
    expect(screen.queryByText('Something else')).toBeNull();
    fireEvent.keyDown(input, { key: 'Enter' });
    act(() => void vi.runAllTimers());
    expect(openFile).toHaveBeenCalledWith('goblin.json');
  });

  it('> shows commands only and @ files only', () => {
    registerCommand({ id: 't.goblin', title: 'Goblin command', run: () => {} });
    const input = open();
    fireEvent.change(input, { target: { value: '>gobl' } });
    expect(option(/Goblin command/)).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /goblin\b(?! command)/, hidden: true })).toBeNull();
    fireEvent.change(input, { target: { value: '@gobl' } });
    expect(screen.queryByText('Goblin command')).toBeNull();
    expect(option(/goblin/)).toBeInTheDocument();
  });

  it('/ rolls typed dice and lists common rolls', () => {
    vi.useFakeTimers();
    const openRoller = vi.fn();
    useRoller.setState({ openRoller } as never);
    const input = open();
    fireEvent.change(input, { target: { value: '/2d6+3' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    act(() => void vi.runAllTimers());
    expect(openRoller).toHaveBeenCalledOnce();
    expect(openRoller.mock.calls[0]![0].modifier).toBe(3);
  });

  it('offers a roll for dice typed without a prefix', () => {
    const input = open();
    fireEvent.change(input, { target: { value: 'd20' } });
    expect(option(/Roll 1d20/)).toBeInTheDocument();
  });
});
