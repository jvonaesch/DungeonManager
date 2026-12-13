import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { useUi } from '../../app/uiStore';
import { defaultSettings, useSettings } from './settingsStore';
import { usePwa } from '../../app/pwa/pwaStore';
import { SettingsDialog } from './SettingsDialog';

beforeEach(() => {
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useUi.setState({ sidebarOpen: true, settingsOpen: false });
});

describe('settings', () => {
  it('opens from the toolbar and applies the chosen theme to <html>', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(useUi.getState().settingsOpen).toBe(true);

    fireEvent.click(screen.getByLabelText('Light'));
    expect(useSettings.getState().theme).toBe('light');
    expect(document.documentElement.dataset.theme).toBe('light');

    fireEvent.click(screen.getByLabelText('High'));
    expect(document.documentElement.dataset.contrast).toBe('more');

    fireEvent.click(screen.getByLabelText('Reduced'));
    expect(document.documentElement.dataset.motion).toBe('reduced');
  });

  it('saves settings to localStorage', () => {
    useSettings.getState().update({ theme: 'dark', diceAnimation: false });
    const saved = JSON.parse(localStorage.getItem('dm-settings')!);
    expect(saved.state).toMatchObject({ theme: 'dark', diceAnimation: false });
  });

  it('moves the old concentration default to the new one', async () => {
    localStorage.setItem('dm-settings', JSON.stringify({ state: { concentrationPrompt: 'popup' }, version: 1 }));
    await useSettings.persist.rehydrate();
    expect(useSettings.getState().concentrationPrompt).toBe('hint');
  });
});

describe('tabs', () => {
  it('shows one section at a time and switches on click and with arrow keys', () => {
    usePwa.setState({ desktop: false });
    render(<SettingsDialog />);
    const tab = (name: string) => screen.getByRole('tab', { name, hidden: true });
    const panel = (name: string) => document.getElementById(tab(name).getAttribute('aria-controls')!)!;

    expect(tab('Appearance')).toHaveAttribute('aria-selected', 'true');
    expect(panel('Appearance')).not.toHaveAttribute('hidden');
    expect(panel('Play')).toHaveAttribute('hidden');

    fireEvent.click(tab('Files'));
    expect(tab('Files')).toHaveAttribute('aria-selected', 'true');
    expect(panel('Files')).not.toHaveAttribute('hidden');
    expect(panel('Appearance')).toHaveAttribute('hidden');

    fireEvent.keyDown(tab('Files'), { key: 'ArrowRight' });
    expect(tab('App')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tab('App'), { key: 'ArrowRight' });
    expect(tab('Appearance')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tab('Appearance'), { key: 'End' });
    expect(tab('App')).toHaveAttribute('aria-selected', 'true');
  });

  it('keeps settings working inside a tab', () => {
    render(<SettingsDialog />);
    fireEvent.click(screen.getByRole('tab', { name: 'Play', hidden: true }));
    fireEvent.click(screen.getByLabelText('Roll history'));
    expect(useSettings.getState().rollHistory).toBe(true);
  });
});

describe('App section', () => {
  it('links to the app downloads, except in the desktop app', () => {
    useUi.setState({ settingsOpen: true });
    usePwa.setState({ desktop: false });
    const { unmount } = render(<SettingsDialog />);
    fireEvent.click(screen.getByRole('tab', { name: 'App', hidden: true }));
    expect(screen.getByRole('link', { name: /Desktop and Android apps/, hidden: true })).toHaveAttribute(
      'href',
      'https://github.com/jvonaesch/DungeonManager/releases',
    );
    unmount();
    usePwa.setState({ desktop: true });
    render(<SettingsDialog />);
    // The desktop app keeps the App tab for the experimental setting, but has no download link.
    fireEvent.click(screen.getByRole('tab', { name: 'App', hidden: true }));
    expect(screen.queryByRole('link', { name: /Desktop and Android apps/, hidden: true })).toBeNull();
    usePwa.setState({ desktop: false });
  });
});

describe('experimental features setting', () => {
  it('is off by default and can be enabled; the card index button is always there, tables and spell lists are not offered', () => {
    useUi.setState({ settingsOpen: true });
    render(<App />);
    expect(screen.getByRole('button', { name: 'New card index' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New random tables' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'New spell list' })).toBeNull();
    const toggle = screen.getByLabelText('Enable experimental features', { selector: 'input' });
    expect(toggle).not.toBeChecked();
    fireEvent.click(toggle);
    expect(useSettings.getState().enableExperimental).toBe(true);
    expect(screen.getByRole('button', { name: 'New card index' })).toBeInTheDocument();
  });
});

describe('sidebar', () => {
  it('collapses and expands from the toolbar and remembers the state', () => {
    render(<App />);
    const sidebar = screen.getByRole('complementary', { name: 'Campaign files', hidden: true });
    expect(sidebar).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Collapse sidebar' }));
    expect(sidebar).not.toBeVisible();
    expect(JSON.parse(localStorage.getItem('dm-ui')!).state).toEqual({ sidebarOpen: false });

    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(sidebar).toBeVisible();
  });
});
