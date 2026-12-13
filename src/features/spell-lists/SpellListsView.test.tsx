import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { SpellListsView } from './SpellListsView';
import { newSpellLists, type SpellLists } from '../../types/spellLists';
import { useMenuStore, type MenuEntry, type MenuItem } from '../../app/menu/menuStore';
import { useLibraryPicker } from '../library/libraryPicker';

const wizard: SpellLists = {
  ...newSpellLists('Wizard spells'),
  spells: [
    { id: 's1', name: 'Fire Bolt', level: 0, damage: '1d10', school: 'Evocation' },
    { id: 's2', name: 'Shield', level: 1, description: 'A barrier of force.' },
  ],
};

let latest: SpellLists | undefined;
function Harness({ initial, mode = 'view' }: { initial: SpellLists; mode?: 'view' | 'edit' }) {
  const [file, setFile] = useState(initial);
  return (
    <SpellListsView
      path="spells/wizard.json"
      lists={file}
      mode={mode}
      writable
      onChange={(next) => {
        latest = next;
        setFile(next);
      }}
    />
  );
}

const items = (): MenuItem[] =>
  useMenuStore
    .getState()
    .open!.items.filter((i): i is Exclude<MenuEntry, 'separator'> => i !== 'separator') as MenuItem[];

beforeEach(() => {
  latest = undefined;
  useMenuStore.setState({ open: null });
  useLibraryPicker.setState({ mode: null }, true);
});

describe('SpellListsView', () => {
  it('shows each spell as a card, with a roll button for its damage', () => {
    render(<Harness initial={wizard} />);
    const card = screen.getByRole('listitem', { name: 'Fire Bolt' });
    expect(within(card).getByRole('button', { name: /Roll Fire Bolt/ })).toBeTruthy();
    expect(within(card).getByText('Evocation')).toBeTruthy();
    expect(screen.getByText('2 spells · experimental')).toBeTruthy();
    expect(screen.getByText('A barrier of force.')).toBeTruthy();
  });

  it('adds a spell and opens the library picker from the buttons below', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add spell' }));
    expect(latest?.spells).toHaveLength(3);
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    expect(useLibraryPicker.getState()).toMatchObject({ mode: 'pick', kind: 'spells' });
  });

  it('adds the picked library spell as a card with its own id', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    const state = useLibraryPicker.getState();
    act(() => {
      if (state.mode === 'pick' && state.kind === 'spells') state.onPick({ name: 'Bless', level: 1 });
    });
    expect(latest?.spells[2]).toMatchObject({ name: 'Bless', level: 1 });
    expect(latest?.spells[2].id).toBeTruthy();
  });

  it('removes and moves a spell from its menu', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Shield actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Move up')!
        .onSelect(),
    );
    expect(latest?.spells.map((s) => s.name)).toEqual(['Shield', 'Fire Bolt']);
    fireEvent.click(screen.getByRole('button', { name: 'Shield actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Remove spell')!
        .onSelect(),
    );
    expect(latest?.spells.map((s) => s.name)).toEqual(['Fire Bolt']);
  });

  it('offers to link a spell to a library spell', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Shield actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Link to library spell…')!
        .onSelect(),
    );
    expect(useLibraryPicker.getState()).toMatchObject({ mode: 'pick', kind: 'spells' });
  });
});
