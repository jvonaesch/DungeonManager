import { useEffect } from 'react';
import { Icon } from '../../icons/Icon';
import { useCampaign } from './campaignStore';
import { browserStorageWritable, fallbackHint, folderLimitReason } from './browserSupport';
import { confirm } from '../../app/dialogs/confirmStore';

/** Open a folder, the example campaign or a recent campaign. See docs/concepts/Campaign Vault.md#Opening a campaign */
export function CampaignPicker({ compact = false }: { compact?: boolean }) {
  const recent = useCampaign((s) => s.recent);
  const copies = useCampaign((s) => s.browserCopies);
  const resume = useCampaign((s) => s.resume);
  const { resumeLast, openFolder, openExample, openRecent, forget, loadRecent, openBrowserCopy, deleteBrowserCopy } =
    useCampaign.getState();
  const limit = folderLimitReason();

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
          <button type="button" className="secondary-button" onClick={() => void openExample()}>
            Try the example campaign
          </button>
        )}
      </div>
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
      {recent.length > 0 && (
        <section className="campaign-picker__recent">
          <h3>Recent</h3>
          <ul>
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
