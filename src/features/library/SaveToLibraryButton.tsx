import { useEffect, useState } from 'react';
import { Icon } from '../../icons/Icon';
import { openMenu } from '../../app/menu/menuStore';
import { useCampaign } from '../campaign/campaignStore';
import type { Feature } from '../../types/statSheet';
import { hasFeature, useFeatureLibrary, type LibraryScope } from './featureLibrary';

/**
 * Bookmark button on a feature in the stat sheet editor: saves it to the campaign or global library.
 * After saving, the bookmark lights up for a moment.
 */
export function SaveToLibraryButton({ feature }: { feature: Feature }) {
  const [saved, setSaved] = useState<LibraryScope | null>(null);
  const hasCampaign = useCampaign((s) => !!s.fs);
  const label = `Save ${feature.name || 'feature'} to the library`;

  useEffect(() => {
    if (!saved) return;
    const t = setTimeout(() => setSaved(null), 2500);
    return () => clearTimeout(t);
  }, [saved]);

  async function save(scope: LibraryScope) {
    if (await useFeatureLibrary.getState().save(scope, feature)) setSaved(scope);
  }

  function menuLabel(scope: LibraryScope) {
    const { campaign, global } = useFeatureLibrary.getState();
    const exists = hasFeature(scope === 'global' ? global : campaign, feature.name);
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
