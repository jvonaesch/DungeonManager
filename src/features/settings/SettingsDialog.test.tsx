import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useConfirmStore } from '../../app/dialogs/confirmStore';
import { useCampaign } from '../campaign/campaignStore';
import App from '../../App';
import { useUi } from '../../app/uiStore';
import { defaultSettings, useSettings } from './settingsStore';
import { usePwa } from '../../app/pwa/pwaStore';
import { SettingsDialog, SettingsPanel } from './SettingsDialog';
import { useFirstPartyReleases } from '../../extensions/external/firstParty';

// No requests to GitHub and no IndexedDB in tests: releases are set by hand, extensions can be stored.
vi.mock('../../extensions/external/firstParty', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../extensions/external/firstParty')>()),
  checkFirstPartyReleases: vi.fn(async () => {}),
}));
vi.mock('../../extensions/external/installed', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../extensions/external/installed')>()),
  canStoreExtensions: vi.fn(async () => true),
}));

beforeEach(() => {
  localStorage.clear();
  useSettings.setState(defaultSettings);
  useUi.setState({ sidebarOpen: true, settingsOpen: false });
});

describe('settings', () => {
  it('opens from the toolbar and applies the chosen theme to <html>', () => {
    useSettings.setState({ settingsAsTab: false });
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
    expect(tab('Extensions')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tab('Extensions'), { key: 'ArrowRight' });
    expect(tab('Appearance')).toHaveAttribute('aria-selected', 'true');
    fireEvent.keyDown(tab('Appearance'), { key: 'End' });
    expect(tab('Extensions')).toHaveAttribute('aria-selected', 'true');
  });

  it('lists the topics of the shown tab in an index, and jumps to one', () => {
    usePwa.setState({ desktop: false });
    render(<SettingsDialog />);
    const nav = () => screen.getByRole('navigation', { name: 'Topics of this tab', hidden: true });
    expect(nav()).toHaveTextContent('Theme and colours');
    expect(nav()).toHaveTextContent('Accessibility');
    fireEvent.click(screen.getByRole('tab', { name: 'Play', hidden: true }));
    expect(nav()).toHaveTextContent('Sheets');
    expect(nav()).toHaveTextContent('Combat');
    const scroll = vi.fn();
    Element.prototype.scrollTo = scroll;
    fireEvent.click(screen.getByRole('button', { name: 'Combat', hidden: true }));
    expect(scroll).toHaveBeenCalled();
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
    expect(JSON.parse(localStorage.getItem('dm-ui')!).state).toEqual({ sidebarOpen: false, rightbarOpen: false });

    fireEvent.click(screen.getByRole('button', { name: 'Expand sidebar' }));
    expect(sidebar).toBeVisible();
  });
});

describe('reset example campaign', () => {
  beforeEach(() => {
    // The button needs the browser's private storage, which jsdom lacks.
    vi.stubGlobal('navigator', { ...navigator, storage: { getDirectory: vi.fn() } });
    useSettings.setState({ settingsAsTab: false });
  });

  afterEach(() => vi.unstubAllGlobals());

  it('asks first, then restores and opens the example campaign', async () => {
    const openExample = vi.fn().mockResolvedValue(undefined);
    useCampaign.setState({ openExample } as never);
    useConfirmStore.setState({ request: null });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Files', hidden: true }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset example campaign…', hidden: true }));
    await waitFor(() => expect(useConfirmStore.getState().request?.title).toBe('Reset the example campaign?'));
    expect(openExample).not.toHaveBeenCalled();
    useConfirmStore.getState().request?.resolve(true);
    await waitFor(() => expect(openExample).toHaveBeenCalledWith(true, 'dnd5e'));
    expect(useUi.getState().settingsOpen).toBe(false);
  });

  it('does nothing when the question is declined', async () => {
    const openExample = vi.fn();
    useCampaign.setState({ openExample } as never);
    useConfirmStore.setState({ request: null });
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    fireEvent.click(screen.getByRole('button', { name: 'Reset example campaign…', hidden: true }));
    await waitFor(() => expect(useConfirmStore.getState().request).not.toBeNull());
    useConfirmStore.getState().request?.resolve(false);
    await Promise.resolve();
    expect(openExample).not.toHaveBeenCalled();
  });
});

describe('search', () => {
  it('shows only matching settings from every tab, and everything again when cleared', () => {
    usePwa.setState({ desktop: false });
    render(<SettingsDialog />);
    const box = screen.getByRole('searchbox', { name: 'Search settings', hidden: true });
    expect(screen.getByText('Roll history')).toBeInTheDocument();
    fireEvent.change(box, { target: { value: 'undo' } });
    expect(screen.getByText('Undo history')).toBeInTheDocument();
    expect(screen.queryByText('Roll history')).not.toBeInTheDocument();
    expect(screen.queryByText('Contrast')).not.toBeInTheDocument();
    // The hint text is searched too, and every word has to match.
    fireEvent.change(box, { target: { value: 'dice shuffle stopped' } });
    expect(screen.getByText('Keep rolling until stopped')).toBeInTheDocument();
    expect(screen.queryByText('Undo history')).not.toBeInTheDocument();
    fireEvent.change(box, { target: { value: '' } });
    expect(screen.getByText('Roll history')).toBeInTheDocument();
    expect(screen.getByText('Contrast')).toBeInTheDocument();
  });
});

