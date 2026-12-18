import { useEffect, useRef, useState } from 'react';
import { useFocusWhenOpen } from '../../app/dialogs/useFocusWhenOpen';
import { Icon } from '../../icons/Icon';
import { useCampaign } from './campaignStore';
import { browserStorageWritable, fallbackHint, folderLimitReason } from './browserSupport';
import { confirm } from '../../app/dialogs/confirmStore';
import { basename, validateName } from './fs/paths';
import { useSettings } from '../settings/settingsStore';
import { useExperimentalEnabled } from '../settings/experimental';
import { listExtensionExamples, listSystems, useRegistryVersion } from '../../systems/registry';

/** Name field for "Create a campaign": a new, empty campaign stored in this browser. */
function CreateCampaignForm({ onDone }: { onDone: () => void }) {
  const [name, setName] = useState('New Campaign');
  // The game system starts with the one chosen in Settings (D&D 5e unless changed).
  const [system, setSystem] = useState(() => useSettings.getState().defaultSystem);
  const experimental = useExperimentalEnabled();
  useRegistryVersion((s) => s.version);
  const systems = listSystems().filter((s) => !s.experimental || experimental || s.id === system);
  const [problem, setProblem] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  useFocusWhenOpen(nameRef);
  return (
    <form
      className="campaign-picker__create"
      aria-label="Create a campaign"
      onSubmit={(e) => {
        e.preventDefault();
        const invalid = validateName(name);
        setProblem(invalid);
        if (!invalid)
          void useCampaign
            .getState()
            .createCampaign(name, system)
            .then((ok) => ok && onDone());
      }}
    >
      <label htmlFor="new-campaign-name">Campaign name</label>
      <input
        id="new-campaign-name"
        className="text-input"
        ref={nameRef}
        value={name}
        onFocus={(e) => e.currentTarget.select()}
        onChange={(e) => {
          setName(e.target.value);
          setProblem(null);
        }}
        onKeyDown={(e) => e.key === 'Escape' && onDone()}
        aria-invalid={problem ? true : undefined}
        aria-describedby="new-campaign-hint"
      />
      <p id="new-campaign-hint" className={problem ? 'campaign-picker__error' : 'campaign-picker__note text-muted'}>
        {problem ??
          (folderLimitReason()
            ? 'Stored in this browser. Export it as a .zip from the campaign menu to keep a copy on your device.'
            : 'Stored in this browser. “Save as…” in the campaign menu writes it to a folder later.')}
      </p>
      <label htmlFor="new-campaign-system">Game system</label>
      <select
        id="new-campaign-system"
        className="text-input"
        value={system}
        onChange={(e) => setSystem(e.target.value)}
      >
        {systems.map((s) => (
          <option key={s.id} value={s.id}>
            {s.experimental ? `${s.name} (experimental)` : s.name}
          </option>
        ))}
      </select>
      <div className="campaign-picker__create-actions">
        <button type="button" className="text-button" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="mana-button">
          Create
        </button>
      </div>
    </form>
  );
}

