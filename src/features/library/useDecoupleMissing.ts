import { useEffect } from 'react';
import { useDocuments } from '../documents/documentStore';

/** The parts of a feature, item or spell link that say where it points. */
interface LinkLike {
  file?: string;
  global?: string;
  library?: string;
}

/**
 * Decouples entries whose link source no longer exists (a deleted library entry, or a card or spell removed from its
 * file): `decouple` gets their indexes and keeps them as own copies. Nothing is decided while the data is not there:
 * a file that is not loaded yet, or the campaign library before it was read, count as present. Only when `enabled`
 * (the sheet is editable). See docs/ui/Library Links.md
 */
export function useDecoupleMissing<T extends { link?: LinkLike }>(
  entries: readonly T[],
  /** The source a link points at, undefined when it is missing. */
  find: (link: NonNullable<T['link']>) => unknown,
  campaignLoaded: boolean,
  enabled: boolean,
  decouple: (indexes: number[]) => void,
) {
  useEffect(() => {
    if (!enabled) return;
    const docs = useDocuments.getState().docs;
    const gone: number[] = [];
    entries.forEach((entry, i) => {
      const link = entry.link as NonNullable<T['link']> | undefined;
      if (!link) return;
      if (link.file) {
        const doc = docs[link.file];
        if (doc?.parsed.status !== 'valid') return;
      } else if (!link.global && !campaignLoaded) return;
      if (find(link) === undefined) gone.push(i);
    });
    if (gone.length) decouple(gone);
    // `decouple` and `find` change with every render; what matters is the data they look at.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entries, enabled, campaignLoaded, find]);
}
