import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FileTree } from './FileTree';
import { useCampaign } from './campaignStore';
import { useTreeUi } from './treeUi';
import { MemoryFs } from './fs/memoryFs';
import { useWorkspace } from '../workspace/workspaceStore';
import { DRAG_PATHS_TYPE } from './actions';
import { useConfirmStore } from '../../app/dialogs/confirmStore';

beforeEach(async () => {
  await useCampaign
    .getState()
    .openFs(new MemoryFs('Test', { 'creatures/goblin.json': '{}', 'notes.json': '{}' }), 'folder');
  useTreeUi.setState({ edit: null });
});

describe('FileTree', () => {
  it('asks before deleting with the Delete key, and keeps the file on cancel', async () => {
    render(<FileTree />);
    fireEvent.keyDown(screen.getByText('creatures'), { key: 'Delete' });
    const request = useConfirmStore.getState().request;
    expect(request?.title).toBe('Delete folder?');
    expect(request?.message).toContain('(1 file)');
    request?.resolve(false);
    useConfirmStore.setState({ request: null });
    await Promise.resolve();
    expect(screen.getByText('creatures')).toBeInTheDocument();

    fireEvent.keyDown(screen.getByText('notes'), { key: 'Delete' });
    expect(useConfirmStore.getState().request?.title).toBe('Delete file?');
    useConfirmStore.getState().request?.resolve(true);
    useConfirmStore.setState({ request: null });
    await vi.waitFor(() => expect(screen.queryByText('notes')).not.toBeInTheDocument());
  });

  it('shows files without extension and expands folders on click', () => {
    render(<FileTree />);
    expect(screen.getByText('notes')).toBeInTheDocument();
    expect(screen.queryByText('goblin')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('creatures'));
    expect(screen.getByText('goblin')).toBeInTheDocument();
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
});