/** Open a folder, create a campaign in the browser, the example campaign or a recent campaign. See docs/concepts/Campaign Vault.md#Opening a campaign */
export function CampaignPicker({ compact = false }: { compact?: boolean }) {
  const recent = useCampaign((s) => s.recent);
  const nativeRecent = useCampaign((s) => s.nativeRecent);
  const copies = useCampaign((s) => s.browserCopies);
  const resume = useCampaign((s) => s.resume);
  const {
    resumeLast,
    openFolder,
    openExample,
    openRecent,
    forget,
    openNativeRecent,
    forgetNative,
    loadRecent,
    openBrowserCopy,
    deleteBrowserCopy,
  } = useCampaign.getState();
  const limit = folderLimitReason();
  const experimental = useExperimentalEnabled();
  useRegistryVersion((s) => s.version);
  const extensionExamples = listExtensionExamples();
  const [creating, setCreating] = useState(false);
  const zipInput = useRef<HTMLInputElement>(null);

  async function remove(name: string) {
    const ok = await confirm({
      title: `Delete “${name}” from this browser?`,
      message: 'The copy stored in this browser is deleted for good. Export it as a .zip first to keep it.',
      confirmLabel: 'Delete',
      danger: true,
    });
    if (ok) await deleteBrowserCopy(name);
  }

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  return (
    <div className={`campaign-picker${compact ? ' campaign-picker--compact' : ''}`}>
      {resume && (
        <button type="button" className="mana-button campaign-picker__resume" onClick={() => void resumeLast()}>
          <Icon name="folder-open" size={18} />
          Continue with {resume.name}
        </button>
      )}
      <div className="campaign-picker__actions">
        <button type="button" className={resume ? 'secondary-button' : 'mana-button'} onClick={() => void openFolder()}>
          <Icon name="folder-open" size={18} />
          Open campaign folder
        </button>
        {browserStorageWritable() && (
          <button
            type="button"
            className="secondary-button"
            aria-expanded={creating}
            onClick={() => setCreating((c) => !c)}
          >
            <Icon name="folder-plus" size={18} />
            Create a campaign
          </button>
        )}
        {browserStorageWritable() && (
          <>
            <button type="button" className="secondary-button" onClick={() => zipInput.current?.click()}>
              <Icon name="file-plus" size={18} />
              Import a .zip
            </button>
            <input
              ref={zipInput}
              type="file"
              accept=".zip,application/zip"
              hidden
              aria-label="Campaign .zip file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = '';
                if (file) void useCampaign.getState().importZip(file);
              }}
            />
          </>
        )}
        {browserStorageWritable() && (
          <button type="button" className="secondary-button" onClick={() => void openExample()}>
            Try the example campaign
          </button>
        )}
        {/* Examples of imported extensions; an experimental extension's shows only while experimental features are on. */}
        {browserStorageWritable() &&
          extensionExamples
            .filter(({ extension }) => experimental || !extension.experimental)
            .map(({ example }) => (
              <button
                key={example.id}
                type="button"
                className="secondary-button"
                onClick={() => void openExample(false, example.id)}
              >
                Try the {example.label}
              </button>
            ))}
      </div>
      {creating && <CreateCampaignForm onDone={() => setCreating(false)} />}
      {limit && (
        <p className="campaign-picker__note text-muted" role="note">
          {limit} {fallbackHint()}
        </p>
      )}
      {copies.length > 0 && (
        <section className="campaign-picker__recent">
          <h3>In this browser</h3>
          <ul>
            {copies.map((name) => (
              <li key={name}>
                <button
                  type="button"
                  className="campaign-picker__recent-item"
                  onClick={() => void openBrowserCopy(name)}
                >
                  <Icon name="monitor" size={16} />
                  <span>{name}</span>
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  title={`Delete ${name} from this browser`}
                  onClick={() => void remove(name)}
                >
                  <Icon name="trash" size={14} label={`Delete ${name} from this browser`} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      {recent.length + nativeRecent.length > 0 && (
        <section className="campaign-picker__recent">
          <h3>Recent</h3>
          <ul>
            {nativeRecent
              .map((r) => ({ ...r, label: r.base ? basename(r.base) : r.name }))
              .map((r) => (
                <li key={r.id}>
                  <button
                    type="button"
                    className="campaign-picker__recent-item"
                    onClick={() => void openNativeRecent(r)}
                  >
                    <Icon name="folder-open" size={16} />
                    <span>{r.label}</span>
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button--small"
                    title={`Remove ${r.label} from recent`}
                    onClick={() => void forgetNative(r.id)}
                  >
                    <Icon name="close" size={14} label={`Remove ${r.label} from recent`} />
                  </button>
                </li>
              ))}
            {recent.map((r) => (
              <li key={r.id}>
                <button type="button" className="campaign-picker__recent-item" onClick={() => void openRecent(r)}>
                  <Icon name="folder-open" size={16} />
                  <span>{r.name}</span>
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  title={`Remove ${r.name} from recent`}
                  onClick={() => void forget(r.id)}
                >
                  <Icon name="close" size={14} label={`Remove ${r.name} from recent`} />
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
