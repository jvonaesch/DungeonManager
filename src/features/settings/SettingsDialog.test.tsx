import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import App from '../../App';
import { useUi } from '../../app/uiStore';
import { defaultSettings, useSettings } from './settingsStore';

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
