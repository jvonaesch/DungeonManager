import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLibraryPicker } from './libraryPicker';
import { LinkedName } from './LinkedName';
import { useWorkspace } from '../workspace/workspaceStore';
import { useLibraryCard } from './libraryCardStore';

describe('LinkedName', () => {
  beforeEach(() => useLibraryPicker.setState({ mode: null }, true));

  it('leaves an unlinked name unwrapped', () => {
    render(<LinkedName link={undefined}>Rope</LinkedName>);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('opens the card index of a linked name without toggling its parent', () => {
    const openFile = vi.fn();
    vi.spyOn(useWorkspace, 'getState').mockReturnValue({ openFile } as never);
    const parent = vi.fn();
    render(
      <div onClick={parent}>
        <LinkedName link={{ file: 'loot.json' }}>Rope</LinkedName>
      </div>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Rope' }));
    expect(openFile).toHaveBeenCalledWith('loot.json', { newTab: true });
    expect(parent).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('opens the library dialog for a library link', () => {
    render(<LinkedName link={{ global: 'Rope' }}>Rope</LinkedName>);
    fireEvent.click(screen.getByRole('link', { name: 'Rope' }));
    expect(useLibraryPicker.getState().mode).toBe('manage');
  });
});

describe('LinkedName with a kind', () => {
  beforeEach(() => {
    useLibraryPicker.setState({ mode: null }, true);
    useLibraryCard.setState({ target: null });
  });

  it('shows the entry of a library link as a maximised card instead of the library dialog', () => {
    render(
      <LinkedName link={{ global: 'Goblin Gamble' }} kind="spells">
        Goblin Gamble
      </LinkedName>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Goblin Gamble' }));
    expect(useLibraryCard.getState().target).toEqual({ kind: 'spells', name: 'Goblin Gamble', scope: 'global' });
    expect(useLibraryPicker.getState().mode).toBeNull();
  });

  it('uses the campaign library for a library link without global', () => {
    render(
      <LinkedName link={{ library: 'Rope' }} kind="items">
        Rope
      </LinkedName>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Rope' }));
    expect(useLibraryCard.getState().target).toEqual({ kind: 'items', name: 'Rope', scope: 'campaign' });
  });
});
