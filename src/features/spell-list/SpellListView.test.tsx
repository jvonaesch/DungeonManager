import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { SpellListView } from './SpellListView';
import { newSpellList, type SpellList } from '../../types/spellList';
import { isSubmenu, useMenuStore, type MenuEntry, type MenuItem } from '../../app/menu/menuStore';
import { useLibraryPicker } from '../library/libraryPicker';
import { useSpellLibrary } from '../library/spellLibrary';
import { globalLink } from './spellLinks';

const wizard: SpellList = {
  ...newSpellList('Wizard spells'),
  spells: [
    { id: 's1', name: 'Fire Bolt', level: 0, damage: '1d10', school: 'Evocation' },
    { id: 's2', name: 'Shield', level: 1, description: 'A barrier of force.' },
  ],
};

let latest: SpellList | undefined;
function Harness({ initial, mode = 'view' }: { initial: SpellList; mode?: 'view' | 'edit' }) {
  const [file, setFile] = useState(initial);
  return (
    <SpellListView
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
    .open!.items.flatMap((i) => (i !== 'separator' && isSubmenu(i) ? [i, ...i.submenu] : [i]))
    .filter((i): i is Exclude<MenuEntry, 'separator'> => i !== 'separator') as MenuItem[];

beforeEach(() => {
  latest = undefined;
  useMenuStore.setState({ open: null });
  useLibraryPicker.setState({ mode: null }, true);
});

describe('SpellListView', () => {
  it('shows each spell as a card, with a roll button for its damage', () => {
    render(<Harness initial={wizard} />);
    const card = screen.getByRole('listitem', { name: 'Fire Bolt' });
    expect(within(card).getByRole('button', { name: /Roll Fire Bolt/ })).toBeTruthy();
    expect(within(card).getByText('Evocation')).toBeTruthy();
    expect(screen.getByText('2 spells')).toBeTruthy();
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
      if (state.mode === 'pick' && state.kind === 'spells') state.onPick({ name: 'Bless', level: 1 }, 'campaign');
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

describe('right-click on a spell card', () => {
  it('opens the options of the ... button plus the library entries', () => {
    render(<Harness initial={wizard} />);
    fireEvent.contextMenu(screen.getByRole('listitem', { name: 'Shield' }));
    const labels = items().map((i) => i.label);
    expect(labels).toEqual(expect.arrayContaining(['Edit', 'Link to library spell…', 'Move up', 'Remove spell']));
    expect(labels.some((l) => /global library/.test(l))).toBe(true);
  });
});

describe('editing a linked spell', () => {
  const linked: SpellList = {
    ...newSpellList('Linked'),
    spells: [{ id: 'l1', name: 'Shield', level: 1, link: globalLink('Shield') }],
  };

  beforeEach(() => {
    useSpellLibrary.setState({
      campaign: [],
      global: [{ name: 'Shield', level: 1, description: 'A barrier of force.' }],
      error: null,
    });
  });

  it('writes the change to the global library, not to the card', () => {
    render(<Harness initial={linked} mode="edit" />);
    expect(screen.queryByRole('note')).toBeNull();
    fireEvent.change(screen.getByLabelText('Shield range'), { target: { value: '60 ft' } });
    expect(useSpellLibrary.getState().global[0]).toMatchObject({ name: 'Shield', range: '60 ft' });
    expect(latest).toBeUndefined();
  });

  it('shows no hint on a spell that is not linked', () => {
    render(<Harness initial={wizard} mode="edit" />);
    expect(screen.queryByRole('note')).toBeNull();
  });
});

describe('SpellListView enlarged card', () => {
  it('enlarges a spell and edits it from the popup', async () => {
    render(<Harness initial={wizard} />);
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge Shield' }));
    const popup = document.querySelector<HTMLElement>('dialog[aria-label="Shield"]')!;
    expect(within(popup).getByText('A barrier of force.')).toBeInTheDocument();
    fireEvent.click(within(popup).getByRole('button', { name: 'Edit', hidden: true }));
    // The same edit state as the card: the popup now shows the fields, and the toggle reads Done editing.
    expect(within(popup).getByRole('button', { name: 'Done editing', hidden: true })).toBeInTheDocument();
    expect(await within(popup).findByLabelText('Shield description')).toBeInTheDocument();
  });
});
