import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { FeatureLibraryDialog } from './FeatureLibraryDialog';
import { MenuHost } from '../../app/menu/MenuHost';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { FEATURE_LIBRARY_FILE, useFeatureLibrary } from './featureLibrary';
import { Toolbar } from '../../app/layout/Toolbar';
import { ConfirmDialog } from '../../app/dialogs/ConfirmDialog';

let fs: MemoryFs;

beforeEach(async () => {
  localStorage.clear();
  fs = new MemoryFs('Test', {});
  await useCampaign.getState().openFs(fs, 'folder');
  useFeatureLibrary.setState({ campaign: [], global: [], error: null });
});

function renderSheet(sheet: StatSheet) {
  const onChange = vi.fn();
  render(
    <>
      <StatSheetView path="a.json" sheet={sheet} mode="edit" writable onChange={onChange} />
      <FeatureLibraryDialog />
      <MenuHost />
    </>,
  );
  return onChange;
}

describe('feature library dialog', () => {
  it('saves a feature from one sheet and adds it to another', async () => {
    const elf = { ...newStatSheet('Aria'), features: [{ name: 'Darkvision', description: '60 ft.', source: 'Elf' }] };
    renderSheet(elf);
    fireEvent.click(screen.getByRole('button', { name: 'Save Darkvision to the library' }));
    await act(async () => fireEvent.click(screen.getByRole('menuitem', { name: 'Save to global library' })));
    expect(screen.getByText('Saved to global library')).toBeInTheDocument();
    expect(useFeatureLibrary.getState().global).toHaveLength(1);

    cleanup();
    const onChange = renderSheet(newStatSheet('Borin'));
    fireEvent.click(screen.getByRole('button', { name: 'Add from library' }));
    expect(screen.getByRole('heading', { name: 'Add from library', hidden: true })).toBeInTheDocument();
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search features', hidden: true }), {
      target: { value: 'dark' },
    });
    await act(async () => fireEvent.click(screen.getByRole('button', { name: /^Darkvision/, hidden: true })));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ features: [{ name: 'Darkvision', description: '60 ft.', source: 'Elf' }] }),
    );
    // The global feature was copied into the campaign library.
    expect(useFeatureLibrary.getState().campaign.map((f) => f.name)).toEqual(['Darkvision']);
    expect(await fs.exists(FEATURE_LIBRARY_FILE)).toBe(true);
  });

  it('edits both libraries from the toolbar', async () => {
    useFeatureLibrary.setState({ global: [{ name: 'Rage', description: 'Old' }] });
    render(
      <>
        <Toolbar />
        <FeatureLibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Feature library' }));
    const campaign = screen.getByRole('region', { name: 'This campaign', hidden: true });

    // New campaign feature.
    fireEvent.click(within(campaign).getByRole('button', { name: 'New feature', hidden: true }));
    fireEvent.change(within(campaign).getByRole('textbox', { name: 'Name', hidden: true }), {
      target: { value: 'Pack Tactics' },
    });
    fireEvent.change(within(campaign).getByRole('textbox', { name: 'Description', hidden: true }), {
      target: { value: 'Advantage near allies.' },
    });
    await act(async () => fireEvent.click(within(campaign).getByRole('button', { name: 'Save', hidden: true })));
    expect(useFeatureLibrary.getState().campaign).toEqual([
      { name: 'Pack Tactics', description: 'Advantage near allies.' },
    ]);
    expect(await fs.exists(FEATURE_LIBRARY_FILE)).toBe(true);

    // Edit (and rename) a global feature.
    const global = screen.getByRole('region', { name: 'All campaigns', hidden: true });
    fireEvent.click(within(global).getByRole('button', { name: /^Rage/, hidden: true }));
    fireEvent.change(within(global).getByRole('textbox', { name: 'Name', hidden: true }), {
      target: { value: 'Rage (2024)' },
    });
    await act(async () => fireEvent.click(within(global).getByRole('button', { name: 'Save', hidden: true })));
    expect(useFeatureLibrary.getState().global).toEqual([{ name: 'Rage (2024)', description: 'Old' }]);

    // Copy the campaign feature to the global library.
    await act(async () =>
      fireEvent.click(screen.getByRole('button', { name: 'Copy Pack Tactics to the global library', hidden: true })),
    );
    expect(useFeatureLibrary.getState().global.map((f) => f.name)).toEqual(['Pack Tactics', 'Rage (2024)']);
  });

  it('asks before deleting a library entry and keeps it when cancelled', async () => {
    useFeatureLibrary.setState({ global: [{ name: 'Rage', description: '' }] });
    render(
      <>
        <Toolbar />
        <FeatureLibraryDialog />
        <ConfirmDialog />
      </>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Feature library' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete Rage from the library', hidden: true }));
    expect(
      screen.getByRole('heading', { name: 'Delete “Rage” from the global library?', hidden: true }),
    ).toBeInTheDocument();
    expect(screen.getByText(/cannot be undone/)).toBeInTheDocument();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Cancel', hidden: true })));
    expect(useFeatureLibrary.getState().global).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'Delete Rage from the library', hidden: true }));
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Delete for good', hidden: true })));
    expect(useFeatureLibrary.getState().global).toHaveLength(0);
  });
});
