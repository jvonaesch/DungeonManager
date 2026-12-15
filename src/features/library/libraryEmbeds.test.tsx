import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { MarkdownField } from '../text/MarkdownField';
import { embedOf } from '../text/embeds';
import { LibraryEntryCard } from './LibraryEntryCard';
import { closeLibraryEditor, closeLibraryEntry, openLibraryEntry, useLibraryEditor } from './libraryCardStore';
import { useFeatureLibrary } from './featureLibrary';
import { useItemLibrary } from './itemLibrary';
import { useSpellLibrary } from './spellLibrary';
import { useTableLibrary } from './tableLibrary';

const table = (name: string, ...rows: string[]) => ({ name, rows: rows.map((text) => ({ text })) });

beforeEach(() => {
  closeLibraryEntry();
  closeLibraryEditor();
  useFeatureLibrary.setState({ global: [], campaign: [] });
  useItemLibrary.setState({ global: [], campaign: [] });
  useSpellLibrary.setState({ global: [], campaign: [] });
  useTableLibrary.setState({ global: [], campaign: [] });
});

describe('embedOf with a library target', () => {
  it('finds the entry, the campaign library before the global one', () => {
    useTableLibrary.setState({
      global: [table('Sparks', 'global row')],
      campaign: [table('Sparks', 'campaign row')],
    });
    expect(embedOf('library:table/Sparks', [], '')?.library).toEqual({
      kind: 'tables',
      scope: 'campaign',
      name: 'Sparks',
    });
  });
  it('is null for an entry that does not exist, so the text stays a link', () => {
    expect(embedOf('library:table/Nope', [], '')).toBeNull();
  });
});

describe('embeds of library entries inside library entries', () => {
  it('draws a library table in a spell description as a card with its rows', () => {
    useTableLibrary.setState({ global: [], campaign: [table('Goblin Gamble sparks', 'Green sparks', 'A loud bang')] });
    render(<MarkdownField value="Roll.\n\n![[library:table/Goblin Gamble sparks]]" editable={false} label="d" />);
    expect(screen.getByText('Green sparks')).toBeInTheDocument();
    expect(screen.getByText('A loud bang')).toBeInTheDocument();
  });

  it('opens the library popup (with its Edit button) when the title of an embedded table is pressed', () => {
    useTableLibrary.setState({ global: [], campaign: [table('Sparks', 'Pop')] });
    const { container } = render(<MarkdownField value="![[library:table/Sparks]]" editable={false} label="d" />);
    fireEvent.click(container.querySelector('.tables__name')!);
    expect(useLibraryEditor.getState().target).toEqual({ kind: 'tables', scope: 'campaign', name: 'Sparks' });
  });

  it('draws the body of another kind of entry, from the global library when the campaign has none', () => {
    useFeatureLibrary.setState({ global: [{ name: 'Nimble', description: 'Moves **fast**.' }], campaign: [] });
    render(<MarkdownField value="![[library:feature/Nimble]]" editable={false} label="d" />);
    expect(screen.getByText('fast')).toBeInTheDocument();
  });

  it('shows the table inside the opened card of a spell', () => {
    useSpellLibrary.setState({
      global: [],
      campaign: [{ name: 'Gamble', level: 1, description: '![[library:table/Sparks]]' }],
    });
    useTableLibrary.setState({ global: [], campaign: [table('Sparks', 'Pop')] });
    render(<LibraryEntryCard />);
    act(() => openLibraryEntry({ kind: 'spells', scope: 'campaign', name: 'Gamble' }));
    expect(screen.getByText('Pop')).toBeInTheDocument();
  });

  it('stops entries that embed themselves, or each other', async () => {
    useFeatureLibrary.setState({
      global: [],
      campaign: [
        { name: 'A', description: 'a-text ![[library:feature/B]]' },
        { name: 'B', description: 'b-text ![[library:feature/A]]' },
      ],
    });
    render(<MarkdownField value="![[library:feature/A]]" editable={false} label="d" />);
    expect(screen.getByText(/a-text/)).toBeInTheDocument();
    expect(screen.getByText(/b-text/)).toBeInTheDocument();
    expect(screen.getByText('Embeds inside embeds are not shown further.')).toBeInTheDocument();
  });
});

describe('embed of a missing library entry', () => {
  it('is shown as a missing link', () => {
    render(<MarkdownField value="![[library:table/Nope]]" editable={false} label="d" />);
    expect(screen.getByText('Nope').className).toContain('text__link--missing');
  });
});

describe('embeds in the live editor', () => {
  it('draws the library table in an editable description', async () => {
    useTableLibrary.setState({ global: [], campaign: [table('Sparks', 'Green sparks')] });
    const { container } = render(
      <MarkdownField value="Roll.\n\n![[library:table/Sparks]]" editable onChange={() => undefined} label="d" />,
    );
    await screen.findByText('Green sparks', {}, { timeout: 3000 });
    expect(container.querySelector('.cm-editor .embed')).not.toBeNull();
  });
});
