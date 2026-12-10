import { beforeEach, describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { TileMenu } from './TileMenu';
import { MenuHost } from '../../app/menu/MenuHost';
import { useUi } from '../../app/uiStore';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import { useDocuments } from '../documents/documentStore';
import { useSheetUi } from '../stat-sheet/sheetUi';
import { newStatSheet } from '../../types/statSheet';

const path = 'aria.json';

beforeEach(async () => {
  const text = JSON.stringify(newStatSheet('Aria'));
  await useCampaign.getState().openFs(new MemoryFs('Test', { [path]: text }), 'folder');
  await useDocuments.getState().load(path, true);
});

function renderMenu() {
  const panel = { id: 'p1', params: { path } };
  const props = { activePanel: panel, panels: [panel], group: { id: 'g1' }, containerApi: {} };
  return render(
    <>
      <TileMenu {...(props as unknown as IDockviewHeaderActionsProps)} />
      <MenuHost />
    </>,
  );
}

describe('tile menu', () => {
  it('shows the Edit/View toggle next to the menu on the desktop', () => {
    useUi.setState({ phone: false });
    renderMenu();
    expect(screen.getByRole('radiogroup', { name: 'Sheet mode' })).toBeInTheDocument();
  });

  it('puts Edit in the ⋯ menu on the phone and a tick back to view mode in its place', () => {
    useUi.setState({ phone: true });
    act(() => useSheetUi.getState().setMode('p1', 'view'));
    renderMenu();
    expect(screen.queryByRole('radiogroup')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Tile options' }));
    expect(screen.queryByRole('menuitem', { name: 'Split right' })).toBeNull();
    fireEvent.click(screen.getByRole('menuitem', { name: 'Edit' }));
    expect(useSheetUi.getState().modes['p1']).toBe('edit');
    expect(screen.queryByRole('button', { name: 'Tile options' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Done editing' }));
    expect(useSheetUi.getState().modes['p1']).toBe('view');
    expect(screen.getByRole('button', { name: 'Tile options' })).toBeInTheDocument();
  });
});
