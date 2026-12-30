import { createContext, useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { useUi } from '../../app/uiStore';
import { useSettings, type Settings } from './settingsStore';
import { InstallButton } from '../../app/pwa/InstallButton';
import { IOS_INSTALL_STEPS, isIosInstallable } from '../../app/pwa/iosInstall';
import { usePwa } from '../../app/pwa/pwaStore';
import { useExperimentalEnabled } from './experimental';
import {
  BUILT_IN_THEMES,
  EXAMPLE_THEME,
  PRESET_THEMES,
  type ThemeFile,
  MAX_FONT_BYTES,
  fontFamilyOf,
  nextThemeId,
  parseThemeFile,
  withFont,
  withFontUse,
  withoutFont,
} from './themes';
import { blobToBase64 } from '../campaign/fs/base64';

import { flushAll } from '../documents/documentStore';
import { opfsAvailable } from '../campaign/example';
import { resetExampleCampaign } from '../campaign/exampleReset';
import { useCampaign } from '../campaign/campaignStore';
import { systemOf, useCampaignSystem } from '../../systems/campaignSystem';
import { extensionActive } from '../../systems/campaignConfig';
import { getExtension, listExtensions, listSystems, useRegistryVersion } from '../../systems/registry';
import { SourceDataControls } from '../sources/SourceData';
import { confirm } from '../../app/dialogs/confirmStore';
import { canStoreExtensions } from '../../extensions/external/installed';
import {
  inspectPackageFile,
  importStep,
  installPackage,
  removeExtension,
  setExtensionEnabled,
  useExternalExtensions,
  type ExternalExtensionInfo,
} from '../../extensions/external/loader';
import {
  checkDownloaded,
  checkFirstPartyReleases,
  fetchReleaseText,
  FIRST_PARTY,
  isFirstParty,
  offer,
  repoUrl,
  useFirstPartyReleases,
  type FirstPartyExtension,
} from '../../extensions/external/firstParty';

interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
  onContextMenu?: () => void;
}

type TabId = 'appearance' | 'play' | 'files' | 'app' | 'extensions';

const TABS: { id: TabId; label: string }[] = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'play', label: 'Play' },
  { id: 'files', label: 'Files' },
  { id: 'app', label: 'App' },
  { id: 'extensions', label: 'Extensions' },
];

/** The search text: while it is not empty, every tab is shown and only the settings that match stay. */
const SearchContext = createContext('');

/** Whether a setting with these texts (label, hint, extra keywords) matches the search: every word must occur. */
export function matchesSearch(query: string, ...texts: (string | undefined)[]): boolean {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return true;
  const haystack = texts.join(' ').toLocaleLowerCase();
  return words.every((w) => haystack.includes(w));
}

/** A setting that hides itself when it does not match the search. */
function Searchable({ text, children }: { text: string; children: ReactNode }) {
  return matchesSearch(useContext(SearchContext), text) ? <>{children}</> : null;
}

/** Downloads of the desktop and Android apps. */
const RELEASES_URL = 'https://github.com/jvonaesch/DungeonManager/releases';

/** Modal settings view. See docs/ui/Settings.md */
/** Settings as a dialog (the setting *Open settings in a tab* off, and on phones). */
export function SettingsDialog() {
  const open = useUi((s) => s.settingsOpen);
  const setOpen = useUi((s) => s.setSettingsOpen);
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="settings settings--tabbed"
      aria-labelledby="settings-title"
      onClose={() => setOpen(false)}
      onClick={(e) => e.target === e.currentTarget && setOpen(false)}
    >
      <header className="settings__header">
        <h2 id="settings-title">Settings</h2>
        <button type="button" className="icon-button" onClick={() => setOpen(false)} title="Close">
          <Icon name="close" label="Close settings" />
        </button>
      </header>
      <IdPrefix.Provider value="settings">
        <SettingsContent shown={open} />
      </IdPrefix.Provider>
    </dialog>
  );
}

/** Settings as a tab in the canvas (setting *Open settings in a tab*). */
export function SettingsPanel() {
  return (
    <div className="settings settings--tabbed settings--panel" role="region" aria-label="Settings">
      <IdPrefix.Provider value="settings-tab">
        <SettingsContent shown />
      </IdPrefix.Provider>
    </div>
  );
}

/** Ids of the tabs and panels: the dialog and the tab are both mounted, so each gets its own. */
const IdPrefix = createContext('settings');

