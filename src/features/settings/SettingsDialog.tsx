import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { useUi } from '../../app/uiStore';
import { useSettings, type Settings } from './settingsStore';
import { InstallButton } from '../../app/pwa/InstallButton';
import { usePwa } from '../../app/pwa/pwaStore';
import { useExperimentalEnabled } from './experimental';

import { flushAll } from '../documents/documentStore';
import { opfsAvailable } from '../campaign/example';
import { resetExampleCampaign } from '../campaign/exampleReset';

interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

type TabId = 'appearance' | 'play' | 'files' | 'app';

const TABS: { id: TabId; label: string }[] = [
  { id: 'appearance', label: 'Appearance' },
  { id: 'play', label: 'Play' },
  { id: 'files', label: 'Files' },
  { id: 'app', label: 'App' },
];

/** Downloads of the desktop and Android apps. */
const RELEASES_URL = 'https://github.com/jvonaesch/DungeonManager/releases';

/** Modal settings view. See docs/ui/Settings.md */
export function SettingsDialog() {
  const open = useUi((s) => s.settingsOpen);
  const setOpen = useUi((s) => s.setSettingsOpen);
  const settings = useSettings();
  const installed = usePwa((s) => s.installed);
  const desktop = usePwa((s) => s.desktop);
  const android = usePwa((s) => s.android);
  const installable = usePwa((s) => !!s.installEvent);
  const ref = useRef<HTMLDialogElement>(null);
  const [tab, setTab] = useState<TabId>('appearance');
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
    document.getElementById(`settings-tab-${tabs[next].id}`)?.focus();
  };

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

      <div className="settings__tabs" role="tablist" aria-label="Settings sections">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            id={`settings-tab-${t.id}`}
            className="settings__tab"
            aria-selected={current === t.id}
            aria-controls={`settings-panel-${t.id}`}
            tabIndex={current === t.id ? 0 : -1}
            onClick={() => setTab(t.id)}
            onKeyDown={onTabKey}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* All panels share one grid cell, so the dialog keeps the height of the tallest tab. */}
      <div className="settings__panels">
        <Panel id="appearance" current={current}>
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
            hint="Reduced turns off transitions and dice animations."
            value={settings.motion}
            onChange={(motion) => settings.update({ motion })}
            choices={[
              { value: 'system', label: 'System' },
              { value: 'full', label: 'Full' },
              { value: 'reduced', label: 'Reduced' },
            ]}
          />
        </Panel>

        <Panel id="play" current={current}>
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
            label="Roll history"
            hint="Lists recent rolls in the dice popup."
            checked={settings.rollHistory}
            onChange={(rollHistory) => settings.update({ rollHistory })}
          />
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
            label="Show front matter in notes"
            hint="Shows the front matter of a note (the --- block at the top) as a table above its rendered text."
            checked={settings.showFrontMatter}
            onChange={(showFrontMatter) => settings.update({ showFrontMatter })}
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
        </Panel>

        <Panel id="files" current={current}>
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
            label="Dragging SRD entries into a card index"
            hint="Ask: a popup offers the choices. Card: the entry is stored in the card. File: a new file is created (items, creatures). Library: the entry is saved to the campaign library and the card links to it. An entry that can't be made that way asks instead."
            value={settings.srdDrop}
            onChange={(srdDrop) => settings.update({ srdDrop })}
            choices={[
              { value: 'ask', label: 'Ask' },
              { value: 'card', label: 'Card' },
              { value: 'file', label: 'File' },
              { value: 'library', label: 'Library' },
            ]}
          />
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
          <div className="setting">
            <span className="setting__label">Example campaign</span>
            <div>
              <button
                type="button"
                className="text-button"
                disabled={!opfsAvailable()}
                onClick={() => void resetExampleCampaign(() => setOpen(false))}
              >
                <Icon name="refresh" size={16} />
                Reset example campaign…
              </button>
            </div>
            <p className="setting__hint">
              Rolls the example campaign back to its default: every change you made to it (files, notes, library
              entries, open tabs) is replaced by the original, and the example opens. Your own campaigns are not
              touched.
            </p>
          </div>
          <Toggle
            label="Show JSON data options"
            hint="Adds Show JSON source to the tile menu of stat sheets, initiative and party files, to view and edit the raw file. Files with problems always open as JSON."
            checked={settings.showJsonOptions}
            onChange={(showJsonOptions) => settings.update({ showJsonOptions })}
          />
        </Panel>

        <Panel id="app" current={current}>
          <Toggle
            label="Enable experimental features"
            hint="Turns on features that are still being tried out. There are none at the moment; new experiments will show up here. On by default only in the latest preview build."
            checked={experimentalEnabled}
            onChange={(enableExperimental) => settings.update({ enableExperimental })}
          />
          {!desktop && (
            <div className="setting">
              <p className="setting__hint">
                {android
                  ? 'Running as the Android app. It works offline and looks for a new version on start; you are asked before it downloads.'
                  : installed
                    ? 'Running as an installed app. It works offline and updates itself; you are asked before a new version loads.'
                    : installable
                      ? 'Install Dungeon Manager to open it in its own window and use it offline.'
                      : 'Dungeon Manager works offline once loaded. To install it, use your browser\'s "Install app" or "Add to Home Screen" menu item.'}
              </p>
              <InstallButton variant="settings" />
              <a className="text-button settings__releases" href={RELEASES_URL} target="_blank" rel="noreferrer">
                <Icon name="download" size={16} />
                Desktop and Android apps on GitHub
              </a>
            </div>
          )}
        </Panel>
      </div>

      <footer className="settings__footer">
        <button type="button" className="text-button" onClick={settings.reset}>
          Reset to defaults
        </button>
      </footer>
    </dialog>
  );
}

/** One tab's settings; hidden tabs stay mounted so their state is kept. */
function Panel({ id, current, children }: { id: TabId; current: TabId; children: ReactNode }) {
  return (
    <section
      className="settings__section"
      role="tabpanel"
      id={`settings-panel-${id}`}
      aria-labelledby={`settings-tab-${id}`}
      hidden={current !== id}
    >
      {children}
    </section>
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
  return (
    <fieldset className="setting">
      <legend className="setting__label">{label}</legend>
      <div className="segmented">
        {choices.map((choice) => (
          <label key={choice.value} className="segmented__option">
            <input
              type="radio"
              name={label}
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
