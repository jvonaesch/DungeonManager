import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { SpellListsView } from './SpellListsView';
import { newSpellLists, type SpellLists } from '../../types/spellLists';
import { useMenuStore, type MenuEntry, type MenuItem } from '../../app/menu/menuStore';
import { useLibraryPicker } from '../library/libraryPicker';

const wizard: SpellLists = {
  ...newSpellLists('Spell Lists'),
  lists: [
    {
      id: 'wiz',
      name: 'Wizard',
      spells: [
        { id: 's1', name: 'Fire Bolt', level: 0, damage: '1d10', school: 'Evocation' },
        { id: 's2', name: 'Shield', level: 1, description: 'A barrier of force.' },
      ],
    },
    { id: 'cle', name: 'Cleric', spells: [] },
  ],
};

let latest: SpellLists | undefined;
function Harness({ initial, mode = 'view' }: { initial: SpellLists; mode?: 'view' | 'edit' }) {
  const [file, setFile] = useState(initial);
  return (
    <SpellListsView
      path="spells/lists.json"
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
  it('shows each list as a card with its spells and a roll button for damage', () => {
    render(<Harness initial={wizard} />);
    const card = screen.getByRole('listitem', { name: 'Wizard' });
    expect(within(card).getByText('Fire Bolt')).toBeTruthy();
    expect(within(card).getByRole('button', { name: /Roll Fire Bolt/ })).toBeTruthy();
    expect(screen.getByText('2 lists · experimental')).toBeTruthy();
  });

  it('adds a list', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Add list' }));
    expect(latest?.lists).toHaveLength(3);
  });

  it('adds a spell from the list menu and opens the spell library for "from library"', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cleric actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Add spell')!
        .onSelect(),
    );
    expect(latest?.lists[1].spells).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cleric actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Add spell from library')!
        .onSelect(),
    );
    expect(useLibraryPicker.getState()).toMatchObject({ mode: 'pick', kind: 'spells' });
  });

  it('adds the picked library spell with its own id', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Cleric actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Add spell from library')!
        .onSelect(),
    );
    const state = useLibraryPicker.getState();
    act(() => {
      if (state.mode === 'pick' && state.kind === 'spells') state.onPick({ name: 'Bless', level: 1 });
    });
    expect(latest?.lists[1].spells[0]).toMatchObject({ name: 'Bless', level: 1 });
    expect(latest?.lists[1].spells[0].id).toBeTruthy();
  });

  it('offers the add buttons inside a list that is in edit mode', () => {
    render(<Harness initial={wizard} mode="edit" />);
    expect(screen.getAllByRole('button', { name: /Add spell from library/ })).toHaveLength(2);
  });

  it('removes a spell from its menu', () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Shield actions' }));
    act(() =>
      items()
        .find((i) => i.label === 'Remove spell')!
        .onSelect(),
    );
    expect(latest?.lists[0].spells.map((s) => s.name)).toEqual(['Fire Bolt']);
  });
});
