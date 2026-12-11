import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { createNamed, resetNaming } from './namedFiles';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { newStatSheet } from '../../types/statSheet';

let fs: MemoryFs;
beforeEach(async () => {
  resetNaming();
  fs = new MemoryFs('Test', { 'Goblin.json': '{}' });
  await useCampaign.getState().openFs(fs, 'folder');
});

describe('files created from the toolbar', () => {
  it('focus and select their name in the view, and the file is renamed after the name once it is left', async () => {
    const path = (await createNamed('statSheet'))!;
    expect(path).toBe('New stat sheet.json');
    render(
      <StatSheetView path={path} sheet={newStatSheet('New stat sheet')} mode="edit" writable onChange={() => {}} />,
    );
    const name = screen.getByRole('textbox', { name: 'Name' }) as HTMLInputElement;
    expect(name).toHaveFocus();
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, 'New stat sheet'.length]);
    // "Goblin" is taken, so the file becomes "Goblin 2".
    fireEvent.blur(name, { target: { value: 'Goblin' } });
    await waitFor(async () => expect(await fs.exists('Goblin 2.json')).toBe(true));
    expect(await fs.exists(path)).toBe(false);
  });

  it('leave other files alone', async () => {
    render(
      <StatSheetView path="Goblin.json" sheet={newStatSheet('Goblin')} mode="edit" writable onChange={() => {}} />,
    );
    expect(screen.queryByRole('textbox', { name: 'Name' })).toBeNull();
    fireEvent.click(screen.getByRole('heading', { level: 2, name: 'Goblin' }));
    const name = screen.getByRole('textbox', { name: 'Name' });
    fireEvent.blur(name, { target: { value: 'Orc' } });
    await new Promise((r) => setTimeout(r, 20));
    expect(await fs.exists('Goblin.json')).toBe(true);
  });
});
