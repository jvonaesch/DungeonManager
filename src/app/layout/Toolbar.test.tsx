import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Toolbar } from './Toolbar';
import { useCampaign } from '../../features/campaign/campaignStore';
import { MemoryFs } from '../../features/campaign/fs/memoryFs';
import { resetNaming } from '../../features/documents/namedFiles';

let fs: MemoryFs;
beforeEach(async () => {
  resetNaming();
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('toolbar new-file buttons', () => {
  it('creates an initiative, stat sheet, party or card index file right away under a free default name', async () => {
    render(<Toolbar />);
    fireEvent.click(screen.getByRole('button', { name: 'New stat sheet' }));
    await waitFor(async () => expect(await fs.exists('New stat sheet.json')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'New stat sheet' }));
    await waitFor(async () => expect(await fs.exists('New stat sheet 2.json')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'New initiative' }));
    await waitFor(async () => expect(await fs.exists('New initiative.json')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'New party' }));
    await waitFor(async () => expect(await fs.exists('New party.json')).toBe(true));
    fireEvent.click(screen.getByRole('button', { name: 'New card index' }));
    await waitFor(async () => expect(await fs.exists('New card index.json')).toBe(true));
    // Random tables and spell lists are still supported, but not offered any more.
    expect(screen.queryByRole('button', { name: 'New random tables' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New spell list' })).toBeNull();
  });
});
