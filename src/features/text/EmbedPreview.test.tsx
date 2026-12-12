import { useSettings } from '../settings/settingsStore';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { EditorView } from '@codemirror/view';
import { startCompletion, currentCompletions } from '@codemirror/autocomplete';
import { TextView } from './TextView';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useWorkspace } from '../workspace/workspaceStore';
import { useDocuments } from '../documents/documentStore';
import { resetNaming } from '../documents/namedFiles';
import '../documents/references';

const openFile = vi.fn();
const tables = JSON.stringify({
  type: 'tables',
  version: 1,
  name: 'Loot',
  tables: [
    {
      id: 't1',
      name: 'Hoard',
      rows: [
        { id: 'r1', text: 'Gold coins' },
        { id: 'r2', text: 'A silver ring' },
      ],
    },
  ],
});

beforeEach(async () => {
  resetNaming();
  openFile.mockClear();
  useWorkspace.setState({ openFile } as never);
  useDocuments.setState({ docs: {} });
  const fs = new MemoryFs('Test', {
    'Index.md': '',
    'notes/Goblin.md': '# Goblin\n\nHides **well**.\n\n## Tactics\n\nRuns away.',
    'tables/Loot.json': tables,
  });
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('embedded previews', () => {
  it('render the text of the file in a tile, with a title that opens it and an enlarge button', async () => {
    render(<TextView path="Index.md" text="![[Goblin]]" writable={false} onChange={() => undefined} />);
    expect(await screen.findByText('well')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Tactics' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Goblin' }));
    expect(openFile).toHaveBeenCalledWith('notes/Goblin.md', { newTab: false });
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge' }));
    expect(screen.getByRole('button', { hidden: true, name: 'Close Goblin' })).toBeInTheDocument();
  });

  it('open the file in a new tab on Ctrl+Shift-click or with the setting on', async () => {
    render(<TextView path="Index.md" text="![[Goblin]]" writable={false} onChange={() => undefined} />);
    const title = await screen.findByRole('button', { name: 'Goblin' });
    fireEvent.click(title, { ctrlKey: true, shiftKey: true });
    expect(openFile).toHaveBeenLastCalledWith('notes/Goblin.md', { newTab: true });
    useSettings.setState({ alwaysNewTab: true });
    fireEvent.click(title);
    expect(openFile).toHaveBeenLastCalledWith('notes/Goblin.md', { newTab: true });
    useSettings.setState({ alwaysNewTab: false });
  });

  it('show only the section under a heading', async () => {
    render(<TextView path="Index.md" text="![[Goblin#Tactics]]" writable={false} onChange={() => undefined} />);
    expect(await screen.findByText('Runs away.')).toBeInTheDocument();
    expect(screen.queryByText('well')).not.toBeInTheDocument();
  });

  it('show a table as the card of the tables view', async () => {
    const { container } = render(
      <TextView path="Index.md" text="![[Loot#Hoard]]" writable={false} onChange={() => undefined} />,
    );
    expect(await screen.findByTitle(/^Roll/)).toBeInTheDocument();
    expect(screen.getByText('Gold coins')).toBeInTheDocument();
    expect(container.querySelector('.tables__card')).not.toBeNull();
  });

  it('show a file with a single table as that table card', async () => {
    const { container } = render(
      <TextView path="Index.md" text="![[Loot]]" writable={false} onChange={() => undefined} />,
    );
    expect(await screen.findByTitle(/^Roll/)).toBeInTheDocument();
    // The card of the tables view, without a tile head, edit button or enlarge button.
    expect(container.querySelector('.tables__card')).not.toBeNull();
    expect(container.querySelector('.embed__head')).toBeNull();
    expect(screen.queryByTitle('Enlarge')).toBeNull();
    expect(screen.queryByTitle(/edit/i)).toBeNull();
  });
});

describe('text modes', () => {
  it('view mode shows the rendered text and nothing can be edited', () => {
    const { container } = render(
      <TextView path="Index.md" text="# Hi" writable mode="view" onChange={() => undefined} />,
    );
    expect(container.querySelector('.cm-editor')).toBeNull();
    expect(screen.getByRole('heading', { name: 'Hi' })).toBeInTheDocument();
    expect(container.querySelector('input')).toBeNull();
  });
});

describe('link suggestions', () => {
  it('Tab picks the suggestion and leaves the cursor inside the brackets', async () => {
    const { container } = render(<TextView path="Index.md" text="" writable onChange={() => undefined} />);
    await screen.findByRole('textbox', { name: 'Text of Index.md' });
    const view = EditorView.findFromDOM(container.querySelector<HTMLElement>('.cm-editor')!)!;
    view.dispatch({ changes: { from: 0, insert: '[[Gob' }, selection: { anchor: 5 } });
    startCompletion(view);
    await vi.waitFor(() => expect(currentCompletions(view.state).length).toBeGreaterThan(0));
    // The list ignores keys for a moment after it opens.
    await new Promise((r) => setTimeout(r, 150));
    view.contentDOM.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', keyCode: 9, bubbles: true }));
    expect(view.state.doc.toString()).toBe('[[Goblin]]');
    expect(view.state.selection.main.head).toBe(8);
  });
});
