import { CompletionContext } from '@codemirror/autocomplete';
import { EditorState } from '@codemirror/state';
import { EditorView } from '@codemirror/view';
import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useDocuments } from '../documents/documentStore';
import type { LinkActions } from './linkActions';
import { headingSuggestions, wikiCompletion } from './wikiCompletion';

const files = ['Index.md', 'notes/Goblin.md', 'creatures/Wolf.json', 'tables/Loot.json'];
const actions = { path: 'Index.md', files, writable: true } as LinkActions;

/** Runs the completion with the cursor at `|`; returns the labels. */
async function complete(text: string): Promise<string[] | null> {
  const pos = text.indexOf('|');
  const state = EditorState.create({ doc: text.replace('|', '') });
  const result = await wikiCompletion(() => actions)(new CompletionContext(state, pos, true));
  return result ? result.options.map((o) => o.label) : null;
}

beforeEach(async () => {
  useDocuments.setState({ docs: {} });
  await useCampaign.getState().openFs(
    new MemoryFs('T', {
      'Index.md': '',
      'notes/Goblin.md': '# Goblin\n\n## Tactics\n\n## **Loot**\n\n## Tactics',
      'creatures/Wolf.json': '{}',
      'tables/Loot.json': JSON.stringify({
        type: 'tables',
        version: 1,
        name: 'Loot',
        tables: [
          { id: 'a', name: 'Treasure hoard', rows: [] },
          { id: 'b', name: 'Pocket [junk]', rows: [] },
          { id: 'c', name: 'Trinkets', rows: [] },
        ],
      }),
    }),
    'folder',
  );
});

describe('headingSuggestions', () => {
  it('lists the headings once each, without markup', () => {
    expect(headingSuggestions('# A\n\n## B *x*\n\n## B *x*\n\ntext')).toEqual(['A', 'B x']);
  });
});

describe('wikiCompletion', () => {
  it('overwrites the word a wrapped selection left behind the cursor', async () => {
    // "open" was selected and "[[" typed: "[[open]]" with the cursor behind the brackets.
    const doc = 'a [[open]] b';
    const view = new EditorView({ state: EditorState.create({ doc, selection: { anchor: 4 } }) });
    const result = await wikiCompletion(() => actions)(new CompletionContext(view.state, 4, true));
    const option = result!.options.find((o) => o.label.includes('Goblin'));
    (option!.apply as (v: EditorView, c: unknown, from: number, to: number) => void)(view, option, 4, 4);
    expect(view.state.doc.toString()).toMatch(/^a \[\[[^\]]*Goblin\]\] b$/);
    view.destroy();
  });

  it('completes the table names of a Random Tables file after #', async () => {
    expect(await complete('[[Loot#|')).toEqual(['Treasure hoard', 'Trinkets']);
  });

  it('completes file names after [[', async () => {
    expect(await complete('see [[|')).toEqual(['Goblin', 'Index', 'Loot', 'Wolf']);
    expect(await complete('plain |')).toBeNull();
  });

  it('completes the headings of the note named before #, read from the campaign', async () => {
    expect(await complete('[[Goblin#|')).toEqual(['Goblin', 'Tactics', 'Loot']);
  });

  it('completes the headings of the open text itself for [[#', async () => {
    expect(await complete('# Mine\n\n## Other\n\n[[#|')).toEqual(['Mine', 'Other']);
  });

  it('uses the text of an open document and offers nothing for other file types or missing notes', async () => {
    useDocuments.setState({ docs: { 'notes/Goblin.md': { text: '# Edited' } } as never });
    expect(await complete('[[goblin#|')).toEqual(['Edited']);
    expect(await complete('[[Wolf#|')).toBeNull();
    expect(await complete('[[Nope#|')).toBeNull();
  });
});
