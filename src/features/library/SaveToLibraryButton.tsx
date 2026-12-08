import { useEffect, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useCampaign } from '../campaign/campaignStore';
import type { StoreApi, UseBoundStore } from 'zustand';
import type { LibraryScope, LibraryState } from './libraryStore';

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * Bookmark button on a feature or spell in the stat sheet editor: saves it to the campaign or global
 * library of `library` (the feature or spell library). After saving, the bookmark lights up for a moment.
 */
export function SaveToLibraryButton<T extends { name: string }>({
  entry: feature,
  library,
  noun = 'feature',
}: {
  entry: T;
  library: UseBoundStore<StoreApi<LibraryState<T>>>;
  noun?: string;
}) {
  const [saved, setSaved] = useState<LibraryScope | null>(null);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const label = `Save ${feature.name || noun} to the library`;

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 2500);
    return () => clearTimeout(t);
  }, [saved]);

  async function save(scope: LibraryScope) {
    if (await library.getState().save(scope, feature)) setSaved(scope);
  }

  function menuLabel(scope: LibraryScope) {
    const { campaign, global } = library.getState();
    const exists = (scope === 'global' ? global : campaign).some((e) => key(e.name) === key(feature.name));
    const where = scope === 'global' ? 'global library' : 'campaign library';
    return exists ? `Update in ${where}` : `Save to ${where}`;
  }

  return (
    <>
      <button
        type="button"
        className={`icon-button icon-button--small feature__bookmark${saved ? ' feature__bookmark--saved' : ''}`}
        title={saved ? (saved === 'global' ? 'Saved to global library' : 'Saved to campaign library') : label}
        disabled={!feature.name.trim()}
        onClick={(e) =>
          openMenu(
            e.currentTarget,
            [
              ...(hasCampaign
                ? [{ label: menuLabel('campaign'), icon: 'bookmark' as const, onSelect: () => void save('campaign') }]
                : []),
              { label: menuLabel('global'), icon: 'book', onSelect: () => void save('global') },
            ],
            label,
          )
        }
      >
        <Icon name="bookmark" size={14} label={label} />
      </button>
      {/* Announced to screen readers; sighted users see the bookmark light up. */}
      <span className="feature__saved" role="status">
        {saved && (saved === 'global' ? 'Saved to global library' : 'Saved to campaign library')}
      </span>
    </>
  );
}
