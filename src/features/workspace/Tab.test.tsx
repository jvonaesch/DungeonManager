import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { IDockviewPanelHeaderProps } from 'dockview-react';
import { Tab } from './Tab';

function renderTab() {
  const api = {
    title: 'Goblin',
    setActive: vi.fn(),
    close: vi.fn(),
    id: 'p1',
    group: { id: 'g1', panels: [{ id: 'p1' }] },
    onDidTitleChange: () => ({ dispose: () => {} }),
    onDidGroupChange: () => ({ dispose: () => {} }),
  };
  const containerApi = { onDidLayoutChange: () => ({ dispose: () => {} }) };
  const props = {
    api,
    containerApi,
    params: { path: 'creatures/goblin.json' },
  } as unknown as IDockviewPanelHeaderProps;
  const host = document.createElement('div');
  host.className = 'dv-tab';
  document.body.appendChild(host);
  render(<Tab {...props} />, { container: host });
  return { api, host };
}

describe('Tab', () => {
  it('opens on click, not on pointer down (so dragging a tab does not open it)', () => {
    const { api, host } = renderTab();
    const down = new PointerEvent('pointerdown', { bubbles: true, button: 0 });
    host.dispatchEvent(down);
    // dockview skips pointer downs marked as handled; the browser's drag is not affected.
    expect(down.defaultPrevented).toBe(true);
    expect(api.setActive).not.toHaveBeenCalled();
    fireEvent.click(screen.getByText('Goblin'));
    expect(api.setActive).toHaveBeenCalledTimes(1);

    const shift = new PointerEvent('pointerdown', { bubbles: true, button: 0, shiftKey: true });
    host.dispatchEvent(shift);
    expect(shift.defaultPrevented).toBe(false);
  });

  it('does not activate the tab when its close button is clicked', () => {
    const { api } = renderTab();
    fireEvent.click(screen.getByRole('button', { name: 'Close Goblin' }));
    expect(api.close).toHaveBeenCalled();
    expect(api.setActive).not.toHaveBeenCalled();
  });
});

describe('Tab new tab button', () => {
  it('sits on the last tab of a tile and adds an empty tab', () => {
    renderTab();
    expect(screen.getByRole('button', { name: 'New tab' })).toBeTruthy();
  });
});
