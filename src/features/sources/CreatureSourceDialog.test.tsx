import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { CreatureSourceDialog } from './CreatureSourceDialog';
import { LibraryContent } from '../library/LibraryDialog';
import { closeCreatures, openCreatures } from '../srd/creaturePicker';
import { registerExtension, unregisterExtension } from '../../systems/registry';
import { useCampaignSystem } from '../../systems/campaignSystem';
import { DEFAULT_CAMPAIGN_CONFIG } from '../../systems/campaignConfig';
import type { CreatureSource } from '../../systems/types';
import type { StatSheet } from '../../types/statSheet';
import { newStatSheet } from '../../types/statSheet';
import { creatureSearchNow } from './openCreatureSearch';
import { useSourcePrefs } from './creatureSources';

const search = vi.fn();
const load = vi.fn();
const source: CreatureSource = {
  id: 'demo-source',
  name: 'Demo Compendium',
  description: 'Test',
  attribution: 'Demo licence note.',
  options: [{ id: 'repo', label: 'Repository', type: 'text', default: 'a/b' }],
  search,
  load,
};

beforeEach(() => {
  search.mockReset().mockResolvedValue([
    { key: 'g', name: 'Goblin Warrior', summary: 'Goblins' },
    { key: 'z', name: 'Zombie', summary: 'Undead' },
  ]);
  load
    .mockReset()
    .mockImplementation(
      async (hit: { name: string }) => ({ ...newStatSheet(hit.name), kind: 'creature' }) as StatSheet,
    );
  useSourcePrefs.setState({ options: {}, last: null });
  registerExtension({ id: 'demoext', name: 'Demo', description: '', systems: [], creatureSources: [source] });
  // The extension is on in a campaign of its own system; here it is switched on explicitly.
  useCampaignSystem.setState({ config: { version: 1, system: 'generic', extensions: { demoext: true } } });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
});
afterEach(() => {
  act(() => closeCreatures());
  unregisterExtension('demoext');
  useCampaignSystem.setState({ config: DEFAULT_CAMPAIGN_CONFIG });
});

describe('the creature search of the campaign', () => {
  it('is the D&D SRD by default and the sources of an active extension otherwise', () => {
    useCampaignSystem.setState({ config: DEFAULT_CAMPAIGN_CONFIG });
    expect(creatureSearchNow()).toMatchObject({ available: true, label: 'From SRD…' });
    useCampaignSystem.setState({ config: { version: 1, system: 'generic', extensions: { demoext: true } } });
    expect(creatureSearchNow()).toMatchObject({ available: true, label: 'From Demo Compendium…' });
    useCampaignSystem.setState({ config: { version: 1, system: 'generic' } });
    expect(creatureSearchNow().available).toBe(false);
  });
});

describe('CreatureSourceDialog', () => {
  it('searches the source, loads the chosen creature and hands it to the request', async () => {
    const onAdd = vi.fn();
    render(<CreatureSourceDialog />);
    act(() => openCreatures({ target: 'initiative', canSaveSheet: false, onAdd }, 'sources'));
    expect(screen.getByRole('heading', { name: 'Add a creature from Demo Compendium' })).toBeInTheDocument();
    await screen.findByText('Goblin Warrior');
    expect(search).toHaveBeenLastCalledWith('', { repo: 'a/b' }, expect.anything());
    expect(screen.getByText('Demo licence note.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Goblin Warrior/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Add to initiative/ }));
    expect(load).toHaveBeenCalledWith(expect.objectContaining({ key: 'g' }), { repo: 'a/b' }, expect.anything());
    expect(onAdd).toHaveBeenCalledWith(expect.objectContaining({ name: 'Goblin Warrior' }), 1, false);
  });

  it('searches again with the typed text and with a changed option', async () => {
    render(<CreatureSourceDialog />);
    act(() => openCreatures({ target: 'file', parent: '' }, 'sources'));
    await screen.findByText('Zombie');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Demo Compendium' }), { target: { value: 'zom' } });
    await waitFor(() => expect(search).toHaveBeenLastCalledWith('zom', { repo: 'a/b' }, expect.anything()));
    fireEvent.click(screen.getByText('Source settings and data'));
    fireEvent.change(screen.getByLabelText('Repository'), { target: { value: 'c/d' } });
    await waitFor(() => expect(search).toHaveBeenLastCalledWith('zom', { repo: 'c/d' }, expect.anything()));
  });

  it('shows an error and a retry when the source cannot be reached', async () => {
    search.mockRejectedValueOnce(new Error('offline'));
    render(<CreatureSourceDialog />);
    act(() => openCreatures({ target: 'file', parent: '' }, 'sources'));
    expect(await screen.findByRole('alert')).toHaveTextContent('offline');
    fireEvent.click(screen.getByRole('button', { name: /Try again/ }));
    await screen.findByText('Zombie');
  });
});

describe('the stat sheets of the library', () => {
  it('switch between the saved sheets and the source search, like the SRD search', async () => {
    const onPick = vi.fn();
    render(<LibraryContent fixedKind="sheets" onPick={onPick} />);
    expect(screen.queryByRole('button', { name: /From Demo Compendium/ })).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Search Demo Compendium' }));
    fireEvent.click(await screen.findByRole('button', { name: /Goblin Warrior/ }));
    fireEvent.click(await screen.findByRole('button', { name: /Use this creature/ }));
    expect(onPick).toHaveBeenCalledWith(expect.objectContaining({ name: 'Goblin Warrior' }), undefined, {
      from: 'srd',
    });
    fireEvent.click(screen.getByRole('radio', { name: 'Saved' }));
    expect(screen.queryByText('Goblin Warrior')).toBeNull();
  });
});
