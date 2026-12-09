import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import type { DockviewApi } from 'dockview-react';
import { PhoneTileMenu } from './PhoneTileMenu';
import { useWorkspace } from './workspaceStore';

/** Just enough of dockview for the floating menu: an active panel and change events. */
function fakeApi(activePanel: unknown) {
  return {
    activePanel,
    onDidActivePanelChange: () => ({ dispose() {} }),
    onDidLayoutChange: () => ({ dispose() {} }),
  } as unknown as DockviewApi;
}

describe('floating tile menu (phone)', () => {
  it('shows the ⋯ button for the open file, and nothing without one', () => {
    act(() => useWorkspace.setState({ api: fakeApi(undefined) }));
    const { container, rerender } = render(<PhoneTileMenu />);
    expect(container).toBeEmptyDOMElement();

    const group = { id: 'g1', panels: [] as unknown[] };
    const panel = { id: 'p1', params: { path: 'notes.txt' }, group };
    group.panels.push(panel);
    act(() => useWorkspace.setState({ api: fakeApi(panel) }));
    rerender(<PhoneTileMenu />);
    expect(container.querySelector('.phone-tile-menu')).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Tile options' })).toBeInTheDocument();
  });
});
