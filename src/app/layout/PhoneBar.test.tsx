import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { DockviewApi } from 'dockview-react';
import { PhoneBar } from './PhoneBar';
import { readViewShortcuts } from './useViewShortcutState';
import { MenuHost } from '../menu/MenuHost';
import { useUi } from '../uiStore';
import { useWorkspace } from '../../features/workspace/workspaceStore';

/** A stand-in for the open tab: a dockview group element holding the view's shortcut buttons. */
function fakeTab(html: string) {
  const element = document.createElement('div');
  element.innerHTML = html;
  document.body.append(element);
  const noop = () => ({ dispose: () => {} });
  const api = { activeGroup: { element }, onDidActivePanelChange: noop, onDidActiveGroupChange: noop };
  act(() => useWorkspace.setState({ api: api as unknown as DockviewApi }));
  return element;
}

const barTitles = () =>
  screen
    .getAllByRole('button')
    .filter((b) => b.closest('.phone-bar'))
    .map((b) => b.title);

beforeEach(() => useUi.setState({ filesOpen: false }));

afterEach(() => {
  act(() => useWorkspace.setState({ api: null }));
  document.body.innerHTML = '';
});

describe('readViewShortcuts', () => {
  it('lists the shortcut buttons and whether they are enabled', () => {
    const root = document.createElement('div');
    root.innerHTML =
      '<button data-shortcut="next-turn"></button><button data-shortcut="previous-turn" disabled></button>';
    expect(readViewShortcuts(root)).toEqual({ 'next-turn': 'enabled', 'previous-turn': 'disabled' });
    expect(readViewShortcuts(null)).toEqual({});
  });
});

describe('phone bar tab buttons', () => {
  it('shows only the three main buttons for a tab without shortcuts', () => {
    fakeTab('<p>Notes</p>');
    render(<PhoneBar />);
    expect(barTitles()).toEqual(['Library', 'Roll dice', 'Files and settings']);
  });

  it('adds Previous / Next turn on the sides for an initiative and presses the view buttons', async () => {
    const tab = fakeTab(
      '<button data-shortcut="previous-turn" disabled>Previous</button><button data-shortcut="next-turn">Next</button>',
    );
    const next = vi.fn();
    tab.querySelector<HTMLButtonElement>('[data-shortcut="next-turn"]')!.onclick = next;
    render(<PhoneBar />);
    expect(barTitles()).toEqual(['Previous turn', 'Library', 'Roll dice', 'Files and settings', 'Next turn']);
    expect(screen.getByRole('button', { name: 'Previous turn' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next turn' }));
    expect(next).toHaveBeenCalledOnce();

    // The view enables its Previous button after the first turn: the bottom button follows.
    tab.querySelector('[data-shortcut="previous-turn"]')!.removeAttribute('disabled');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Previous turn' })).toBeEnabled());
  });

  it('hides the tab buttons while the files popup is open', () => {
    fakeTab('<button data-shortcut="next-turn"></button><button data-shortcut="previous-turn"></button>');
    act(() => useUi.setState({ filesOpen: true }));
    render(<PhoneBar />);
    expect(barTitles()).toEqual(['Library', 'Roll dice', 'Close files']);
  });

  it('collapses the rests into a campfire drop-up on the right, keeping Roll centred', () => {
    const tab = fakeTab('<button data-shortcut="short-rest"></button><button data-shortcut="long-rest"></button>');
    const long = vi.fn();
    tab.querySelector<HTMLButtonElement>('[data-shortcut="long-rest"]')!.onclick = long;
    const { container } = render(
      <>
        <PhoneBar />
        <MenuHost />
      </>,
    );
    expect(barTitles()).toEqual(['Library', 'Roll dice', 'Files and settings', 'Rests']);
    expect(container.querySelector('.phone-bar')!.firstElementChild).toHaveClass('phone-bar__spacer');

    fireEvent.click(screen.getByRole('button', { name: 'Rests' }));
    const menu = screen.getByRole('menu', { name: 'Rests' });
    expect([...menu.querySelectorAll('button')].map((b) => b.textContent)).toEqual(['Short rest', 'Long rest']);
    fireEvent.click(screen.getByRole('menuitem', { name: 'Long rest' }));
    expect(long).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).toBeNull();
  });
});
