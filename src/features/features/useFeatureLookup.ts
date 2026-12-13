import { useEffect, useMemo, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CardIndex } from '../../types/cardIndex';
import type { ParsedFile } from '../../types/dataFile';
import type { Feature } from '../../types/statSheet';
import { useDocuments } from '../documents/documentStore';
import { documentPanels, useWorkspace, type DocumentParams } from '../workspace/workspaceStore';
import { useFeatureLibrary } from '../library/featureLibrary';
import { linkedFeatureFiles, makeFeatureLookup, resolveFeature, type FeatureLookup } from './featureLinks';

function indexOf(parsed: ParsedFile | undefined): CardIndex | undefined {
  return parsed?.status === 'valid' && parsed.type === 'cardIndex' ? (parsed.data as CardIndex) : undefined;
}

/**
 * The data that feature links point at: the card index files that `features` link to (loaded as documents, so they
 * follow edits, and unloaded again when no tab shows them) and the feature libraries. See docs/ui/Feature Links.md
 */
export function useFeatureLookup(features: readonly Pick<Feature, 'link'>[]): FeatureLookup {
  const key = linkedFeatureFiles(features).sort().join('\n');
  const direct = useMemo(() => (key ? key.split('\n') : []), [key]);
  const docs = useDocuments(useShallow((s) => direct.map((p) => s.docs[p])));
  const chainedKey = useMemo(() => {
    const more = docs.flatMap((d) =>
      linkedFeatureFiles(indexOf(d?.parsed)?.cards.filter((c) => c.kind === 'feature') ?? []),
    );
    return [...new Set(more.filter((p) => !direct.includes(p)))].sort().join('\n');
  }, [docs, direct]);
  const all = useMemo(() => [...direct, ...(chainedKey ? chainedKey.split('\n') : [])], [direct, chainedKey]);
  const parsed = useDocuments(useShallow((s) => all.map((p) => s.docs[p])));
  const library = useFeatureLibrary((s) => s.campaign);
  const global = useFeatureLibrary((s) => s.global);

  const missing = all.filter((_, i) => !parsed[i]).join('\n');
  useEffect(() => {
    if (!missing) return;
    const { load } = useDocuments.getState();
    for (const path of missing.split('\n')) void load(path);
  }, [missing]);

  const used = useRef(all);
  useEffect(() => {
    used.current = all;
  }, [all]);
  useEffect(
    () => () => {
      const shown = new Set(
        documentPanels(useWorkspace.getState().api).map((p) => (p.params as unknown as DocumentParams).path),
      );
      for (const path of used.current) if (!shown.has(path)) void useDocuments.getState().unload(path);
    },
    [],
  );

  return useMemo(() => {
    const files: Record<string, CardIndex | undefined> = {};
    all.forEach((path, i) => {
      const file = indexOf(parsed[i]?.parsed);
      if (file) files[path] = file;
    });
    return makeFeatureLookup(files, library, global);
  }, [all, parsed, library, global]);
}

/** `features` with the content of synced links applied. */
export function useResolvedFeatures<T extends Pick<Feature, 'name' | 'link'>>(features: readonly T[]): T[] {
  const lookup = useFeatureLookup(features);
  return useMemo(() => features.map((f) => resolveFeature(f, lookup)), [features, lookup]);
}
