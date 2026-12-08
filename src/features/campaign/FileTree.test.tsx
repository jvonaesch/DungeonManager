import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FileTree } from './FileTree';
import { useCampaign } from './campaignStore';
import { useTreeUi } from './treeUi';
import { MemoryFs } from './fs/memoryFs';

beforeEach(async () => {
  await useCampaign
    .getState()
    .openFs(new MemoryFs('Test', { 'creatures/goblin.json': '{}', 'notes.json': '{}' }), 'folder');
  useTreeUi.setState({ edit: null });
});

describe('FileTree', () => {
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
});
