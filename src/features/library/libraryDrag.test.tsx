import { beforeEach, describe, expect, it } from 'vitest';
import { cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import { LibraryContent } from './LibraryDialog';
import { libraryDragData, libraryDragEntries } from './libraryDrag';
import {
  LIBRARY_ENTRY_DRAG_TYPE,
  LIBRARY_SHEET_DRAG_TYPE,
  fileFromLibraryEntry,
  libraryEntryDragJson,
  readLibraryEntryDrag,
} from './libraryFiles';
import { newStatSheet } from '../../types/statSheet';
import { useFeatureLibrary } from './featureLibrary';
import { useSettings } from '../settings/settingsStore';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { FEATURE_DRAG_TYPE, readFeatureDrag, readItemDrag, ITEM_DRAG_TYPE } from '../cards/cardEdits';
import { readSpellDrag, SPELL_DRAG_TYPE } from '../spell-list/spellListEdits';
import { readTableDrag, TABLE_DRAG_TYPE } from '../tables/tableEdits';

beforeEach(async () => {
  cleanup();
  localStorage.clear();
  await useCampaign.getState().openFs(new MemoryFs('Test', {}), 'folder');
  useFeatureLibrary.setState({
    campaign: [],
    global: [{ name: 'Darkvision', description: '60 ft.' }],
    error: null,
  });
});

describe('library drag data', () => {
  it('is read by the receivers of the same things from files, with no file', () => {
    const feature = libraryDragData('features', { name: 'Darkvision' });
    expect(readFeatureDrag(feature!.json)).toMatchObject({ file: '', feature: { name: 'Darkvision' } });
    const item = libraryDragData('items', { name: 'Rope' });
    expect(item!.type).toBe(ITEM_DRAG_TYPE);
    expect(readItemDrag(item!.json)).toMatchObject({ file: '', item: { name: 'Rope', quantity: 1 } });
    const spell = libraryDragData('spells', { name: 'Fireball' });
    expect(readSpellDrag(spell!.json)).toMatchObject({ file: '', spell: { name: 'Fireball' } });
    const table = libraryDragData('tables', { name: 'Loot', rows: [{ text: 'Gold' }] } as never);
    expect(readTableDrag(table!.json)?.table.rows).toEqual([{ id: 'row-0', text: 'Gold' }]);
  });

  it('carries a synced link to the library entry by default, unless the setting is off', () => {
    const feature = libraryDragData('features', { name: 'Darkvision' }, 'global');
    expect(readFeatureDrag(feature!.json)?.feature.link).toEqual({ global: 'Darkvision', sync: true });
    const item = libraryDragData('items', { name: 'Rope' });
    expect(readItemDrag(item!.json)?.item.link).toEqual({ library: 'Rope', sync: true });
    const spell = libraryDragData('spells', { name: 'Fireball' }, 'global');
    expect(readSpellDrag(spell!.json)?.spell.link).toEqual({ global: 'Fireball', sync: true });
    useSettings.getState().update({ linkLibraryDrops: false });
    const plain = libraryDragData('features', { name: 'Darkvision' });
    expect(readFeatureDrag(plain!.json)?.feature.link).toBeUndefined();
    expect(readSpellDrag(libraryDragData('spells', { name: 'Fireball' })!.json)?.spell.link).toBeUndefined();
    useSettings.getState().reset();
  });

  it('has none of its own for stat sheets, which are only dragged as file types', () => {
    expect(libraryDragData('sheets', { name: 'Goblin' })).toBeNull();
    expect(libraryDragEntries('sheets', { name: 'Goblin' }).map((d) => d.type)).toEqual([
      LIBRARY_ENTRY_DRAG_TYPE,
      LIBRARY_SHEET_DRAG_TYPE,
    ]);
    expect(libraryDragEntries('features', { name: 'Darkvision' }).map((d) => d.type)).toEqual([FEATURE_DRAG_TYPE]);
  });

  it('makes files from items and stat sheets only', () => {
    const file = (kind: 'items' | 'sheets', entry: object) =>
      fileFromLibraryEntry(readLibraryEntryDrag(libraryEntryDragJson(kind, entry))!)!;
    expect(file('items', { name: 'Rope', notes: 'Hemp' }).data).toMatchObject({
      type: 'item',
      name: 'Rope',
      notes: 'Hemp',
    });
    expect(file('sheets', { ...newStatSheet('Orc') }).data).toMatchObject({ type: 'statSheet', name: 'Orc' });
    expect(readLibraryEntryDrag(JSON.stringify({ kind: 'tables', entry: { name: 'Loot' } }))).toBeNull();
    expect(libraryDragEntries('tables', { name: 'Loot' }).map((d) => d.type)).toEqual([TABLE_DRAG_TYPE]);
    expect(readLibraryEntryDrag('nope')).toBeNull();
  });
});

describe('library list', () => {
  it('drags entries only when asked to (the tab)', () => {
    const { unmount } = render(<LibraryContent />);
    expect(screen.getAllByRole('button', { name: /Darkvision/ })[0].closest('li')).not.toHaveAttribute('draggable');
    unmount();
    render(<LibraryContent draggable />);
    const row = screen.getAllByRole('button', { name: /Darkvision/ })[0].closest('li')!;
    expect(row).toHaveAttribute('draggable', 'true');
    const store: Record<string, string> = {};
    const event = createEvent.dragStart(row);
    Object.defineProperty(event, 'dataTransfer', {
      value: { setData: (t: string, v: string) => (store[t] = v), effectAllowed: '' },
    });
    fireEvent(row, event);
    expect(readFeatureDrag(store[FEATURE_DRAG_TYPE])?.feature.name).toBe('Darkvision');
    expect(SPELL_DRAG_TYPE in store).toBe(false);
  });
});
