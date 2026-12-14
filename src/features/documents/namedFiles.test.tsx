import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { createNamed, fileBaseFor, renameWithName, resetNaming } from './namedFiles';
import { useSettings } from '../settings/settingsStore';
import { useDocuments } from './documentStore';
import './references';
import { StatSheetView } from '../stat-sheet/StatSheetView';
import { newStatSheet } from '../../types/statSheet';

let fs: MemoryFs;
beforeEach(async () => {
  resetNaming();
  useSettings.getState().reset();
  useDocuments.setState({ docs: {} });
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
    const name = screen.getByRole('textbox', { name: 'Sheet name' }) as HTMLInputElement;
    expect(name).toHaveFocus();
    expect([name.selectionStart, name.selectionEnd]).toEqual([0, 'New stat sheet'.length]);
    // "Goblin" is taken, so the file becomes "Goblin 2".
    fireEvent.blur(name, { target: { value: 'Goblin' } });
    await waitFor(async () => expect(await fs.exists('Goblin 2.json')).toBe(true));
    expect(await fs.exists(path)).toBe(false);
  });

  it('leave other files alone when renaming files with their documents is off', async () => {
    useSettings.getState().update({ renameFileWithName: false });
    render(
      <StatSheetView path="Goblin.json" sheet={newStatSheet('Goblin')} mode="edit" writable onChange={() => {}} />,
    );
    expect(screen.queryByRole('textbox', { name: 'Sheet name' })).toBeNull();
    fireEvent.click(screen.getByRole('heading', { level: 2, name: 'Goblin' }));
    const name = screen.getByRole('textbox', { name: 'Sheet name' });
    fireEvent.blur(name, { target: { value: 'Orc' } });
    await new Promise((r) => setTimeout(r, 20));
    expect(await fs.exists('Goblin.json')).toBe(true);
  });
});

describe('renaming files with their documents', () => {
  it('renames the file after the name edited at the top of the document', async () => {
    render(
      <StatSheetView path="Goblin.json" sheet={newStatSheet('Goblin')} mode="view" writable onChange={() => {}} />,
    );
    fireEvent.click(screen.getByRole('heading', { level: 2, name: 'Goblin' }));
    fireEvent.blur(screen.getByRole('textbox', { name: 'Sheet name' }), { target: { value: 'Goblin boss' } });
    await waitFor(async () => expect(await fs.exists('Goblin boss.json')).toBe(true));
    expect(await fs.exists('Goblin.json')).toBe(false);
  });

  it('updates the links to the renamed file', async () => {
    fs = new MemoryFs('Test', {
      'creatures/Goblin.json': '{}',
      'Ambush.json': JSON.stringify({ participants: [{ statSheet: 'creatures/Goblin.json' }] }),
      'Party.json': JSON.stringify({ members: [{ statSheet: 'creatures/Goblin.json' }] }),
    });
    await useCampaign.getState().openFs(fs, 'folder');
    await renameWithName('creatures/Goblin.json', 'Goblin boss', 'Goblin');
    await waitFor(async () =>
      expect(JSON.parse((await fs.readText('Ambush.json')).text).participants[0].statSheet).toBe(
        'creatures/Goblin boss.json',
      ),
    );
    expect(JSON.parse((await fs.readText('Party.json')).text).members[0].statSheet).toBe('creatures/Goblin boss.json');
  });

  it('picks a free name on a clash, in any letter case', async () => {
    fs = new MemoryFs('Test', { 'Goblin.json': '{}', 'orc.json': '{}' });
    await useCampaign.getState().openFs(fs, 'folder');
    await renameWithName('Goblin.json', 'Orc', 'Goblin');
    expect(await fs.exists('Orc 2.json')).toBe(true);
    expect(await fs.exists('orc.json')).toBe(true);
  });

  it('leaves the file alone when the name did not change, only its case changed, or the setting is off', async () => {
    await renameWithName('Goblin.json', 'Orc', 'Orc');
    await renameWithName('Goblin.json', 'goblin', 'Goblin');
    useSettings.getState().update({ renameFileWithName: false });
    await renameWithName('Goblin.json', 'Orc', 'Goblin');
    expect(await fs.exists('Goblin.json')).toBe(true);
  });
});

describe('fileBaseFor', () => {
  it('makes a valid file name from a document name', () => {
    expect(fileBaseFor('  Goblin boss  ')).toBe('Goblin boss');
    expect(fileBaseFor('Orc: chief/leader?')).toBe('Orc- chief-leader-');
    expect(fileBaseFor('...hidden.')).toBe('hidden');
    expect(fileBaseFor('Notes.json')).toBe('Notes');
    expect(fileBaseFor('con')).toBe('con-');
    expect(fileBaseFor('a'.repeat(300))).toHaveLength(100);
    expect(fileBaseFor('  ')).toBe('');
  });
});

describe('texts from the toolbar', () => {
  it('are created as .md files and renamed after their title, whatever the setting', async () => {
    useSettings.getState().update({ renameFileWithName: false });
    const path = (await createNamed('text'))!;
    expect(path).toBe('New text.md');
    expect(await fs.exists(path)).toBe(true);
    await renameWithName(path, 'Session 1', 'New text');
    await waitFor(async () => expect(await fs.exists('Session 1.md')).toBe(true));
    expect(await fs.exists(path)).toBe(false);
  });
});
