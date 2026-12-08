import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { confirm } from '../../app/dialogs/confirmStore';
import { useCampaign } from '../campaign/campaignStore';
import type { Feature } from '../../types/statSheet';
import { closeFeatureLibrary, useLibraryPicker } from './libraryPicker';
import { hasFeature, searchFeatures, useFeatureLibrary, type LibraryScope } from './featureLibrary';
import '../../styles/feature-library.css';

const close = closeFeatureLibrary;
const otherScope = (scope: LibraryScope): LibraryScope => (scope === 'global' ? 'campaign' : 'global');
const libraryName = (scope: LibraryScope) => (scope === 'global' ? 'global library' : 'campaign library');

/**
 * The feature library dialog, mounted once in App.tsx: picks a feature for a stat sheet, or (from the
 * toolbar) edits the campaign and global libraries. See docs/ui/Feature Library.md
 */
export function FeatureLibraryDialog() {
  const state = useLibraryPicker();
  const open = state.mode !== null;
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
        <h2 id="feature-library-title">{state.mode === 'pick' ? 'Add from library' : 'Feature library'}</h2>
        <button type="button" className="icon-button" onClick={close} title="Close">
          <Icon name="close" label="Close feature library" />
        </button>
      </header>
      {/* Mounted only while open, so the search starts empty every time. */}
      {state.mode === 'pick' && <LibraryContent onPick={state.onPick} />}
      {state.mode === 'manage' && <LibraryContent />}
    </dialog>
  );
}

