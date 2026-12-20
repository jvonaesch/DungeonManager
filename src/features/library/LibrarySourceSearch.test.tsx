import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { registerExtension, unregisterExtension } from '../../systems/registry';
import { useCampaignSystem } from '../../systems/campaignSystem';
import { DEFAULT_CAMPAIGN_CONFIG } from '../../systems/campaignConfig';
import type { LibrarySource } from '../../systems/types';
import { LibrarySourceSearch, librarySourceLabel } from './LibrarySourceSearch';

const search = vi.fn();
const load = vi.fn();
const source: LibrarySource = {
  id: 'demo-library',
  name: 'Demo Compendium',
  attribution: 'Demo licence.',
  kinds: ['features', 'items'],
  search,
  load,
};

beforeEach(() => {
  search.mockReset().mockImplementation(async (_kind, query: string) =>
    [
      { key: 'dart', name: 'Black Ash Dart', summary: '1st echelon · consumable' },
      { key: 'wings', name: 'Battle Wings', summary: '4th echelon · trinket' },
    ].filter((h) => h.name.toLowerCase().includes(query.toLowerCase())),
  );
  load.mockReset().mockImplementation(async (_kind, hit: { name: string }) => ({
    name: hit.name,
    quantity: 1,
    notes: `${hit.name} text`,
  }));
  registerExtension({ id: 'demolib', name: 'Demo', description: '', systems: [], librarySources: [source] });
  useCampaignSystem.setState({ config: { version: 1, system: 'generic', extensions: { demolib: true } } });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
});
afterEach(() => {
  unregisterExtension('demolib');
  useCampaignSystem.setState({ config: DEFAULT_CAMPAIGN_CONFIG });
});

describe('LibrarySourceSearch', () => {
  it('lists the entries right away, previews their text and filters them as you type', async () => {
    render(<LibrarySourceSearch kind="items" actions={() => <button type="button">Use it</button>} />);
    expect(await screen.findByText('Black Ash Dart')).toBeTruthy();
    expect(screen.getByText('Battle Wings')).toBeTruthy();
    expect(await screen.findByText('Black Ash Dart text')).toBeTruthy();
    expect(screen.getByText('Demo licence.', { exact: false })).toBeTruthy();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Demo Compendium' }), { target: { value: 'wing' } });
    expect(await screen.findByText('Battle Wings')).toBeTruthy();
    expect(screen.queryByText('Black Ash Dart')).toBeNull();
  });

  it('opens a result in a popup with the actions', async () => {
    render(<LibrarySourceSearch kind="items" actions={() => <button type="button">Use it</button>} />);
    await screen.findByText('Black Ash Dart text');
    fireEvent.click(screen.getByText('Black Ash Dart'));
    expect(await screen.findByText('Use it')).toBeTruthy();
  });

  it('says when the source cannot be reached', async () => {
    search.mockRejectedValue(new Error('offline'));
    render(<LibrarySourceSearch kind="features" actions={() => null} />);
    expect((await screen.findByRole('alert')).textContent).toContain('offline');
  });

  it('names the switch after the source', () => {
    expect(librarySourceLabel([source])).toBe('Search Demo Compendium');
    expect(librarySourceLabel([source, { ...source, id: 'b' }])).toBe('Search the sources');
  });
});
