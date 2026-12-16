import { beforeEach, describe, expect, it } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { newCardIndex } from '../../types/cardIndex';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useFeatureLibrary } from '../library/featureLibrary';
import { useItemLibrary } from '../library/itemLibrary';
import { useSettings, defaultSettings } from '../settings/settingsStore';
import { SrdDropDialog } from './SrdDropDialog';
import { SRD_DRAG_TYPE, readSrdDrag, srdDragProps } from './srdDrag';
import { chooseSrdDrop, dropSrdEntry, srdDropChoices, srdDropWithoutAsking, useSrdDropRequest } from './srdDrop';
import type { SrdEntry } from './SrdSearch';
import { newStatSheet } from '../../types/statSheet';

const feature: SrdEntry = { kind: 'features', entry: { name: 'Darkvision', description: '60 ft.' } };
const rope: SrdEntry = {
  kind: 'equipment',
  entry: { name: 'Rope', quantity: 1, notes: 'Hempen', description: 'Adventuring gear' },
};
const goblin: SrdEntry = {
  kind: 'monsters',
  entry: { sheet: { ...newStatSheet('Goblin'), kind: 'creature' } as never, description: 'Small humanoid' },
};
const index = newCardIndex('Index');

beforeEach(async () => {
  cleanup();
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useSrdDropRequest.setState({ request: null });
  await useCampaign.getState().openFs(new MemoryFs('Test', {}), 'folder');
  useFeatureLibrary.setState({ campaign: [], global: [], error: null });
  useItemLibrary.setState({ campaign: [], global: [], error: null });
});

describe('SRD drag data', () => {
  it('round-trips and rejects other text', () => {
    expect(readSrdDrag(JSON.stringify({ kind: 'features', entry: feature.entry }))?.kind).toBe('features');
    expect(readSrdDrag('nope')).toBeNull();
    expect(readSrdDrag(JSON.stringify({ kind: 'other', entry: { name: 'x' } }))).toBeNull();
  });

  it('also carries the library types for features, so stat sheets copy it', () => {
    const store: Record<string, string> = {};
    const props = srdDragProps(feature);
    props.onDragStart({ dataTransfer: { setData: (t: string, v: string) => (store[t] = v) } } as never);
    expect(Object.keys(store)).toContain(SRD_DRAG_TYPE);
    expect(Object.keys(store)).toHaveLength(2);
  });

  it('leaves the search text out of dragged items', () => {
    const store: Record<string, string> = {};
    srdDragProps(rope).onDragStart({ dataTransfer: { setData: (t: string, v: string) => (store[t] = v) } } as never);
    const item = Object.values(store).find((v) => 'item' in JSON.parse(v))!;
    expect(JSON.parse(item).item).not.toHaveProperty('description');
    // For the file tree: an unlinked item file (no scope).
    const file = JSON.parse(store['application/x-dungeon-manager-library-entry']);
    expect(file).toMatchObject({ kind: 'items', entry: { name: rope.entry.name } });
    expect(file.scope).toBeUndefined();
  });
});

describe('choices', () => {
  it('offers a file only where a document type exists', () => {
    expect(srdDropChoices('features')).toEqual(['card', 'library']);
    expect(srdDropChoices('spells')).toEqual(['card', 'library']);
    expect(srdDropChoices('equipment')).toEqual(['card', 'file', 'library']);
    expect(srdDropChoices('monsters')).toEqual(['file']);
  });

  it('skips the popup for the default, or when there is only one way', () => {
    expect(srdDropWithoutAsking('features', 'ask')).toBeNull();
    expect(srdDropWithoutAsking('features', 'library')).toBe('library');
    expect(srdDropWithoutAsking('features', 'file')).toBeNull();
    expect(srdDropWithoutAsking('monsters', 'ask')).toBe('file');
  });
});

