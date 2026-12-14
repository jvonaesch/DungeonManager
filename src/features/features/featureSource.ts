import { serializeDataFile } from '../../types/dataFile';
import type { CardIndex } from '../../types/cardIndex';
import type { Feature, FeatureLink } from '../../types/statSheet';
import { updateCard } from '../cards/cardEdits';
import { useDocuments } from '../documents/documentStore';
import { useFeatureLibrary } from '../library/featureLibrary';
import { effectiveFeatureLink, featureLinkSource, type FeatureLookup } from './featureLinks';

/**
 * Editing a synced feature edits its source, like items (`items/itemSource.ts`): the change made on a feature card is
 * written to the end of its chain of synced links (a library entry, or a feature card of another index).
 * See docs/ui/Feature Links.md#Editing a linked feature
 */
export type FeatureSource =
  { kind: 'library'; scope: 'global' | 'campaign'; name: string } | { kind: 'card'; file: string; id: string };

const MAX_CHAIN = 5;

/** The feature that holds the content `feature` shows: the end of its chain of synced links. */
export function featureSourceOf(feature: Pick<Feature, 'link'>, lookup: FeatureLookup): FeatureSource | undefined {
  let link: FeatureLink | undefined = feature.link;
  for (let depth = 0; link?.sync && depth < MAX_CHAIN; depth++) {
    link = effectiveFeatureLink(link, lookup);
    const found = featureLinkSource(link, lookup);
    if (!found) return undefined;
    const next = (found as { link?: FeatureLink }).link;
    if (next?.sync) {
      link = next;
      continue;
    }
    if (link.file && link.feature) return { kind: 'card', file: link.file, id: link.feature };
    if (link.global) return { kind: 'library', scope: 'global', name: link.global };
    if (link.library) return { kind: 'library', scope: 'campaign', name: link.library };
    return undefined;
  }
  return undefined;
}

/** What the banner on a card says is being edited, e.g. `the global library`. */
export function describeFeatureSource(source: FeatureSource): string {
  if (source.kind === 'card') return `the card index ${source.file}`;
  return source.scope === 'global' ? 'the global library' : 'the campaign library';
}

/** Whether the name can be changed through the source: links to a library feature follow it by name. */
export const featureNameEditable = (source: FeatureSource) => source.kind === 'card';

/** Writes a change of a feature's fields to its source. */
export async function writeFeatureSource(source: FeatureSource, patch: Partial<Feature>): Promise<void> {
  const { link: _link, ...fields } = patch;
  void _link;
  if (source.kind === 'library') {
    const { name: _name, ...rest } = fields;
    void _name;
    const store = useFeatureLibrary.getState();
    const entry = (source.scope === 'global' ? store.global : store.campaign).find(
      (f) => f.name.trim().toLocaleLowerCase() === source.name.trim().toLocaleLowerCase(),
    );
    if (entry) await store.update(source.scope, entry.name, { ...entry, ...rest });
    return;
  }
  const docs = useDocuments.getState();
  if (!docs.docs[source.file]) await docs.load(source.file);
  const doc = useDocuments.getState().docs[source.file];
  if (doc?.parsed.status !== 'valid' || doc.parsed.type !== 'cardIndex') return;
  const next = updateCard(doc.parsed.data as CardIndex, source.id, fields as never);
  useDocuments.getState().setText(source.file, serializeDataFile(next));
}
