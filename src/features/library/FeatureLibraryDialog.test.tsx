import { beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { FeatureLibraryDialog } from './FeatureLibraryDialog';
import { MenuHost } from '../../app/menu/MenuHost';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { newStatSheet, type StatSheet } from '../../types/statSheet';
import { FEATURE_LIBRARY_FILE, useFeatureLibrary } from './featureLibrary';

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
    expect(screen.getByRole('heading', { name: 'Feature library', hidden: true })).toBeInTheDocument();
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
});