/** Without `onPick` the dialog edits the libraries; with it, clicking an entry picks it. */
function LibraryContent({ onPick }: { onPick?: (feature: Feature) => void }) {
  const campaign = useFeatureLibrary((s) => s.campaign);
  const global = useFeatureLibrary((s) => s.global);
  const error = useFeatureLibrary((s) => s.error);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const [query, setQuery] = useState('');
  // Entry being edited: its library and name (null name: a new entry).
  const [editing, setEditing] = useState<{ scope: LibraryScope; name: string | null } | null>(null);
  const manage = !onPick;

  async function pick(scope: LibraryScope, feature: Feature) {
    onPick?.(await useFeatureLibrary.getState().use(scope, feature));
    close();
  }

  async function remove(scope: LibraryScope, feature: Feature) {
    const elsewhere =
      scope === 'global'
        ? 'It disappears from the global library for every campaign in this browser.'
        : 'It disappears from this campaign’s library file.';
    const ok = await confirm({
      title: `Delete “${feature.name}” from the ${libraryName(scope)}?`,
      message: `${elsewhere} This cannot be undone. Stat sheets that already use it keep their own copy.`,
      confirmLabel: 'Delete for good',
      danger: true,
      focusCancel: true,
    });
    if (ok) await useFeatureLibrary.getState().remove(scope, feature.name);
  }

  async function copy(scope: LibraryScope, feature: Feature) {
    const target = otherScope(scope);
    const list = target === 'global' ? global : campaign;
    if (hasFeature(list, feature.name)) {
      const ok = await confirm({
        title: `Replace “${feature.name}” in the ${libraryName(target)}?`,
        message: `The ${libraryName(target)} already has a feature with this name.`,
        confirmLabel: 'Replace',
      });
      if (!ok) return;
    }
    await useFeatureLibrary.getState().save(target, feature);
  }

  const sections: { scope: LibraryScope; title: string; hint: string; all: Feature[] }[] = [
    ...(hasCampaign
      ? [{ scope: 'campaign' as const, title: 'This campaign', hint: 'Saved in the campaign folder.', all: campaign }]
      : []),
    {
      scope: 'global',
      title: 'All campaigns',
      hint: manage
        ? 'Kept in this browser, shared by all campaigns.'
        : 'Kept in this browser. Using one copies it into the campaign library.',
      all: global,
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
      {empty && !manage ? (
        <p className="text-muted feature-library__empty">
          The library is empty. Save a feature from a stat sheet in edit mode with its bookmark button, or add one with
          the library button in the toolbar.
        </p>
      ) : (
        sections.map((section) => {
          const features = searchFeatures(section.all, query);
          const adding = editing?.scope === section.scope && editing.name === null;
          return (
            <section key={section.scope} className="feature-library__section" aria-label={section.title}>
              <div className="feature-library__section-head">
                <h3>{section.title}</h3>
                {manage && (
                  <button
                    type="button"
                    className="text-button sheet__add"
                    onClick={() => setEditing({ scope: section.scope, name: null })}
                  >
                    <Icon name="plus" size={14} />
                    New feature
                  </button>
                )}
              </div>
              <p className="text-muted feature-library__hint">{section.hint}</p>
              {adding && (
                <FeatureEditor
                  scope={section.scope}
                  feature={{ name: '', description: '' }}
                  oldName={null}
                  onDone={() => setEditing(null)}
                />
              )}
              {features.length === 0 && !adding ? (
                <p className="text-muted feature-library__none">{query ? 'No matches' : 'Nothing saved yet'}</p>
              ) : (
                <ul>
                  {features.map((feature) =>
                    editing?.scope === section.scope && editing.name === feature.name ? (
                      <li key={feature.name}>
                        <FeatureEditor
                          scope={section.scope}
                          feature={feature}
                          oldName={feature.name}
                          onDone={() => setEditing(null)}
                        />
                      </li>
                    ) : (
                      <li key={feature.name} className="feature-library__item">
                        <button
                          type="button"
                          className="feature-library__pick"
                          title={manage ? `Edit ${feature.name}` : undefined}
                          onClick={() =>
                            manage
                              ? setEditing({ scope: section.scope, name: feature.name })
                              : void pick(section.scope, feature)
                          }
                        >
                          <span className="feature-library__name">
                            <strong>{feature.name}</strong>
                            {feature.source && <span className="text-muted"> · {feature.source}</span>}
                          </span>
                          {feature.description && (
                            <span className="feature-library__description text-muted">{feature.description}</span>
                          )}
                        </button>
                        {manage && (hasCampaign || section.scope === 'campaign') && (
                          <button
                            type="button"
                            className="icon-button icon-button--small"
                            title={`Copy ${feature.name} to the ${libraryName(otherScope(section.scope))}`}
                            onClick={() => void copy(section.scope, feature)}
                          >
                            <Icon
                              name={section.scope === 'global' ? 'bookmark' : 'book'}
                              size={14}
                              label={`Copy ${feature.name} to the ${libraryName(otherScope(section.scope))}`}
                            />
                          </button>
                        )}
                        <button
                          type="button"
                          className="icon-button icon-button--small"
                          title={`Delete ${feature.name} from the library`}
                          onClick={() => void remove(section.scope, feature)}
                        >
                          <Icon name="trash" size={14} label={`Delete ${feature.name} from the library`} />
                        </button>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </section>
          );
        })
      )}
    </div>
  );
}

/** Inline form to edit or create a library entry. */
function FeatureEditor({
  scope,
  feature,
  oldName,
  onDone,
}: {
  scope: LibraryScope;
  feature: Feature;
  oldName: string | null;
  onDone: () => void;
}) {
  const [draft, setDraft] = useState(feature);
  const what = oldName ?? 'new feature';

  async function save() {
    const store = useFeatureLibrary.getState();
    const list = scope === 'global' ? store.global : store.campaign;
    if (oldName === null && hasFeature(list, draft.name)) {
      useFeatureLibrary.setState({ error: `The library already has a feature called “${draft.name.trim()}”.` });
      return;
    }
    const ok = oldName === null ? await store.save(scope, draft) : await store.update(scope, oldName, draft);
    if (ok) onDone();
  }

  return (
    <form
      className="feature-library__editor"
      aria-label={`Edit ${what}`}
      onSubmit={(e) => {
        e.preventDefault();
        void save();
      }}
    >
      <div className="feature-library__editor-row">
        <input
          className="text-input"
          aria-label="Name"
          placeholder="Name"
          value={draft.name}
          autoFocus
          onChange={(e) => setDraft({ ...draft, name: e.target.value })}
        />
        <input
          className="text-input"
          aria-label="Source"
          placeholder="Source"
          value={draft.source ?? ''}
          onChange={(e) => setDraft({ ...draft, source: e.target.value || undefined })}
        />
      </div>
      <textarea
        className="text-input"
        aria-label="Description"
        placeholder="Description"
        rows={4}
        value={draft.description}
        onChange={(e) => setDraft({ ...draft, description: e.target.value })}
      />
      <div className="dialog__actions">
        <button type="button" className="text-button" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="mana-button">
          Save
        </button>
      </div>
    </form>
  );
}
