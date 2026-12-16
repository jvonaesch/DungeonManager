import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FileTree } from './FileTree';
import { useCampaign } from './campaignStore';
import { useTreeUi } from './treeUi';
import { MemoryFs } from './fs/memoryFs';
import { useWorkspace } from '../workspace/workspaceStore';
import { DRAG_PATHS_TYPE } from './actions';
import { useConfirmStore } from '../../app/dialogs/confirmStore';
import { undoDelete } from './deleteHistory';
import { useMenuStore } from '../../app/menu/menuStore';
import { LIBRARY_ENTRY_DRAG_TYPE, libraryEntryDragJson } from '../library/libraryFiles';
import { newStatSheet } from '../../types/statSheet';
import { useSettings } from '../settings/settingsStore';

beforeEach(async () => {
  await useCampaign
    .getState()
    .openFs(new MemoryFs('Test', { 'creatures/goblin.json': '{}', 'notes.json': '{}' }), 'folder');
  useTreeUi.setState({ edit: null });
});

describe('FileTree', () => {
  it('right-click on empty space falls back to the root folder menu', () => {
    const { container } = render(<FileTree />);
    fireEvent.contextMenu(container.querySelector('.file-tree-root')!);
    expect(useMenuStore.getState().open?.items.map((i) => (i === 'separator' ? i : i.label))).toEqual([
      'New file',
      'Add from library',
      'New folder',
      'separator',
      'Paste',
    ]);
  });

  it('deletes with the Delete key without asking, and undoDelete brings it back', async () => {
    render(<FileTree />);
    fireEvent.keyDown(screen.getByText('creatures'), { key: 'Delete' });
    expect(useConfirmStore.getState().request).toBeNull();
    await vi.waitFor(() => expect(screen.queryByText('creatures')).not.toBeInTheDocument());
    await undoDelete();
    expect(await screen.findByText('creatures')).toBeInTheDocument();
  });

  it('copies with Ctrl+C and pastes with Ctrl+V into the selected folder', async () => {
    render(<FileTree />);
    fireEvent.keyDown(screen.getByText('notes'), { key: 'c', ctrlKey: true });
    fireEvent.keyDown(screen.getByText('creatures'), { key: 'v', ctrlKey: true });
    await vi.waitFor(async () => expect(await useCampaign.getState().fs!.exists('creatures/notes.json')).toBe(true));
  });

  it('shows files without extension and expands folders on click', () => {
    render(<FileTree />);
    expect(screen.getByText('notes')).toBeInTheDocument();
    expect(screen.queryByText('goblin')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('creatures'));
    expect(screen.getByText('goblin')).toBeInTheDocument();
  });

  it('shows a file type icon per file unless the setting is off', () => {
    const { container } = render(<FileTree />);
    expect(container.querySelectorAll('.file-tree__file-icon')).toHaveLength(1);
    useSettings.setState({ showFileIcons: false });
    const off = render(<FileTree />);
    expect(off.container.querySelectorAll('.file-tree__file-icon')).toHaveLength(0);
    useSettings.setState({ showFileIcons: true });
  });

  it('opens a file in a new tab on Ctrl+Shift, or on every click with the setting on', () => {
    const openFile = vi.spyOn(useWorkspace.getState(), 'openFile').mockImplementation(() => {});
    render(<FileTree />);
    fireEvent.click(screen.getByText('notes'));
    expect(openFile).toHaveBeenLastCalledWith('notes.json', { newTab: false });
    fireEvent.click(screen.getByText('notes'), { ctrlKey: true, shiftKey: true });
    expect(openFile).toHaveBeenLastCalledWith('notes.json', { newTab: true });
    useSettings.setState({ alwaysNewTab: true });
    fireEvent.click(screen.getByText('notes'));
    expect(openFile).toHaveBeenLastCalledWith('notes.json', { newTab: true });
    useSettings.setState({ alwaysNewTab: false });
    openFile.mockRestore();
  });

  it('creates a folder from the inline name field', async () => {
    useTreeUi.setState({ edit: { mode: 'create', parent: '', kind: 'folder' } });
    render(<FileTree />);
    const input = screen.getByPlaceholderText('Folder name');
    fireEvent.change(input, { target: { value: 'Maps' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByText('Maps')).toBeInTheDocument();
  });

  it('renames with F2', async () => {
    render(<FileTree />);
    fireEvent.keyDown(screen.getByText('notes'), { key: 'F2' });
    const input = screen.getByDisplayValue('notes');
    fireEvent.change(input, { target: { value: 'session log' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(await screen.findByText('session log')).toBeInTheDocument();
  });

  it('opens a new stat sheet in edit mode', async () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile });
    useTreeUi.setState({ edit: { mode: 'create', parent: '', kind: 'statSheet' } });
    render(<FileTree />);
    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Bram' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    await vi.waitFor(() => expect(openFile).toHaveBeenCalledWith('Bram.json', { mode: 'edit' }));
  });

  it('selects several rows with Ctrl+click and Shift+click without opening them', () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile });
    render(<FileTree />);
    fireEvent.click(screen.getByText('creatures'));
    fireEvent.click(screen.getByText('notes'), { shiftKey: true });
    expect(useCampaign.getState().selection).toEqual(['creatures', 'creatures/goblin.json', 'notes.json']);
    fireEvent.click(screen.getByText('goblin'), { ctrlKey: true });
    expect(useCampaign.getState().selection).toEqual(['creatures', 'notes.json']);
    expect(screen.getByText('goblin').closest('button')).not.toHaveClass('is-selected');
    expect(screen.getByText('notes').closest('button')).toHaveClass('is-selected');
    expect(openFile).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('notes'));
    expect(useCampaign.getState().selection).toEqual(['notes.json']);
  });

  it('drags the whole selection and moves it into a folder', async () => {
    await useCampaign
      .getState()
      .openFs(new MemoryFs('Test', { 'maps/.keep': '', 'a.json': '{}', 'b.json': '{}' }), 'folder');
    render(<FileTree />);
    fireEvent.click(screen.getByText('a'));
    fireEvent.click(screen.getByText('b'), { ctrlKey: true });
    const data: Record<string, string> = {};
    const dataTransfer = {
      setData: (type: string, value: string) => (data[type] = value),
      getData: (type: string) => data[type] ?? '',
      get types() {
        return Object.keys(data);
      },
    };
    fireEvent.dragStart(screen.getByText('b'), { dataTransfer });
    expect(JSON.parse(data[DRAG_PATHS_TYPE])).toEqual(['a.json', 'b.json']);
    fireEvent.drop(screen.getByText('maps'), { dataTransfer });
    await vi.waitFor(() => expect(useCampaign.getState().selection).toEqual(['maps/a.json', 'maps/b.json']));
  });

  it('turns a library item or stat sheet dropped on a folder, the root or a file into a file', async () => {
    const { container } = render(<FileTree />);
    const data = (kind: 'items' | 'sheets', entry: object) => ({
      types: [LIBRARY_ENTRY_DRAG_TYPE],
      getData: () => libraryEntryDragJson(kind, entry),
    });
    fireEvent.drop(screen.getByText('creatures'), { dataTransfer: data('items', { name: 'Rope', notes: 'Hemp' }) });
    const fs = useCampaign.getState().fs!;
    await vi.waitFor(async () => expect(await fs.exists('creatures/Rope.json')).toBe(true));
    expect(JSON.parse((await fs.readText('creatures/Rope.json')).text)).toMatchObject({ type: 'item', notes: 'Hemp' });
    fireEvent.drop(container.querySelector('.file-tree-root')!, {
      dataTransfer: data('sheets', { ...newStatSheet('Orc'), kind: 'creature' }),
    });
    await vi.waitFor(async () => expect(await fs.exists('Orc.json')).toBe(true));
    expect(JSON.parse((await fs.readText('Orc.json')).text).type).toBe('statSheet');
    // On a file that can't hold it: next to that file.
    fireEvent.drop(screen.getByText('goblin'), { dataTransfer: data('items', { name: 'Net' }) });
    await vi.waitFor(async () => expect(await fs.exists('creatures/Net.json')).toBe(true));
  });

  it('Shift+arrows extend the selection and Ctrl+A selects every shown row', () => {
    render(<FileTree />);
    const state = () => useCampaign.getState();
    state().select('creatures');
    fireEvent.keyDown(screen.getByText('creatures'), { key: 'ArrowDown', shiftKey: true });
    expect(state().selection.length).toBe(2);
    fireEvent.keyDown(screen.getByText('creatures'), { key: 'a', ctrlKey: true });
    expect(state().selection).toEqual(expect.arrayContaining(['creatures', 'notes.json']));
  });

  it('a middle click opens a file in a background tab', () => {
    const open = vi.spyOn(useWorkspace.getState(), 'openFile').mockImplementation(() => undefined);
    useWorkspace.setState({ openFile: open });
    render(<FileTree />);
    fireEvent(screen.getByText('notes'), new MouseEvent('auxclick', { bubbles: true, button: 1 }));
    expect(open).toHaveBeenCalledWith('notes.json', { newTab: 'background' });
  });
});
