import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { useUi } from '../uiStore';
import { useRoller } from '../../features/dice/rollerStore';
import { closeLibrary, useLibraryPicker } from '../../features/library/libraryPicker';
import { defaultSettings, useSettings } from '../../features/settings/settingsStore';
import { PHONE_QUERY } from './phoneLayout';

/** Pretends the window is phone-sized (or not) for matchMedia. */
function mockWidth(phone: boolean) {
  const listeners = new Set<() => void>();
  const query = {
    get matches() {
      return phone;
    },
    addEventListener: (_: string, l: () => void) => listeners.add(l),
    removeEventListener: (_: string, l: () => void) => listeners.delete(l),
  };
  vi.stubGlobal('matchMedia', (q: string) => (q === PHONE_QUERY ? query : { ...query, matches: false }));
  return (next: boolean) => {
    phone = next;
    listeners.forEach((l) => l());
  };
}

beforeEach(() => {
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useUi.setState({ sidebarOpen: true, settingsOpen: false, phone: false, filesOpen: false });
});

afterEach(() => {
  act(() => {
    useRoller.getState().close();
    closeLibrary();
  });
  vi.unstubAllGlobals();
});

describe('phone layout', () => {
  it('replaces the toolbar and sidebar column with floating buttons', () => {
    mockWidth(true);
    const { container } = render(<App />);
    expect(container.querySelector('.app')).toHaveAttribute('data-layout', 'phone');
    expect(screen.queryByRole('button', { name: 'Collapse sidebar' })).toBeNull();
    expect(container.querySelector('#sidebar')).not.toBeVisible();

    const buttons = screen.getAllByRole('button').filter((b) => b.closest('.phone-bar'));
    expect(buttons.map((b) => b.title)).toEqual(['Library', 'Roll dice', 'Files and settings']);
  });

  it('opens the sidebar as a popup with Settings, and closes it with Escape or the backdrop', () => {
    mockWidth(true);
    const { container } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Files' }));
    expect(useUi.getState().filesOpen).toBe(true);
    expect(screen.getByRole('complementary', { name: 'Campaign files' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(useUi.getState().settingsOpen).toBe(true);
    act(() => useUi.getState().setSettingsOpen(false));

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(useUi.getState().filesOpen).toBe(false);

    fireEvent.click(screen.getByRole('button', { name: 'Files' }));
    fireEvent.click(container.querySelector('.sidebar-backdrop')!);
    expect(useUi.getState().filesOpen).toBe(false);
  });

  it('opens the dice roller and the library from the floating buttons', () => {
    mockWidth(true);
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Roll dice' }));
    expect(useRoller.getState().open).toBe(true);
    act(() => useRoller.getState().close());
    fireEvent.click(screen.getByRole('button', { name: 'Library' }));
    expect(useLibraryPicker.getState().mode).not.toBeNull();
  });

  it('follows the window width', () => {
    const setPhone = mockWidth(false);
    const { container } = render(<App />);
    expect(container.querySelector('.app')).toHaveAttribute('data-layout', 'desktop');
    expect(screen.getByRole('button', { name: 'Collapse sidebar' })).toBeInTheDocument();
    act(() => setPhone(true));
    expect(container.querySelector('.app')).toHaveAttribute('data-layout', 'phone');
    expect(screen.queryByRole('button', { name: 'Collapse sidebar' })).toBeNull();
  });
});
