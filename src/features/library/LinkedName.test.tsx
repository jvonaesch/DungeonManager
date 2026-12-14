import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { useLibraryCard } from './libraryCardStore';
import { useLibraryPicker } from './libraryPicker';
import { LinkedName } from './LinkedName';
import { useWorkspace } from '../workspace/workspaceStore';

describe('LinkedName', () => {
  beforeEach(() => useLibraryPicker.setState({ mode: null }, true));

  it('leaves an unlinked name unwrapped', () => {
    render(
      <LinkedName kind="items" link={undefined}>
        Rope
      </LinkedName>,
    );
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('opens the card index of a linked name without toggling its parent', () => {
    const openFile = vi.fn();
    vi.spyOn(useWorkspace, 'getState').mockReturnValue({ openFile } as never);
    const parent = vi.fn();
    render(
      <div onClick={parent}>
        <LinkedName kind="items" link={{ file: 'loot.json' }}>
          Rope
        </LinkedName>
      </div>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Rope' }));
    expect(openFile).toHaveBeenCalledWith('loot.json', { newTab: true });
    expect(parent).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('opens the library entry as a maximised card for a library link', () => {
    useLibraryCard.setState({ target: null });
    render(
      <LinkedName kind="items" link={{ global: 'Rope' }}>
        Rope
      </LinkedName>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Rope' }));
    expect(useLibraryCard.getState().target).toEqual({ kind: 'items', scope: 'global', name: 'Rope' });
    expect(useLibraryPicker.getState().mode).toBeNull();
  });

  it('falls back to the library entry when the file of a link is gone', () => {
    useLibraryCard.setState({ target: null });
    useCampaign.setState({ tree: [] });
    render(
      <LinkedName kind="spells" link={{ file: 'gone.json', library: 'Fireball' }}>
        Fireball
      </LinkedName>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Fireball' }));
    expect(useLibraryCard.getState().target).toEqual({ kind: 'spells', scope: 'campaign', name: 'Fireball' });
  });

  it('keeps opening the file while it exists', () => {
    const openFile = vi.fn();
    vi.spyOn(useWorkspace, 'getState').mockReturnValue({ openFile } as never);
    useCampaign.setState({ tree: [{ kind: 'file', name: 'spells.json', path: 'spells.json' }] as never });
    render(
      <LinkedName kind="spells" link={{ file: 'spells.json', library: 'Fireball' }}>
        Fireball
      </LinkedName>,
    );
    fireEvent.click(screen.getByRole('link', { name: 'Fireball' }));
    expect(openFile).toHaveBeenCalledWith('spells.json', { newTab: true });
    vi.restoreAllMocks();
    useCampaign.setState({ tree: [] });
  });
});
