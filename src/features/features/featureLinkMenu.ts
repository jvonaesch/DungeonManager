import type { MenuEntry } from '../../app/menu/menuStore';
import type { Feature } from '../../types/statSheet';
import { openFeatureLibrary } from '../library/libraryPicker';
import { useFeatureLibrary } from '../library/featureLibrary';
import { openLinkSource } from '../library/LinkedName';
import { sameNameEntries } from '../library/sameNameLinks';
import {
  FEATURE_LINKED_FIELDS,
  featureLinkWhere,
  globalFeatureLink,
  libraryFeatureLink,
  setFeatureSync,
  unlinkFeature,
  type FeatureLookup,
} from './featureLinks';

type Linkable = Pick<Feature, 'name' | 'link'>;

/** `feature` linked to the library entry `entry` (the content of the entry replaces its own). */
function linkedTo<T extends Linkable>(feature: T, entry: object, scope: 'global' | 'campaign'): T {
  const record = entry as Record<string, unknown>;
  const base = Object.fromEntries(FEATURE_LINKED_FIELDS.map((f) => [f, undefined]));
  const content = Object.fromEntries(
    FEATURE_LINKED_FIELDS.filter((f) => record[f] !== undefined).map((f) => [f, record[f]]),
  );
  const name = (record.name as string) ?? feature.name;
  const link = scope === 'global' ? globalFeatureLink(name) : libraryFeatureLink(name);
  return { ...feature, ...base, ...content, link } as T;
}

/**
 * The link options in the menu of a feature: for a linked feature whether it updates from its source, opening the
 * source and unlinking; for any other feature linking it to a library feature, with direct entries for a global or
 * campaign library feature of the same name. `apply` stores the changed feature. See docs/ui/Feature Links.md
 */
/** Whether two names differ (ignoring case): only then the menu names the source. */
const differs = (a: string, b: string) => a.trim().toLocaleLowerCase() !== b.trim().toLocaleLowerCase();

export function featureLinkEntries<T extends Linkable>(
  feature: T,
  lookup: FeatureLookup,
  apply: (next: T) => void,
): MenuEntry[] {
  const link = feature.link;
  if (!link) {
    const same = sameNameEntries(feature.name, useFeatureLibrary, (entry, scope) =>
      apply(linkedTo(feature, entry, scope)),
    );
    return [
      ...same,
      {
        label: 'Link to library feature…',
        icon: 'link',
        onSelect: () => openFeatureLibrary((entry, scope) => apply(linkedTo(feature, entry, scope))),
      },
    ];
  }
  const where = featureLinkWhere(link);
  const target = link.global ?? link.library ?? '';
  // Everything about the link sits in one submenu named after what the feature is linked to.
  return [
    {
      label: link.file
        ? `Linked to "${feature.name}" (feature card)`
        : `Linked to ${where}${differs(target, feature.name) ? ` (${target})` : ''}`,
      icon: 'link',
      submenu: [
        {
          label: link.sync ? `Updates from the ${where}` : `Keeps its own copy (${where} link)`,
          icon: link.sync ? 'check' : 'link',
          onSelect: () => apply(setFeatureSync(feature, !link.sync, lookup)),
        },
        {
          label: link.file ? 'Open card index' : 'Open library entry',
          icon: link.file ? ('cards' as const) : ('book' as const),
          onSelect: () => openLinkSource(link, 'features'),
        },
        { label: 'Unlink', icon: 'link', onSelect: () => apply(unlinkFeature(feature, lookup)) },
      ],
    },
  ];
}
