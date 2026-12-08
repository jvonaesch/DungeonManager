import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { confirm } from '../../app/dialogs/confirmStore';
import { useCampaign } from '../campaign/campaignStore';
import type { Feature } from '../../types/statSheet';
import { closeFeatureLibrary, useLibraryPicker } from './libraryPicker';
import { searchFeatures, useFeatureLibrary, type LibraryScope } from './featureLibrary';
import '../../styles/feature-library.css';

const close = closeFeatureLibrary;

/**
 * Picks a feature from the campaign or global library, mounted once in App.tsx.
 * See docs/ui/Feature Library.md
 */
export function FeatureLibraryDialog() {
  const onPick = useLibraryPicker((s) => s.onPick);
  const open = !!onPick;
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
      className="settings feature-library"
      aria-labelledby="feature-library-title"
      onClose={close}
      onClick={(e) => e.target === e.currentTarget && close()}
    >
      <header className="settings__header">
        <h2 id="feature-library-title">Feature library</h2>
        <button type="button" className="icon-button" onClick={close} title="Close">
          <Icon name="close" label="Close feature library" />
        </button>
      </header>
      {/* Mounted only while open, so the search starts empty every time. */}
      {onPick && <LibraryContent onPick={onPick} />}
    </dialog>
  );
}

function LibraryContent({ onPick }: { onPick: (feature: Feature) => void }) {
  const campaign = useFeatureLibrary((s) => s.campaign);
  const global = useFeatureLibrary((s) => s.global);
  const error = useFeatureLibrary((s) => s.error);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const [query, setQuery] = useState('');

  async function pick(scope: LibraryScope, feature: Feature) {
    onPick(await useFeatureLibrary.getState().use(scope, feature));
    close();
  }

  async function remove(scope: LibraryScope, feature: Feature) {
    const ok = await confirm({
      title: `Remove “${feature.name}” from the ${scope === 'global' ? 'global' : 'campaign'} library?`,
      message: 'Sheets that already use it keep their copy.',
      confirmLabel: 'Remove',
      danger: true,
    });
    if (ok) await useFeatureLibrary.getState().remove(scope, feature.name);
  }

  const sections: { scope: LibraryScope; title: string; hint: string; features: Feature[] }[] = [
    ...(hasCampaign
      ? [
          {
            scope: 'campaign' as const,
            title: 'This campaign',
            hint: 'Saved in the campaign folder.',
            features: searchFeatures(campaign, query),
          },
        ]
      : []),
    {
      scope: 'global',
      title: 'All campaigns',
      hint: 'Kept in this browser. Using one copies it into the campaign library.',
      features: searchFeatures(global, query),
    },
  ];
  const empty = campaign.length === 0 && global.length === 0;

  return (
    <div className="feature-library__body">
      <input
        className="text-input feature-library__search"
        type="search"
        aria-label="Search features"
        placeholder="Search features…"
        value={query}
        autoFocus
        onChange={(e) => setQuery(e.target.value)}
      />
      {error && (
        <p className="feature-library__error" role="alert">
          {error}
        </p>
      )}
      {empty ? (
        <p className="text-muted feature-library__empty">
          The library is empty. Save a feature from a stat sheet in edit mode with its bookmark button.
        </p>
      ) : (
        sections.map((section) => (
          <section key={section.scope} className="feature-library__section" aria-label={section.title}>
            <h3>{section.title}</h3>
            <p className="text-muted feature-library__hint">{section.hint}</p>
            {section.features.length === 0 ? (
              <p className="text-muted feature-library__none">{query ? 'No matches' : 'Nothing saved yet'}</p>
            ) : (
              <ul>
                {section.features.map((feature) => (
                  <li key={feature.name} className="feature-library__item">
                    <button
                      type="button"
                      className="feature-library__pick"
                      onClick={() => void pick(section.scope, feature)}
                    >
                      <span className="feature-library__name">
                        <strong>{feature.name}</strong>
                        {feature.source && <span className="text-muted"> · {feature.source}</span>}
                      </span>
                      {feature.description && (
                        <span className="feature-library__description text-muted">{feature.description}</span>
                      )}
                    </button>
                    <button
                      type="button"
                      className="icon-button icon-button--small"
                      title={`Remove ${feature.name} from the library`}
                      onClick={() => void remove(section.scope, feature)}
                    >
                      <Icon name="trash" size={14} label={`Remove ${feature.name} from the library`} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))
      )}
    </div>
  );
}