/** The search, the tabs and their settings, and the footer; shared by the dialog and the tab. */
function SettingsContent({ shown }: { shown: boolean }) {
  const prefix = useContext(IdPrefix);
  const setOpen = useUi((s) => s.setSettingsOpen);
  const settings = useSettings();
  const installed = usePwa((s) => s.installed);
  const desktop = usePwa((s) => s.desktop);
  const android = usePwa((s) => s.android);
  const installable = usePwa((s) => !!s.installEvent);
  const [tab, setTab] = useState<TabId>('appearance');
  const [query, setQuery] = useState('');
  const searching = query.trim() !== '';
  const experimentalEnabled = useExperimentalEnabled();
  const tabs = TABS;
  const current = tabs.some((t) => t.id === tab) ? tab : tabs[0].id;

  /** Arrow keys, Home and End move between tabs (WAI-ARIA tabs pattern). */
  const onTabKey = (e: KeyboardEvent<HTMLButtonElement>) => {
    const index = tabs.findIndex((t) => t.id === current);
    const next =
      e.key === 'ArrowRight'
        ? (index + 1) % tabs.length
        : e.key === 'ArrowLeft'
          ? (index - 1 + tabs.length) % tabs.length
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? tabs.length - 1
              : -1;
    if (next < 0) return;
    e.preventDefault();
    setTab(tabs[next].id);
    document.getElementById(`${prefix}-tab-${tabs[next].id}`)?.focus();
  };

  // The groups of the shown tab, for the index beside the dialog (only drawn when the window is wide enough).
  const panels = useRef<HTMLDivElement>(null);
  const [groups, setGroups] = useState<string[]>([]);
  useEffect(() => {
    const found = panels.current?.querySelectorAll<HTMLElement>(`#${prefix}-panel-${current} .settings__group`);
    setGroups(Array.from(found ?? [], (el) => el.getAttribute('aria-label') ?? ''));
  }, [current, shown, prefix]);
  // Scrolls the panels only (scrollIntoView would also scroll the dialog itself and push the header out of sight).
  const goToGroup = (title: string) => {
    const container = panels.current;
    const group = Array.from(container?.querySelectorAll<HTMLElement>('.settings__group') ?? []).find(
      (el) => el.getAttribute('aria-label') === title && !el.closest('[hidden]'),
    );
    if (!container || !group) return;
    const top = group.getBoundingClientRect().top - container.getBoundingClientRect().top + container.scrollTop;
    container.scrollTo?.({ top: Math.max(0, top - 12), behavior: 'smooth' });
  };

  return (
    <>
      <div className="settings__body">
        <aside className="settings__index-column">
          <nav className="settings__index" aria-label="Topics of this tab">
            {groups.map((title) => (
              <button key={title} type="button" className="settings__index-item" onClick={() => goToGroup(title)}>
                {title}
              </button>
            ))}
          </nav>
        </aside>
        <div className="settings__main">
          <div className="settings__search">
            <input
              type="search"
              className="text-input"
              placeholder="Search settings…"
              aria-label="Search settings"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => {
                // Escape clears the search first; a second Escape closes the dialog.
                if (e.key === 'Escape' && query) {
                  e.preventDefault();
                  setQuery('');
                }
              }}
            />
          </div>
          <div className="settings__tabs" role="tablist" aria-label="Settings sections" hidden={searching}>
            {tabs.map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                id={`${prefix}-tab-${t.id}`}
                className="settings__tab"
                aria-selected={current === t.id}
                aria-controls={`${prefix}-panel-${t.id}`}
                tabIndex={current === t.id ? 0 : -1}
                onClick={() => setTab(t.id)}
                onKeyDown={onTabKey}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Hidden panels stay mounted (their state is kept) but take no room, so there is no spare scrolling space. */}
          <SearchContext.Provider value={query}>
            <div ref={panels} className={`settings__panels${searching ? ' settings__panels--searching' : ''}`}>
              <Panel id="appearance" current={current} searching={searching}>
                <Group title="Theme and colours">
                  <Segmented<Settings['theme']>
                    label="Theme"
                    value={settings.theme}
                    onChange={(theme) => settings.update({ theme })}
                    choices={[
                      { value: 'system', label: 'System', icon: 'monitor' },
                      { value: 'light', label: 'Light', icon: 'sun' },
                      { value: 'dark', label: 'Dark', icon: 'moon' },
                    ]}
                  />
                  <Segmented<string>
                    label="Colour theme"
                    hint="The look of the app: colours, fonts and corners. Light and dark above still apply within a theme. Right-click a ready-made theme to download it as a theme file."
                    value={settings.colorTheme}
                    onChange={(colorTheme) => settings.update({ colorTheme })}
                    choices={[
                      // Default, Ink, SciFi, LoFi, then the other ready-made themes (Cyber last).
                      ...BUILT_IN_THEMES.slice(0, 1).map((t) => ({ value: t.id as string, label: t.label })),
                      ...PRESET_THEMES.slice(0, 2).map((t) => ({
                        value: t.id,
                        label: t.name,
                        onContextMenu: () => downloadTheme(t),
                      })),
                      ...BUILT_IN_THEMES.slice(1).map((t) => ({ value: t.id as string, label: t.label })),
                      ...PRESET_THEMES.slice(2).map((t) => ({
                        value: t.id,
                        label: t.name,
                        onContextMenu: () => downloadTheme(t),
                      })),
                      ...settings.customThemes.map((t) => ({ value: t.id, label: t.name })),
                    ]}
                  />
                  <ThemeImport />
                  <ThemeFonts />
                </Group>
                <Group title="Accessibility">
                  <Segmented<Settings['contrast']>
                    label="Contrast"
                    hint="High contrast uses stronger text, borders and focus rings."
                    value={settings.contrast}
                    onChange={(contrast) => settings.update({ contrast })}
                    choices={[
                      { value: 'system', label: 'System' },
                      { value: 'normal', label: 'Normal' },
                      { value: 'more', label: 'High' },
                    ]}
                  />
                  <Segmented<Settings['motion']>
                    label="Motion"
                    hint="Full is the default. Reduced turns off transitions and dice animations; System follows the operating system, which on many desktop and Android devices has animations switched off."
                    value={settings.motion}
                    onChange={(motion) => settings.update({ motion })}
                    choices={[
                      { value: 'system', label: 'System' },
                      { value: 'full', label: 'Full' },
                      { value: 'reduced', label: 'Reduced' },
                    ]}
                  />
                </Group>
              </Panel>

              <Panel id="play" current={current} searching={searching}>
                <GameSystemGroup experimental={experimentalEnabled} />
                <Group title="Sheets">
                  <Segmented<Settings['defaultSheetMode']>
                    label="Sheets and initiative open in"
                    value={settings.defaultSheetMode}
                    onChange={(defaultSheetMode) => settings.update({ defaultSheetMode })}
                    choices={[
                      { value: 'view', label: 'View mode' },
                      { value: 'edit', label: 'Edit mode' },
                    ]}
                  />
                  <Toggle
                    label="Rolling a hit die uses it up"
                    hint="Pressing the roll button of a hit die on a sheet takes one die from the dice left. Off: only the short rest does."
                    checked={settings.spendHitDieOnRoll}
                    onChange={(spendHitDieOnRoll) => settings.update({ spendHitDieOnRoll })}
                  />
                  <Toggle
                    label="Show un-set proficiencies on characters"
                    checked={settings.showUnsetForCharacters}
                    onChange={(showUnsetForCharacters) => settings.update({ showUnsetForCharacters })}
                  />
                  <Toggle
                    label="Show un-set proficiencies on creatures"
                    hint="Lists saving throws and skills without proficiency on stat sheets. Each sheet can override this in edit mode."
                    checked={settings.showUnsetForCreatures}
                    onChange={(showUnsetForCreatures) => settings.update({ showUnsetForCreatures })}
                  />
                  <Toggle
                    label="Show notes on sheets, encounters and parties"
                    hint="The Notes panel at the bottom of stat sheets, initiative files and parties. Hiding it keeps the text in the file."
                    checked={settings.showNotes}
                    onChange={(showNotes) => settings.update({ showNotes })}
                  />
                </Group>
                <Group title="Notes">
                  <Toggle
                    label="Show front matter in notes"
                    hint="Shows the front matter of a note (the --- block at the top) as a table above its rendered text, and in the editor. Hidden otherwise."
                    checked={settings.showFrontMatter}
                    onChange={(showFrontMatter) => settings.update({ showFrontMatter })}
                  />
                </Group>
                <Group title="Dice">
                  <Toggle
                    label="Animate dice rolls"
                    checked={settings.diceAnimation}
                    onChange={(diceAnimation) => settings.update({ diceAnimation })}
                  />
                  <Toggle
                    label="Keep rolling until stopped"
                    hint="Dice shuffle until you press Enter or Stop. Needs dice animation and full motion."
                    checked={settings.keepRolling}
                    onChange={(keepRolling) => settings.update({ keepRolling })}
                  />
                  <Toggle
                    label="Always use the full dice popup"
                    hint="Random table rolls open the popup with all its controls instead of the simple one."
                    checked={settings.fullDicePopup}
                    onChange={(fullDicePopup) => settings.update({ fullDicePopup })}
                  />
                  <Toggle
                    label="Show the minus sign of healing rolls"
                    hint="A negative roll (-1d8-4) heals instead of hurting. It is drawn as a green button without the sign; this shows the sign too."
                    checked={settings.showHealingSign}
                    onChange={(showHealingSign) => settings.update({ showHealingSign })}
                  />
                  <Toggle
                    label="Roll history"
                    hint="Lists recent rolls in the dice popup."
                    checked={settings.rollHistory}
                    onChange={(rollHistory) => settings.update({ rollHistory })}
                  />
                </Group>
                <Group title="Combat">
                  <Segmented<Settings['attackProficiencyPrompt']>
                    label="Ask about proficiency when adding an attack roll from an item"
                    hint="Not proficient (default): the proficiency bonus is added when the sheet's proficiencies match the item (for example the tag martial and Martial Weapons), and a popup asks when they don't match. Off: never asks. Always: a popup asks every time, starting from the same guess."
                    value={settings.attackProficiencyPrompt}
                    onChange={(attackProficiencyPrompt) => settings.update({ attackProficiencyPrompt })}
                    choices={[
                      { value: 'off', label: 'Off' },
                      { value: 'unsure', label: 'Not proficient' },
                      { value: 'always', label: 'Always' },
                    ]}
                  />
                  <Toggle
                    label="Remove expired status effects"
                    hint="Status effects with a duration are removed when their rounds run out in the Initiative view, instead of being marked expired. Going back a round does not bring them back."
                    checked={settings.removeExpiredEffects}
                    onChange={(removeExpiredEffects) => settings.update({ removeExpiredEffects })}
                  />
                  <Toggle
                    label="Initiative columns"
                    hint="Lists the initiative cards in several columns when the tile is wide enough, instead of one."
                    checked={settings.initiativeColumns}
                    onChange={(initiativeColumns) => settings.update({ initiativeColumns })}
                  />
                  <Segmented<Settings['concentrationPrompt']>
                    label="Concentration saves"
                    hint="When a concentrating participant takes damage in the Initiative view."
                    value={settings.concentrationPrompt}
                    onChange={(concentrationPrompt) => settings.update({ concentrationPrompt })}
                    choices={[
                      { value: 'popup', label: 'Popup' },
                      { value: 'hint', label: 'Hint' },
                      { value: 'off', label: 'Off' },
                    ]}
                  />
                  <Segmented<Settings['deathSavePrompt']>
                    label="Death saves: rolls on a dying character's turn and failures from damage at 0 HP"
                    hint="Popup: the dice roller opens with the death save on their turn, and failures from damage at 0 HP (all three for massive damage) are marked right away. Hint: both wait as a glowing hint on the participant until you roll or mark them. Off: neither, death saves are tracked by hand."
                    value={settings.deathSavePrompt}
                    onChange={(deathSavePrompt) => settings.update({ deathSavePrompt })}
                    choices={[
                      { value: 'popup', label: 'Popup' },
                      { value: 'hint', label: 'Hint' },
                      { value: 'off', label: 'Off' },
                    ]}
                  />
                </Group>
              </Panel>

              <Panel id="files" current={current} searching={searching}>
                <Group title="File tree and tabs">
                  <Toggle
                    label="Show images in the file tree"
                    hint="Portraits and other images are hidden in the sidebar by default."
                    checked={settings.showImages}
                    onChange={(showImages) => settings.update({ showImages })}
                  />
                  <Toggle
                    label="Show file type icons in the file tree"
                    hint="Marks stat sheets, initiatives, parties and random tables with their icon."
                    checked={settings.showFileIcons}
                    onChange={(showFileIcons) => settings.update({ showFileIcons })}
                  />
                  <Toggle
                    label="Always open files in a new tab"
                    hint="Files from the sidebar replace the active tab. With this on, they open in a new tab next to it instead. Ctrl+Shift + click always opens a new tab, whatever this says."
                    checked={settings.alwaysNewTab}
                    onChange={(alwaysNewTab) => settings.update({ alwaysNewTab })}
                  />
                </Group>
                <Group title="Library">
                  <Toggle
                    label="Open settings in a tab"
                    hint="The settings open as a tab in the active tile, like a file, instead of a popup. Not used on phones."
                    checked={settings.settingsAsTab}
                    onChange={(settingsAsTab) => settings.update({ settingsAsTab })}
                  />
                  <Toggle
                    label="Open the library in a tab"
                    hint="The Library button opens the library as a tab in the active tile instead of a popup. Not used on phones."
                    checked={settings.libraryAsTab}
                    onChange={(libraryAsTab) => settings.update({ libraryAsTab })}
                  />
                  <Toggle
                    label="Link entries dragged from the library"
                    hint="Features, spells and items dragged out of the library tab stay linked to their library entry and follow its changes. Off: they are plain copies."
                    checked={settings.linkLibraryDrops}
                    onChange={(linkLibraryDrops) => settings.update({ linkLibraryDrops })}
                  />
                  <Segmented<Settings['srdDrop']>
                    label="Dragging SRD entries into files"
                    hint="Ask: a popup offers the choices. Store: the entry is stored in the file it is dropped on (a card, or a feature, item or spell of a stat sheet). File: a new file is created (items, creatures). Library: the entry is saved to the campaign library and what it is dropped on links to it. An entry that can't be made that way asks instead. SRD creatures added to an initiative or party follow it too (File: a linked stat sheet, Store: copies, Library: saved to the campaign library and added as copies)."
                    value={settings.srdDrop}
                    onChange={(srdDrop) => settings.update({ srdDrop })}
                    choices={[
                      { value: 'ask', label: 'Ask' },
                      { value: 'card', label: 'Store' },
                      { value: 'file', label: 'File' },
                      { value: 'library', label: 'Library' },
                    ]}
                  />
                </Group>
                <Group title="Saving">
                  <Toggle
                    label="Save automatically"
                    hint="Edits are written to the campaign folder a moment after you make them. When off, press Ctrl+S (Cmd+S on a Mac) to save; Ctrl+S always saves right away."
                    checked={settings.autosave}
                    onChange={(autosave) => {
                      settings.update({ autosave });
                      // Turning autosave back on saves what is pending.
                      if (autosave) void flushAll();
                    }}
                  />
                  <Toggle
                    label="Rename files with their documents"
                    hint="Changing the name at the top of a stat sheet, initiative, party or tables file renames its file too. Links to the file are updated."
                    checked={settings.renameFileWithName}
                    onChange={(renameFileWithName) => settings.update({ renameFileWithName })}
                  />
                  <Segmented<string>
                    label="Undo history"
                    hint="How many files remember their edits for Ctrl+Z (undo) and Ctrl+Y (redo). The file edited longest ago is forgotten first."
                    value={String(settings.undoFiles)}
                    onChange={(value) => settings.update({ undoFiles: Number(value) })}
                    choices={[
                      { value: '0', label: 'Off' },
                      { value: '5', label: '5 files' },
                      { value: '20', label: '20 files' },
                      { value: '50', label: '50 files' },
                    ]}
                  />
                </Group>
                <Group title="Example campaign and data">
                  <Searchable text="Example campaign reset example campaign">
                    <div className="setting">
                      <span className="setting__label">Example campaign</span>
                      <div className="segmented">
                        <button
                          type="button"
                          className="segmented__button"
                          disabled={!opfsAvailable()}
                          onClick={() => void resetExampleCampaign(() => setOpen(false))}
                        >
                          <Icon name="refresh" size={16} />
                          Reset example campaign…
                        </button>
                      </div>
                      <p className="setting__hint">
                        Rolls the example campaign back to its default: every change you made to it (files, notes,
                        library entries, open tabs) is replaced by the original, and the example opens. Your own
                        campaigns are not touched.
                      </p>
                    </div>
                  </Searchable>
                  <Toggle
                    label="Show JSON data options"
                    hint="Adds Show JSON source to the tile menu of stat sheets, initiative and party files, to view and edit the raw file. Files with problems always open as JSON."
                    checked={settings.showJsonOptions}
                    onChange={(showJsonOptions) => settings.update({ showJsonOptions })}
                  />
                </Group>
              </Panel>

              <Panel id="app" current={current} searching={searching}>
                <Group title="Experiments">
                  <Toggle
                    label="Enable experimental features"
                    hint="Turns on features that are still being tried out. There are none at the moment; new experiments will show up here. On by default only in the latest preview build."
                    checked={experimentalEnabled}
                    onChange={(enableExperimental) => settings.update({ enableExperimental })}
                  />
                </Group>
                {!desktop && (
                  <Group title="Install">
                    <Searchable text="Install app desktop Android apps download releases offline">
                      <div className="setting">
                        <p className="setting__hint">
                          {android
                            ? 'Running as the Android app. It works offline and looks for a new version on start; you are asked before it downloads.'
                            : installed
                              ? 'Running as an installed app. It works offline and updates itself; you are asked before a new version loads.'
                              : isIosInstallable(installed)
                                ? IOS_INSTALL_STEPS
                                : installable
                                  ? 'Install Dungeon Manager to open it in its own window and use it offline.'
                                  : 'Dungeon Manager works offline once loaded. To install it, use your browser\'s "Install app" or "Add to Home Screen" menu item.'}
                        </p>
                        <InstallButton variant="settings" />
                        <a
                          className="text-button settings__releases"
                          href={RELEASES_URL}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <Icon name="download" size={16} />
                          Desktop and Android apps on GitHub
                        </a>
                      </div>
                    </Searchable>
                  </Group>
                )}
              </Panel>
              <Panel id="extensions" current={current} searching={searching}>
                <ExtensionsSettings />
              </Panel>
              <p className="settings__none">No settings match “{query.trim()}”.</p>
            </div>
          </SearchContext.Provider>

          <footer className="settings__footer">
            <button type="button" className="text-button" onClick={settings.reset}>
              Reset to defaults
            </button>
          </footer>
        </div>
      </div>
    </>
  );
}

