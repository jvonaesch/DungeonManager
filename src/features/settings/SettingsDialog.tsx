import { useEffect, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { useUi } from '../../app/uiStore';
import { useSettings, type Settings } from './settingsStore';

interface Choice<T extends string> {
  value: T;
  label: string;
  icon?: IconName;
}

/** Modal settings view. See docs/ui/Settings.md */
export function SettingsDialog() {
  const open = useUi((s) => s.settingsOpen);
  const setOpen = useUi((s) => s.setSettingsOpen);
  const settings = useSettings();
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
          label="Stat sheets open in"
          value={settings.defaultSheetMode}
          onChange={(defaultSheetMode) => settings.update({ defaultSheetMode })}
          choices={[
            { value: 'view', label: 'View mode' },
            { value: 'edit', label: 'Edit mode' },
          ]}
        />
        <label className="setting setting--toggle">
          <span className="setting__label">Animate dice rolls</span>
          <input
            type="checkbox"
            className="switch"
            checked={settings.diceAnimation}
            onChange={(e) => settings.update({ diceAnimation: e.target.checked })}
          />
        </label>
      </section>

      <footer className="settings__footer">
        <button type="button" className="text-button" onClick={settings.reset}>
          Reset to defaults
        </button>
      </footer>
    </dialog>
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