describe('dropping', () => {
  it('stores a feature in a card', async () => {
    const next = await dropSrdEntry(index, 'cards/i.json', feature, 'card');
    expect(next.cards[0]).toMatchObject({ kind: 'feature', name: 'Darkvision', description: '60 ft.' });
    expect(next.cards[0]).not.toHaveProperty('link');
  });

  it('saves a feature to the campaign library and links the card', async () => {
    const next = await dropSrdEntry(index, 'cards/i.json', feature, 'library');
    expect(useFeatureLibrary.getState().campaign.map((f) => f.name)).toEqual(['Darkvision']);
    expect(next.cards[0]).toMatchObject({ kind: 'feature', link: { library: 'Darkvision', sync: true } });
  });

  it('creates an item file next to the index and links the item card to it', async () => {
    const next = await dropSrdEntry(newCardIndex('I'), 'cards/i.json', rope, 'file');
    const card = next.cards[0];
    expect(card).toMatchObject({ kind: 'item', name: 'Rope', link: { file: 'cards/Rope.json', sync: true } });
    const fs = useCampaign.getState().fs!;
    expect(JSON.parse((await fs.readText('cards/Rope.json')).text)).toMatchObject({
      type: 'item',
      name: 'Rope',
      notes: 'Hempen',
    });
  });

  it('creates a stat sheet file for a creature and adds a stat card', async () => {
    const next = await dropSrdEntry(index, 'cards/i.json', goblin, 'file');
    expect(next.cards[0]).toMatchObject({ kind: 'stat', file: 'cards/Goblin.json' });
  });

  it('stores an item without the search text', async () => {
    const next = await dropSrdEntry(index, 'cards/i.json', rope, 'card');
    expect(next.cards[0]).toMatchObject({ kind: 'item', name: 'Rope', notes: 'Hempen' });
    expect(next.cards[0]).not.toHaveProperty('description');
  });
});

describe('item prose', () => {
  const hammer: SrdEntry = {
    kind: 'equipment',
    entry: { name: 'Warhammer', quantity: 1, notes: 'Weapon, rare', description: 'search text', text: 'It glows.' },
  };
  const prose = 'Weapon, rare\n\nIt glows.';

  it('keeps the prose in every way an SRD item is imported', async () => {
    const dragged: Record<string, string> = {};
    srdDragProps(hammer).onDragStart({
      dataTransfer: { setData: (t: string, v: string) => (dragged[t] = v) },
    } as never);
    const item = JSON.parse(Object.entries(dragged).find(([t]) => t !== SRD_DRAG_TYPE)![1]).item;
    expect(item.notes).toBe(prose);
    expect(item).not.toHaveProperty('text');
    expect((await dropSrdEntry(index, 'cards/i.json', hammer, 'card')).cards[0]).toMatchObject({ notes: prose });
    expect((await dropSrdEntry(index, 'cards/i.json', hammer, 'library')).cards[0]).toMatchObject({ notes: prose });
    await dropSrdEntry(newCardIndex('I'), 'cards/i.json', hammer, 'file');
    const fs = useCampaign.getState().fs!;
    expect(JSON.parse((await fs.readText('cards/Warhammer.json')).text)).toMatchObject({ notes: prose });
  });
});

describe('the popup', () => {
  it('asks, and remembers the choice as the default when asked to', async () => {
    render(<SrdDropDialog />);
    let result: Promise<string | null> = Promise.resolve(null);
    act(() => {
      result = chooseSrdDrop(rope);
    });
    await screen.findByText('What should the dropped item become?');
    fireEvent.click(screen.getByRole('checkbox', { hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: /Save to the campaign library/, hidden: true }));
    await expect(result).resolves.toBe('library');
    expect(useSettings.getState().srdDrop).toBe('library');
    // Now it no longer asks.
    await expect(chooseSrdDrop(rope)).resolves.toBe('library');
  });

  it('shows no create-file choice for a spell and does not remember by default', async () => {
    render(<SrdDropDialog />);
    let result: Promise<string | null> = Promise.resolve(null);
    act(() => {
      result = chooseSrdDrop({ kind: 'spells', entry: { name: 'Fireball', level: 3 } as never });
    });
    await waitFor(() => expect(screen.getByRole('button', { name: /Store in the card/, hidden: true })).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Create/, hidden: true })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Store in the card/, hidden: true }));
    await expect(result).resolves.toBe('card');
    expect(useSettings.getState().srdDrop).toBe('ask');
  });

  it('answers null when closed', async () => {
    render(<SrdDropDialog />);
    let result: Promise<string | null> = Promise.resolve('x');
    act(() => {
      result = chooseSrdDrop(feature);
    });
    await screen.findByRole('button', { name: /Store in the card/, hidden: true });
    act(() => useSrdDropRequest.getState().request!.resolve(null));
    await expect(result).resolves.toBeNull();
  });
});
