import { act, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { LibraryEntryCard } from './LibraryEntryCard';
import { closeLibraryEntry, openLibraryEntry } from './libraryCardStore';
import { useSpellLibrary } from './spellLibrary';
import { useTableLibrary } from './tableLibrary';

beforeEach(() => {
  closeLibraryEntry();
  useSpellLibrary.setState({
    global: [{ name: 'Goblin Gamble', level: 1, school: 'Enchantment', description: 'Roll **big**.' }],
    campaign: [],
  });
  useTableLibrary.setState({ global: [], campaign: [{ name: 'Loot', rows: [{ text: 'Coin' }, { text: 'Gem' }] }] });
});

describe('LibraryEntryCard', () => {
  it('shows nothing while no entry is open', () => {
    render(<LibraryEntryCard />);
    expect(screen.queryByRole('heading')).toBeNull();
  });

  it('shows a spell with its details and description', () => {
    render(<LibraryEntryCard />);
    act(() => openLibraryEntry({ kind: 'spells', scope: 'global', name: 'Goblin Gamble' }));
    expect(screen.getByRole('heading', { name: 'Goblin Gamble', hidden: true })).toBeInTheDocument();
    expect(screen.getByText('Enchantment')).toBeInTheDocument();
    expect(screen.getByText('big')).toBeInTheDocument();
  });

  it('shows the rows of a table', () => {
    render(<LibraryEntryCard />);
    act(() => openLibraryEntry({ kind: 'tables', scope: 'campaign', name: 'Loot' }));
    expect(screen.getByText('Gem')).toBeInTheDocument();
    // Drawn as the card of the tables view, not a plain list.
    expect(document.querySelector('.tables__list')).toBeInTheDocument();
  });

  it('says so when the entry is gone', () => {
    render(<LibraryEntryCard />);
    act(() => openLibraryEntry({ kind: 'tables', scope: 'global', name: 'Loot' }));
    expect(screen.getByText(/no longer in the global library/)).toBeInTheDocument();
  });
});
