import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { useUi } from '../../app/uiStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { BacklinksPopup, RightSidebar } from './RightSidebar';
import { openBacklinks, useBacklinks } from './backlinksStore';

beforeEach(async () => {
  const fs = new MemoryFs('Test', {
    'Mira.md': '# Mira',
    'Index.md': 'Meet [[Mira]].',
    'Lonely.md': 'x',
  });
  await useCampaign.getState().openFs(fs, 'folder');
  useUi.setState({ phone: true });
});

afterEach(() => {
  useUi.setState({ phone: false, rightbarOpen: false });
  useBacklinks.setState({ target: null, popupOpen: false });
});

describe('backlinks popup', () => {
  it('lists the files linking to the target and opens one', async () => {
    const openFile = vi.fn();
    useWorkspace.setState({ openFile });
    useBacklinks.setState({ target: 'Mira.md' });
    openBacklinks();
    render(<BacklinksPopup />);
    fireEvent.click(await screen.findByText('Index.md'));
    expect(openFile).toHaveBeenCalledWith('Index.md', { newTab: true });
    expect(useBacklinks.getState().popupOpen).toBe(false);
  });

  it('says when nothing links to the target', async () => {
    useBacklinks.setState({ target: 'Lonely.md', popupOpen: true });
    render(<BacklinksPopup />);
    expect(await screen.findByText('No file links here.')).toBeTruthy();
  });
});

describe('right sidebar', () => {
  it('opens on desktop, lists the backlinks and hides with its own button', async () => {
    useUi.setState({ phone: false });
    useBacklinks.setState({ target: 'Mira.md' });
    openBacklinks();
    expect(useUi.getState().rightbarOpen).toBe(true);
    expect(useBacklinks.getState().popupOpen).toBe(false);
    render(<RightSidebar />);
    expect(await screen.findByRole('button', { name: /Index/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Hide the right sidebar' }));
    expect(useUi.getState().rightbarOpen).toBe(false);
  });
});
