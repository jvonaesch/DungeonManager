import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Toolbar } from './Toolbar';
import { useUi } from '../uiStore';
import { useCampaign } from '../../features/campaign/campaignStore';
import { MemoryFs } from '../../features/campaign/fs/memoryFs';
import { useTreeUi } from '../../features/campaign/treeUi';

beforeEach(async () => {
  await useCampaign.getState().openFs(new MemoryFs('Test', {}), 'folder');
  useUi.setState({ sidebarOpen: false });
  useTreeUi.getState().setEdit(null);
});

describe('toolbar new-file buttons', () => {
  it('opens the sidebar and asks for the name of a new initiative, stat sheet or party', () => {
    render(<Toolbar />);
    fireEvent.click(screen.getByRole('button', { name: 'New initiative' }));
    expect(useUi.getState().sidebarOpen).toBe(true);
    expect(useTreeUi.getState().edit).toMatchObject({ mode: 'create', kind: 'initiative' });
    fireEvent.click(screen.getByRole('button', { name: 'New stat sheet' }));
    expect(useTreeUi.getState().edit).toMatchObject({ kind: 'statSheet' });
    fireEvent.click(screen.getByRole('button', { name: 'New party' }));
    expect(useTreeUi.getState().edit).toMatchObject({ kind: 'party' });
  });
});
