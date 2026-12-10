import { useEffect, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { useUi } from '../../app/uiStore';
import { useSettings, type Settings } from './settingsStore';
import { InstallButton } from '../../app/pwa/InstallButton';
import { usePwa } from '../../app/pwa/pwaStore';

import { flushAll } from '../documents/documentStore';

interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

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

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  return (
    <dialog
      ref={ref}
      className="settings"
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

      <section className="settings__section">
        <h3>Appearance</h3>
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
      </section>

      <section className="settings__section">
        <h3>Play</h3>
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
      </section>

      <section className="settings__section">
        <h3>Files</h3>
        <Toggle
          label="Show images in the file tree"
          hint="Portraits and other images are hidden in the sidebar by default."
          checked={settings.showImages}
          onChange={(showImages) => settings.update({ showImages })}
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
        <Toggle
          label="Show JSON data options"
          hint="Adds Show JSON source to the tile menu of stat sheets, initiative and party files, to view and edit the raw file. Files with problems always open as JSON."
          checked={settings.showJsonOptions}
          onChange={(showJsonOptions) => settings.update({ showJsonOptions })}
        />
      </section>

      {/* The desktop app needs no hint; everywhere else the App section links to the downloads (Settings.md#App). */}
      {!desktop && (
        <section className="settings__section">
          <h3>App</h3>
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
        </section>
      )}

      <footer className="settings__footer">
        <button type="button" className="text-button" onClick={settings.reset}>
          Reset to defaults
        </button>
      </footer>
    </dialog>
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
