import { useEffect } from 'react';
import { Icon } from '../../icons/Icon';
import { useCampaign } from './campaignStore';
import { opfsAvailable } from './example';

/** Open a folder, the example campaign or a recent campaign. See docs/concepts/Campaign Vault.md#Opening a campaign */
export function CampaignPicker({ compact = false }: { compact?: boolean }) {
  const recent = useCampaign((s) => s.recent);
  const { openFolder, openExample, openRecent, forget, loadRecent } = useCampaign.getState();

  useEffect(() => {
    void loadRecent();
  }, [loadRecent]);

  return (
    <div className={`campaign-picker${compact ? ' campaign-picker--compact' : ''}`}>
      <div className="campaign-picker__actions">
        <button type="button" className="mana-button" onClick={() => void openFolder()}>
          <Icon name="folder-open" size={18} />
          Open campaign folder
        </button>
        {opfsAvailable() && (
          <button type="button" className="secondary-button" onClick={() => void openExample()}>
            Try the example campaign
          </button>
        )}
      </div>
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