/** One tab's settings; hidden tabs stay mounted so their state is kept. */
function Panel({
  id,
  current,
  searching,
  children,
}: {
  id: TabId;
  current: TabId;
  searching: boolean;
  children: ReactNode;
}) {
  const prefix = useContext(IdPrefix);
  return (
    <section
      className="settings__section"
      role="tabpanel"
      id={`${prefix}-panel-${id}`}
      aria-labelledby={`${prefix}-tab-${id}`}
      hidden={!searching && current !== id}
    >
      {/* While searching, the results of every tab show under the tab's name (hidden when it has none). */}
      <h3 className="settings__section-title">{TABS.find((t) => t.id === id)?.label}</h3>
      {children}
    </section>
  );
}

/** A sub-topic of a tab: a small title and the settings below it, set off from the one before by a separator. */
/**
 * The game system of new campaigns and of the open one, and the extensions the open campaign switches on (with their
 * licence notes). Switching never changes a file: values of the other system stay in the sheets.
 * See docs/ui/Settings.md#Game system
 */
function GameSystemGroup({ experimental }: { experimental: boolean }) {
  useRegistryVersion((s) => s.version);
  const settings = useSettings();
  const config = useCampaignSystem((s) => s.config);
  const error = useCampaignSystem((s) => s.error);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const current = systemOf(config);
  const offered = (keep: string) =>
    listSystems()
      .filter((s) => !s.experimental || experimental || s.id === keep)
      .map((s) => ({ value: s.id, label: s.experimental ? `${s.name} (experimental)` : s.name }));
  const extensions = listExtensions().filter(
    (e) => !e.core && e.id !== current.extension && !e.systems?.some((s) => s.experimental && !experimental),
  );
  const active = listExtensions().filter((e) => e.attribution && extensionActive(config, e.id, current.extension));
  return (
    <Group title="Game system">
      <Segmented<string>
        label="Game system for new campaigns"
        hint="Used when a campaign is created. Campaigns that already exist keep theirs; a campaign without a choice of its own is D&D 5e."
        value={settings.defaultSystem}
        onChange={(defaultSystem) => settings.update({ defaultSystem })}
        choices={offered(settings.defaultSystem)}
      />
      {hasCampaign && (
        <Segmented<string>
          label="Game system of this campaign"
          hint={`${current.description} Switching changes no file: the values of the other system stay in the sheets and show again when you switch back.`}
          value={current.id}
          onChange={(system) => void useCampaignSystem.getState().setSystem(system)}
          choices={offered(current.id)}
        />
      )}
      {hasCampaign &&
        extensions.map((e) => (
          <Toggle
            key={e.id}
            label={`${e.name} extension in this campaign`}
            hint={`${e.description} Always on in campaigns of its own system.`}
            checked={extensionActive(config, e.id, current.extension)}
            onChange={(on) => void useCampaignSystem.getState().setExtension(e.id, on)}
          />
        ))}
      {error && <p className="setting__hint settings__error">{error}</p>}
      {hasCampaign && config.system !== current.id && (
        <p className="setting__hint">
          This campaign uses “{config.system}”, which is not installed: it is shown with the {current.name} system.
        </p>
      )}
      {hasCampaign &&
        active.map((e) => (
          <p key={e.id} className="setting__hint">
            {e.attribution}
          </p>
        ))}
    </Group>
  );
}

