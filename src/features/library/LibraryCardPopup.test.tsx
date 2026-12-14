import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { LibraryCardPopup } from './LibraryCardPopup';
import { closeLibraryCard, openLibraryCard } from './libraryCardStore';
import { useLibraryPicker } from './libraryPicker';
import { useSpellLibrary } from './spellLibrary';
import { useItemLibrary } from './itemLibrary';
import { useTableLibrary } from './tableLibrary';

beforeEach(() => {
  closeLibraryCard();
  useLibraryPicker.setState({ mode: null }, true);
  useSpellLibrary.setState({
    global: [],
    campaign: [{ name: 'Goblin Gamble', level: 1, school: 'Evocation', damage: '2d6', description: 'Sparks **fly**.' }],
  });
  useItemLibrary.setState({ global: [{ name: 'Rope', notes: 'Hempen' }], campaign: [] });
  useTableLibrary.setState({ global: [], campaign: [{ name: 'Loot', rows: [{ text: 'Coin' }, { text: 'Gem' }] }] });
});

describe('LibraryCardPopup', () => {
  it('shows a spell with its details and rendered description', () => {
    render(<LibraryCardPopup />);
    act(() => openLibraryCard({ kind: 'spells', name: 'goblin gamble' }));
    expect(document.querySelector('dialog')?.getAttribute('aria-label')).toBe('Spell: Goblin Gamble');
    expect(screen.getByText('Evocation')).toBeInTheDocument();
    expect(screen.getByText('fly').tagName).toBe('STRONG');
  });

  it('shows an item and the rows of a table', () => {
    render(<LibraryCardPopup />);
    act(() => openLibraryCard({ kind: 'items', name: 'Rope', scope: 'global' }));
    expect(screen.getByText('Hempen')).toBeInTheDocument();
    act(() => openLibraryCard({ kind: 'tables', name: 'Loot' }));
    expect(screen.getByText('Gem')).toBeInTheDocument();
  });

  it('says so when the entry is gone and offers the library', () => {
    render(<LibraryCardPopup />);
    act(() => openLibraryCard({ kind: 'spells', name: 'Vanished' }));
    expect(screen.getByText(/not in the library any more/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Open the library', hidden: true }));
    expect(useLibraryPicker.getState().mode).toBe('manage');
  });
});
