import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { registerExtension, unregisterExtension } from '../../systems/registry';
import { useCampaignSystem } from '../../systems/campaignSystem';
import { DEFAULT_CAMPAIGN_CONFIG } from '../../systems/campaignConfig';
import type { CreatureSource } from '../../systems/types';
import type { StatSheet } from '../../types/statSheet';
import { newStatSheet } from '../../types/statSheet';
import { CreatureSourceDialog } from './CreatureSourceDialog';
import { closeCreatures, openCreatures } from '../srd/creaturePicker';
import { useSourceData, useSourcePrefs } from './creatureSources';
import { SourceDataControls } from './SourceData';

// The stored creatures live in IndexedDB, which jsdom lacks: a map stands in for it.
const stored = new Map<unknown, unknown>();
vi.mock('idb-keyval', async (importOriginal) => ({
  ...(await importOriginal<typeof import('idb-keyval')>()),
  get: vi.fn(async (key: unknown) => stored.get(key)),
  set: vi.fn(async (key: unknown, value: unknown) => void stored.set(key, value)),
  del: vi.fn(async (key: unknown) => void stored.delete(key)),
}));

const creature = (name: string) => ({ ...newStatSheet(name), kind: 'creature' }) as StatSheet;
const run = vi.fn();
const search = vi.fn();
const source: CreatureSource = {
  id: 'demo-download',
  name: 'Demo Bestiary',
  description: 'Test',
  download: { from: 'example.org/bestiary', note: 'Two monsters.', run },
  search,
  parseFile: (_name, text) => [creature(text)],
};

beforeEach(() => {
  stored.clear();
  run.mockReset().mockImplementation(async (_options, onProgress: (d: number, t: number) => void) => {
    onProgress(2, 2);
    return [creature('Goblin Warrior'), creature('Zombie')];
  });
  search.mockReset().mockResolvedValue([]);
  useSourcePrefs.setState({ options: {}, last: null, setup: {} });
  useSourceData.setState({ sources: {} });
  registerExtension({ id: 'demodl', name: 'Demo', description: '', systems: [], creatureSources: [source] });
  useCampaignSystem.setState({ config: { version: 1, system: 'generic', extensions: { demodl: true } } });
  HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
});
afterEach(() => {
  act(() => closeCreatures());
  unregisterExtension('demodl');
  useCampaignSystem.setState({ config: DEFAULT_CAMPAIGN_CONFIG });
});

describe('a creature source with standard data', () => {
  it('asks on first use, downloads the standard data and then searches it on this device', async () => {
    render(<CreatureSourceDialog />);
    act(() => openCreatures({ target: 'file', parent: '' }, 'sources'));
    const choice = await screen.findByRole('group', { name: 'Get the Demo Bestiary creatures' });
    expect(choice).toHaveTextContent('example.org/bestiary');
    expect(choice).toHaveTextContent('Two monsters.');
    fireEvent.click(screen.getByRole('button', { name: /Use the standard Demo Bestiary/ }));
    expect(await screen.findByText('Zombie')).toBeInTheDocument();
    expect(run).toHaveBeenCalledTimes(1);
    expect(useSourcePrefs.getState().setup['demo-download']).toBe('standard');
    // Stored data is searched locally: the online search is not used.
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search Demo Bestiary' }), { target: { value: 'gob' } });
    await waitFor(() => expect(screen.queryByText('Zombie')).toBeNull());
    expect(screen.getByText('Goblin Warrior')).toBeInTheDocument();
    expect(search).not.toHaveBeenCalled();
  });

  it('shows what is stored, and updates or removes it (the settings controls)', async () => {
    render(<SourceDataControls source={source} />);
    expect(await screen.findByText('No creatures on this device yet.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Download the standard Demo Bestiary/ }));
    expect(await screen.findByText(/2 creatures on this device \(standard data downloaded/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Update standard data/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Remove 2 stored/ }));
    expect(await screen.findByText('No creatures on this device yet.')).toBeInTheDocument();
  });

  it('reports a failed download and keeps asking', async () => {
    run.mockRejectedValue(new Error('offline'));
    render(<CreatureSourceDialog />);
    act(() => openCreatures({ target: 'file', parent: '' }, 'sources'));
    fireEvent.click(await screen.findByRole('button', { name: /Use the standard Demo Bestiary/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not download Demo Bestiary: offline');
    expect(screen.getByRole('group', { name: 'Get the Demo Bestiary creatures' })).toBeInTheDocument();
  });
});