describe('colour themes', () => {
  it('imports a theme file, applies it and removes it again', async () => {
    usePwa.setState({ desktop: false });
    render(<SettingsDialog />);
    const file = new File([JSON.stringify({ name: 'Ember', dark: { bg: '#101010' } })], 'ember.json', {
      type: 'application/json',
    });
    fireEvent.change(screen.getByLabelText('Theme file', { selector: 'input', exact: true }), {
      target: { files: [file] },
    });
    await waitFor(() => expect(useSettings.getState().colorTheme).toBe('custom-1'));
    expect(useSettings.getState().customThemes[0].name).toBe('Ember');
    fireEvent.click(screen.getByRole('button', { name: /Remove “Ember”/, hidden: true }));
    expect(useSettings.getState().colorTheme).toBe('default');
    expect(useSettings.getState().customThemes).toEqual([]);
  });

  it('refuses a file that is no theme', async () => {
    render(<SettingsDialog />);
    const file = new File(['nope'], 'x.json', { type: 'application/json' });
    fireEvent.change(screen.getByLabelText('Theme file', { selector: 'input', exact: true }), {
      target: { files: [file] },
    });
    expect(await screen.findByText('This is not a JSON file.', {}, { timeout: 2000 })).toBeInTheDocument();
  });
});

describe('settings as a tab', () => {
  it('shows the chosen options in the tab and the dialog at once', () => {
    useSettings.setState({ theme: 'dark', contrast: 'more' });
    render(
      <>
        <SettingsDialog />
        <SettingsPanel />
      </>,
    );
    for (const radio of screen.getAllByRole('radio', { name: 'Dark', hidden: true })) expect(radio).toBeChecked();
    for (const radio of screen.getAllByRole('radio', { name: 'High', hidden: true })) expect(radio).toBeChecked();
    expect(screen.getAllByRole('radio', { name: 'Dark', hidden: true })).toHaveLength(2);
  });

  it('opens in a tab of the canvas by default, and brings an open one to the front', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(useUi.getState().settingsOpen).toBe(false);
    // Dockview labels the tile by its active tab too, so look for the settings content itself.
    const panels = () => document.querySelectorAll<HTMLElement>('.settings--panel');
    await waitFor(() => expect(panels()).toHaveLength(1));
    const region = panels()[0];
    fireEvent.click(within(region).getByRole('tab', { name: 'Play' }));
    fireEvent.click(within(region).getByLabelText('Roll history'));
    expect(useSettings.getState().rollHistory).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Settings' }));
    expect(panels()).toHaveLength(1);
  });
});

describe('extensions tab', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    useFirstPartyReleases.setState({ latest: {}, errors: {}, checking: false });
  });

  it('lists D&D 5e and the first-party extensions as cards, then the import button', () => {
    useFirstPartyReleases.setState({
      latest: { drawsteel: { version: '0.2.0', downloadUrl: 'https://github.com/x.dmext', notesUrl: '' } },
      errors: {},
      checking: false,
    });
    render(<SettingsDialog />);
    fireEvent.click(screen.getByRole('tab', { name: 'Extensions', hidden: true }));
    const dnd = screen.getByRole('article', { name: 'D&D 5e', hidden: true });
    expect(dnd).toHaveTextContent('Built in');
    const drawSteel = screen.getByRole('article', { name: 'Draw Steel', hidden: true });
    expect(drawSteel).toHaveTextContent('Not installed');
    expect(within(drawSteel).getByRole('link', { name: 'Releases', hidden: true })).toHaveAttribute(
      'href',
      'https://github.com/jvonaesch/dungeon-manager-draw-steel',
    );
    const others = screen.getByRole('group', { name: 'Other extensions', hidden: true });
    expect(dnd.compareDocumentPosition(others) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('lets the browser download a first-party extension it cannot read itself', async () => {
    useFirstPartyReleases.setState({
      latest: { drawsteel: { version: '0.2.0', downloadUrl: 'https://github.com/x.dmext', notesUrl: '' } },
      errors: {},
      checking: false,
    });
    const open = vi.fn();
    vi.stubGlobal('open', open);
    render(<SettingsDialog />);
    fireEvent.click(screen.getByRole('tab', { name: 'Extensions', hidden: true }));
    const drawSteel = screen.getByRole('article', { name: 'Draw Steel', hidden: true });
    const button = await within(drawSteel).findByRole('button', { name: 'Download 0.2.0', hidden: true });
    fireEvent.click(button);
    await waitFor(() => expect(open).toHaveBeenCalledWith('https://github.com/x.dmext', '_blank', 'noreferrer'));
    expect(
      within(drawSteel).getByRole('button', { name: 'Import the downloaded file…', hidden: true }),
    ).toBeInTheDocument();
  });
});