/** Asks before removing an imported extension, then removes it. */
async function askRemove(e: ExternalExtensionInfo): Promise<void> {
  const ok = await confirm({
    title: `Remove ${e.name}?`,
    message:
      'Campaigns that use its game system open with the Generic system until it is imported again. Their files are not changed.',
    confirmLabel: 'Remove',
    danger: true,
  });
  if (ok) await removeExtension(e.id);
}

const readyMessage = (name: string, version: string) =>
  `${name} ${version} is ready. Choose its game system under Settings → Play, or when you create a campaign.`;

/**
 * The Extensions tab: the first-party extensions (built in, or downloaded and updated from their GitHub releases),
 * then *Import extension…* and the other imported extensions, one card each.
 * See docs/ui/Settings.md#Extensions and docs/concepts/External Extensions.md
 */
function ExtensionsSettings() {
  const items = useExternalExtensions((s) => s.items);
  const input = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  // Extensions are kept in IndexedDB; where it is missing (some private windows) nothing can be imported.
  const [canStore, setCanStore] = useState(false);
  useEffect(() => {
    void canStoreExtensions().then(setCanStore);
    void checkFirstPartyReleases();
  }, []);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    setMessage('');
    setError('');
    const result = await inspectPackageFile(file);
    if (!result.ok) return setError(result.error);
    const { package: pkg, update } = result;
    const trust = `${pkg.name} ${pkg.version} is a program that runs inside Dungeon Manager with the same access as the app itself, including your campaign files. Only import extensions from sources you trust.`;
    // Re-imports update right away, except first-party extensions and going back to an older version (importStep).
    const step = importStep(update, isFirstParty(pkg.id));
    if (step === 'same') return setMessage(`${pkg.name} ${pkg.version} is already imported.`);
    const ok =
      step === 'confirm'
        ? await confirm({ title: `Import ${pkg.name}?`, message: trust, confirmLabel: 'Import' })
        : step === 'replace'
          ? await confirm({
              title: `Replace ${pkg.name} with version ${pkg.version}?`,
              message: `${trust}${update === 'older' ? ' This is an older version than the one imported now.' : ''}`,
              confirmLabel: 'Replace',
            })
          : step === 'older'
            ? await confirm({
                title: `Go back to ${pkg.name} ${pkg.version}?`,
                message: `This is an older version than the one imported now. ${pkg.name} ${pkg.version} replaces it.`,
                confirmLabel: 'Replace',
              })
            : true;
    if (!ok) return;
    const failure = await installPackage(pkg);
    if (failure) setError(`${pkg.name} was imported but could not be loaded: ${failure}`);
    else if (update === 'new') setMessage(readyMessage(pkg.name, pkg.version));
    else setMessage(`${pkg.name} was updated to ${pkg.version}.`);
  };

  const others = items.filter((e) => !isFirstParty(e.id));
  return (
    <>
      <Group title="First-party extensions">
        <Searchable text="D&D 5e built in extension SRD game system">
          <article className="extension-card setting" aria-label="D&D 5e">
            <div className="extension-card__head">
              <span className="setting__label">D&amp;D 5e</span>
              <span className="extension-card__badge">Built in</span>
            </div>
            <p className="setting__hint">
              Ability scores, saves, skills, spellcasting and the SRD search. Always installed; a campaign switches it
              off by choosing another game system under Play → Game system.
            </p>
          </article>
        </Searchable>
        {FIRST_PARTY.map((ext) => (
          <FirstPartyCard
            key={ext.id}
            ext={ext}
            item={items.find((i) => i.id === ext.id)}
            canStore={canStore}
            onImport={() => input.current?.click()}
          />
        ))}
      </Group>
      <Group title="Other extensions">
        <Searchable text="Extensions import external game system extension dmext plugin remove update">
          <div className="setting">
            <div className="segmented" hidden={!canStore}>
              <button type="button" className="segmented__button" onClick={() => input.current?.click()}>
                <Icon name="download" size={16} />
                Import extension…
              </button>
            </div>
            <input
              ref={input}
              type="file"
              accept=".dmext"
              hidden
              aria-label="Extension file"
              onChange={(e) => {
                void importFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {message && (
              <p className="setting__hint" role="status">
                {message}
              </p>
            )}
            {error && (
              <p className="setting__hint settings__error" role="alert">
                {error}
              </p>
            )}
            <p className="setting__hint">
              {canStore
                ? 'Extensions add game systems and sheet sections. An extension is a .dmext file, e.g. from the Releases page of its repository. Imported extensions run with the same access as the app and stay on this device.'
                : 'This browser cannot keep extensions (e.g. in a private window), so none can be imported here.'}
            </p>
          </div>
        </Searchable>
        {others.map((e) => (
          <Searchable key={e.id} text={`${e.name} ${e.description} extension`}>
            <ExtensionCard item={e} name={e.name} description={e.description}>
              <button type="button" className="segmented__button" onClick={() => void askRemove(e)}>
                <Icon name="trash" size={16} />
                Remove
              </button>
            </ExtensionCard>
          </Searchable>
        ))}
      </Group>
    </>
  );
}

/** One extension as a card: name, version, switch (when imported), description, load error and its buttons. */
function ExtensionCard({
  item,
  name,
  description,
  status,
  children,
}: {
  item?: ExternalExtensionInfo;
  name: string;
  description: string;
  status?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <article className="extension-card setting" aria-label={name}>
      <div className="extension-card__head">
        <span className="setting__label">
          {name} {item && <span className="text-muted">{item.version}</span>}
        </span>
        {item ? (
          <input
            type="checkbox"
            className="switch"
            aria-label={`${name} extension`}
            checked={item.enabled}
            onChange={(ev) => void setExtensionEnabled(item.id, ev.target.checked)}
          />
        ) : (
          <span className="extension-card__badge">Not installed</span>
        )}
      </div>
      {description && <p className="setting__hint">{description}</p>}
      {item?.error && (
        <p className="setting__hint settings__error" role="alert">
          Could not be loaded: {item.error}
        </p>
      )}
      {status}
      {children && <div className="extension-card__actions segmented">{children}</div>}
      {item?.loaded && <ExtensionSources id={item.id} />}
    </article>
  );
}

/** The creature sources a loaded extension brings, with their stored data (download, import, remove). */
function ExtensionSources({ id }: { id: string }) {
  useRegistryVersion((s) => s.version);
  const sources = getExtension(id)?.creatureSources ?? [];
  return sources
    .filter((source) => source.download || source.parseFile)
    .map((source) => (
      <section key={source.id} className="extension-card__source" aria-label={source.name}>
        <h5 className="extension-card__source-title">{source.name}</h5>
        <SourceDataControls source={source} settings />
      </section>
    ));
}

/** A first-party extension: download it or update it from its GitHub releases, or remove it. */
function FirstPartyCard({
  ext,
  item,
  canStore,
  onImport,
}: {
  ext: FirstPartyExtension;
  item?: ExternalExtensionInfo;
  canStore: boolean;
  onImport: () => void;
}) {
  const latest = useFirstPartyReleases((s) => s.latest[ext.id]);
  const checkError = useFirstPartyReleases((s) => s.errors[ext.id]);
  const checking = useFirstPartyReleases((s) => s.checking);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  // The version imported when the browser was sent to download the file: once another one is imported, the hint to
  // import the download goes away.
  const [downloadedOver, setDownloadedOver] = useState<string | null>(null);
  const browserDownload = downloadedOver !== null && downloadedOver === (item?.version ?? '');
  const action = offer(item?.version, latest ?? null);

  const download = async () => {
    if (!latest) return;
    setBusy(true);
    setMessage('');
    setError('');
    try {
      const text = await fetchReleaseText(latest);
      if (text === null) {
        // The browser build cannot read GitHub's download (no CORS): the browser downloads it, the user imports it.
        window.open(latest.downloadUrl, '_blank', 'noreferrer');
        setDownloadedOver(item?.version ?? '');
        return;
      }
      const result = checkDownloaded(text, ext);
      if (!result.ok) return setError(result.error);
      const failure = await installPackage(result.package);
      if (failure) setError(`${ext.name} was downloaded but could not be loaded: ${failure}`);
      else setMessage(readyMessage(ext.name, result.package.version));
    } catch (e) {
      setError(`Could not download ${ext.name}: ${(e as Error).message}`);
    } finally {
      setBusy(false);
    }
  };

  const status = checking
    ? 'Looking for the newest version…'
    : checkError
      ? `Could not look for a newer version: ${checkError}.`
      : latest === null
        ? 'No release found yet.'
        : latest && !action && item
          ? 'Up to date.'
          : '';
  return (
    <Searchable text={`${ext.name} ${ext.description} extension download update first-party`}>
      <ExtensionCard
        item={item}
        name={ext.name}
        description={ext.description}
        status={
          <>
            {status && <p className="setting__hint">{status}</p>}
            {browserDownload && (
              <p className="setting__hint" role="status">
                Your browser downloads the file. Then import it here:{' '}
                <button type="button" className="text-button extension-card__import" onClick={onImport}>
                  Import the downloaded file…
                </button>
              </p>
            )}
            {message && (
              <p className="setting__hint" role="status">
                {message}
              </p>
            )}
            {error && (
              <p className="setting__hint settings__error" role="alert">
                {error}
              </p>
            )}
          </>
        }
      >
        {action && latest && canStore && (
          <button type="button" className="segmented__button" disabled={busy} onClick={() => void download()}>
            <Icon name="download" size={16} />
            {busy ? 'Downloading…' : action === 'update' ? `Update to ${latest.version}` : `Download ${latest.version}`}
          </button>
        )}
        {item && (
          <button type="button" className="segmented__button" onClick={() => void askRemove(item)}>
            <Icon name="trash" size={16} />
            Remove
          </button>
        )}
        <a className="segmented__button" href={repoUrl(ext)} target="_blank" rel="noreferrer">
          Releases
        </a>
      </ExtensionCard>
    </Searchable>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="settings__group" role="group" aria-label={title}>
      <h4 className="settings__group-title">{title}</h4>
      {children}
    </div>
  );
}

function Toggle({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  if (!matchesSearch(useContext(SearchContext), label, hint)) return null;
  return (
    <div className="setting">
      <label className="setting--toggle">
        <span className="setting__label">{label}</span>
        <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      </label>
      {hint && <p className="setting__hint">{hint}</p>}
    </div>
  );
}

function Segmented<T extends string>({
  label,
  hint,
  value,
  choices,
  onChange,
}: {
  label: string;
  hint?: string;
  value: T;
  choices: Choice<T>[];
  onChange: (value: T) => void;
}) {
  // The dialog and the settings tab are both mounted: a radio group spans the whole page, so each copy needs its own name.
  const prefix = useContext(IdPrefix);
  if (!matchesSearch(useContext(SearchContext), label, hint, ...choices.map((c) => c.label))) return null;
  return (
    <fieldset className="setting">
      <legend className="setting__label">{label}</legend>
      <div className="segmented">
        {choices.map((choice) => (
          <label
            key={choice.value}
            className="segmented__option"
            onContextMenu={
              choice.onContextMenu &&
              ((e) => {
                e.preventDefault();
                choice.onContextMenu?.();
              })
            }
          >
            <input
              type="radio"
              name={`${prefix}-${label}`}
              value={choice.value}
              checked={value === choice.value}
              onChange={() => onChange(choice.value)}
            />
            <span>
              {choice.icon && <Icon name={choice.icon} size={16} />}
              {choice.label}
            </span>
          </label>
        ))}
      </div>
      {hint && <p className="setting__hint">{hint}</p>}
    </fieldset>
  );
}

/** Import, remove and example download of colour themes (JSON files, see `themes.ts`). */
function ThemeImport() {
  const customThemes = useSettings((s) => s.customThemes);
  const colorTheme = useSettings((s) => s.colorTheme);
  const update = useSettings((s) => s.update);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const current = customThemes.find((t) => t.id === colorTheme);

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      const theme = parseThemeFile(await file.text());
      const id = nextThemeId(customThemes);
      update({ customThemes: [...customThemes, { ...theme, id }], colorTheme: id });
      setError('');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'The theme could not be read.');
    }
  };

  const downloadExample = () => downloadTheme(EXAMPLE_THEME);

  return (
    <Searchable text="Colour theme import theme json file font colours example remove">
      <div className="setting">
        <div className="settings__theme-actions">
          <div className="segmented">
            <button type="button" className="segmented__button" onClick={() => input.current?.click()}>
              <Icon name="download" size={16} />
              Import theme…
            </button>
          </div>
          {current && (
            <div className="segmented">
              <button
                type="button"
                className="segmented__button"
                onClick={() =>
                  update({ customThemes: customThemes.filter((t) => t.id !== current.id), colorTheme: 'default' })
                }
              >
                <Icon name="trash" size={16} />
                Remove “{current.name}”
              </button>
            </div>
          )}
          <div className="segmented">
            <button type="button" className="segmented__button" onClick={downloadExample}>
              <Icon name="download" size={16} />
              Download an example theme
            </button>
          </div>
        </div>
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Theme file"
          onChange={(e) => {
            void importFile(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {error && (
          <p className="setting__hint" role="alert">
            {error}
          </p>
        )}
        <p className="setting__hint">
          A theme is a JSON file with a name and colours (dark and light), fonts and corner radius. Download the example
          to see the format.
        </p>
      </div>
    </Searchable>
  );
}

/** Saves a theme as a JSON file (the format `parseThemeFile()` reads). */
function downloadTheme(theme: ThemeFile) {
  const { name, dark, light, shared, fonts } = theme;
  const url = URL.createObjectURL(
    new Blob([JSON.stringify({ name, dark, light, shared, fonts }, null, 2)], { type: 'application/json' }),
  );
  const a = document.createElement('a');
  a.href = url;
  a.download = `${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-theme.json`;
  a.click();
  URL.revokeObjectURL(url);
}

const FONT_MIME: Record<string, string> = { woff2: 'font/woff2', woff: 'font/woff', ttf: 'font/ttf', otf: 'font/otf' };

/** Font files for the chosen imported theme: add one, use it for text or headings, remove it. */
function ThemeFonts() {
  const customThemes = useSettings((s) => s.customThemes);
  const colorTheme = useSettings((s) => s.colorTheme);
  const update = useSettings((s) => s.update);
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');
  const current = customThemes.find((t) => t.id === colorTheme);
  if (!current) return null;
  const change = (next: typeof current) =>
    update({ customThemes: customThemes.map((t) => (t.id === current.id ? next : t)) });

  const addFont = async (file: File | undefined) => {
    if (!file) return;
    const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
    if (!FONT_MIME[ext]) return setError('Fonts are .woff2, .woff, .ttf or .otf files.');
    if (file.size > MAX_FONT_BYTES) return setError(`The font is too big (at most ${MAX_FONT_BYTES / 1024} KB).`);
    const family = fontFamilyOf(file.name);
    const data = `data:${FONT_MIME[ext]};base64,${await blobToBase64(file)}`;
    change(withFont(current, { family, data }));
    setError('');
  };

  return (
    <Searchable text="Font file import theme font woff2 ttf otf headings text">
      <div className="setting">
        <span className="setting__label">Fonts of “{current.name}”</span>
        <ul className="theme-fonts">
          {(current.fonts ?? []).map((font) => (
            <li key={font.family}>
              <span style={{ fontFamily: `'${font.family}'` }}>{font.family}</span>
              <button
                type="button"
                className="text-button"
                onClick={() => change(withFontUse(current, 'font-body', font.family))}
              >
                Use for text
              </button>
              <button
                type="button"
                className="text-button"
                onClick={() => change(withFontUse(current, 'font-heading', font.family))}
              >
                Use for headings
              </button>
              <button
                type="button"
                className="icon-button"
                title={`Remove ${font.family}`}
                onClick={() => change(withoutFont(current, font.family))}
              >
                <Icon name="trash" size={14} label={`Remove ${font.family}`} />
              </button>
            </li>
          ))}
        </ul>
        <div className="segmented">
          <button type="button" className="segmented__button" onClick={() => input.current?.click()}>
            <Icon name="download" size={16} />
            Import font…
          </button>
        </div>
        <input
          ref={input}
          type="file"
          accept=".woff2,.woff,.ttf,.otf,font/*"
          hidden
          aria-label="Font file"
          onChange={(e) => {
            void addFont(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        {error && (
          <p className="setting__hint" role="alert">
            {error}
          </p>
        )}
        <p className="setting__hint">
          A font file (.woff2, .woff, .ttf or .otf, up to {MAX_FONT_BYTES / 1024} KB) is saved inside the theme, so it
          also works offline; the theme can name it as <code>font-body</code> or <code>font-heading</code>.
        </p>
      </div>
    </Searchable>
  );
}
