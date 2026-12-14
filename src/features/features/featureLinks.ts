import type { CardIndex, FeatureCard } from '../../types/cardIndex';
import type { Feature, FeatureLink } from '../../types/statSheet';
import { libraryFallback } from '../library/libraryRef';

/**
 * Feature links, like item links (`items/itemLinks.ts`): a feature can stand for a feature of the global library, of the
 * campaign library or a feature card of a card index. A feature with `link.sync` shows the content of its source,
 * which may itself be linked on. Plain data code; `useFeatureLookup.ts` supplies the data. See docs/ui/Feature Links.md
 */

/** The fields a link copies from its source (everything but the feature's own state: id and link). */
export const FEATURE_LINKED_FIELDS = ['name', 'description', 'source'] as const;

type Linkable = Pick<Feature, 'name' | 'link'>;
/** A feature of a library or a feature card. */
type Entry = Pick<Feature, 'name' | 'description' | 'source'> & { link?: FeatureLink };

/** Looks up what a link points at; undefined when it is missing (or not loaded yet). */
export interface FeatureLookup {
  global: (name: string) => Entry | undefined;
  library: (name: string) => Entry | undefined;
  card: (file: string, id: string) => FeatureCard | undefined;
}

const key = (name: string) => name.trim().toLocaleLowerCase();

/**
 * The link that is followed: a link to a card that also names a library feature (see `libraryFallback`) falls back to
 * the library feature while the card is missing. See docs/ui/Library Links.md#Fallback to the library
 */
export function effectiveFeatureLink(link: FeatureLink, lookup: FeatureLookup): FeatureLink {
  if (link.file && link.feature && (link.global || link.library) && !lookup.card(link.file, link.feature)) {
    const { file: _file, feature: _feature, ...rest } = link;
    void _file;
    void _feature;
    return rest;
  }
  return link;
}

/** The feature a link points at, without following its own link. */
export function featureLinkSource(link: FeatureLink, lookup: FeatureLookup): Entry | undefined {
  link = effectiveFeatureLink(link, lookup);
  if (link.file && link.feature) return lookup.card(link.file, link.feature);
  if (link.library) return lookup.library(link.library);
  if (link.global) return lookup.global(link.global);
  return undefined;
}

/** A string that stands for what a link points at, to detect cycles. */
export const featureLinkKey = (link: FeatureLink) =>
  link.file && link.feature
    ? `${link.file}\n${link.feature}`
    : link.global
      ? `global\n${key(link.global)}`
      : `lib\n${key(link.library ?? '')}`;

/** `feature` with the content of its source: its own fields stay when it is not synced or the source is missing. */
export function resolveFeature<T extends Linkable>(feature: T, lookup: FeatureLookup, seen: string[] = []): T {
  const link = feature.link;
  if (!link?.sync) return feature;
  const id = featureLinkKey(link);
  if (seen.includes(id) || seen.length > 4) return feature;
  const found = featureLinkSource(link, lookup);
  if (!found) return feature;
  const source = resolveFeature(found as unknown as T, lookup, [...seen, id]);
  const merged = { ...feature } as Record<string, unknown>;
  for (const field of FEATURE_LINKED_FIELDS) {
    const value = (source as Record<string, unknown>)[field];
    if (value === undefined) delete merged[field];
    else merged[field] = value;
  }
  return merged as T;
}

/** Whether the link is set and keeps the feature up to date. */
export const isFeatureSynced = (feature: Pick<Feature, 'link'>) => !!feature.link?.sync;

/** A link to a feature card of a card index file. */
export const featureCardLink = (file: string, feature: string, sync = true, origin?: FeatureLink): FeatureLink => ({
  file,
  feature,
  ...libraryFallback(origin),
  ...(sync ? { sync } : {}),
});
/** A link to a feature of the campaign library. */
export const libraryFeatureLink = (name: string, sync = true): FeatureLink => ({
  library: name,
  ...(sync ? { sync } : {}),
});
/** A link to a feature of the global library. */
export const globalFeatureLink = (name: string, sync = true): FeatureLink => ({
  global: name,
  ...(sync ? { sync } : {}),
});

/** What a link points at, for messages: `global library`, `campaign library` or `card index`. */
export const featureLinkWhere = (link: FeatureLink) =>
  link.global ? 'global library' : link.file ? 'card index' : 'campaign library';

/** Changes whether a linked feature follows its source: switching it off keeps what is shown as the feature's own copy. */
export function setFeatureSync<T extends Linkable>(feature: T, sync: boolean, lookup: FeatureLookup): T {
  if (!feature.link) return feature;
  if (sync) return resolveFeature({ ...feature, link: { ...feature.link, sync: true } }, lookup);
  const baked = resolveFeature(feature, lookup);
  const link = { ...feature.link };
  delete link.sync;
  return { ...baked, link };
}

/** `feature` without its link, keeping the content it shows now. */
export function unlinkFeature<T extends Linkable>(feature: T, lookup: FeatureLookup): T {
  const baked = { ...resolveFeature(feature, lookup) };
  delete baked.link;
  return baked;
}

/** A feature that follows `link` with the content of its source. */
export function linkedSheetFeature(source: Entry, link: FeatureLink): Feature {
  const feature: Feature = { name: source.name, description: source.description, link };
  if (source.source) feature.source = source.source;
  return feature;
}

const cardsOfIndex = (file: CardIndex | undefined): FeatureCard[] =>
  (file?.cards.filter((c) => c.kind === 'feature') as FeatureCard[] | undefined) ?? [];

/** A lookup over card index files by path and the feature libraries. */
export function makeFeatureLookup(
  files: Record<string, CardIndex | undefined>,
  library: readonly Entry[],
  global: readonly Entry[] = [],
): FeatureLookup {
  return {
    global: (name) => global.find((f) => key(f.name) === key(name)),
    library: (name) => library.find((f) => key(f.name) === key(name)),
    card: (file, id) => cardsOfIndex(files[file]).find((c) => c.id === id),
  };
}

/** Paths of the card index files the links of `features` point at. */
export function linkedFeatureFiles(features: readonly Pick<Feature, 'link'>[]): string[] {
  return [...new Set(features.flatMap((f) => (f.link?.file && f.link.feature ? [f.link.file] : [])))];
}
