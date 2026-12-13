import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useDocuments } from '../documents/documentStore';
import { focusAnchor } from './focusAnchor';
import { useTableFocus } from './tableFocus';

const spells = JSON.stringify({
  type: 'spellList',
  version: 1,
  name: 'Spells',
  spells: [{ id: 's1', name: 'Fireball', level: 3 }],
});

beforeEach(async () => {
  useDocuments.setState({ docs: {} });
  useTableFocus.setState({ pending: {} });
  await useCampaign.getState().openFs(new MemoryFs('T', { 'Spells.json': spells, 'Note.md': '# Note' }), 'folder');
});

describe('focusAnchor', () => {
  it('asks the view of a spell list to show the spell a link names', async () => {
    await focusAnchor('Spells.json', 'fireball');
    expect(useTableFocus.getState().pending['Spells.json']).toBe('s1');
  });

  it('does nothing for a missing card or a note', async () => {
    await focusAnchor('Spells.json', 'Nope');
    await focusAnchor('Note.md', 'Note');
    expect(useTableFocus.getState().pending).toEqual({});
  });
});
