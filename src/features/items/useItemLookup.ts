import { useEffect, useMemo, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { CardIndex } from '../../types/cardIndex';
import type { ParsedFile } from '../../types/dataFile';
import type { ItemFile } from '../../types/item';
import type { EquipmentItem } from '../../types/statSheet';
import { useDocuments } from '../documents/documentStore';
import { documentPanels, useWorkspace, type DocumentParams } from '../workspace/workspaceStore';
import { useItemLibrary } from '../library/itemLibrary';
import { findItemFile } from './itemToFile';
import { useCampaign } from '../campaign/campaignStore';
import { linkedItemFiles, makeItemLookup, resolveItem, type ItemLookup } from './itemLinks';

/** A card index or item file document, or undefined for any other document. */
function indexOf(parsed: ParsedFile | undefined): CardIndex | ItemFile | undefined {
  return parsed?.status === 'valid' && (parsed.type === 'cardIndex' || parsed.type === 'item')
    ? (parsed.data as CardIndex | ItemFile)
    : undefined;
}

/** The items inside a source file that may link on: the item cards of an index, or the item file itself. */
function chainOf(file: CardIndex | ItemFile | undefined): Pick<EquipmentItem, 'link'>[] {
  if (!file) return [];
  if (file.type === 'item') return [file];
  return file.cards.filter((c) => c.kind === 'item');
}

/**
 * The data that item links point at: the card index files that `items` link to (loaded as documents, so they follow
 * edits and outside changes, and unloaded again when no tab shows them) and the item libraries. See docs/ui/Item Links.md
 */
export function useItemLookup(items: readonly Pick<EquipmentItem, 'link'>[]): ItemLookup {
  const key = linkedItemFiles(items).sort().join('\n');
  const direct = useMemo(() => (key ? key.split('\n') : []), [key]);
  const docs = useDocuments(useShallow((s) => direct.map((p) => s.docs[p])));
  // Item cards may link on to cards of other files: follow those links too.
  const chainedKey = useMemo(() => {
    const more = docs.flatMap((d) => linkedItemFiles(chainOf(indexOf(d?.parsed))));
    return [...new Set(more.filter((p) => !direct.includes(p)))].sort().join('\n');
  }, [docs, direct]);
  const all = useMemo(() => [...direct, ...(chainedKey ? chainedKey.split('\n') : [])], [direct, chainedKey]);
  const parsed = useDocuments(useShallow((s) => all.map((p) => s.docs[p])));
  const library = useItemLibrary((s) => s.campaign);
  const global = useItemLibrary((s) => s.global);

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
    const files: Record<string, CardIndex | ItemFile | undefined> = {};
    all.forEach((path, i) => {
      const file = indexOf(parsed[i]?.parsed);
      if (file) files[path] = file;
    });
    return makeItemLookup(files, library, global);
  }, [all, parsed, library, global]);
}

/** `items` with the content of synced links applied. */
export function useResolvedItems<T extends Pick<EquipmentItem, 'name' | 'link'>>(items: readonly T[]): T[] {
  const lookup = useItemLookup(items);
  return useMemo(() => items.map((i) => resolveItem(i, lookup)), [items, lookup]);
}

/**
 * Paths of the campaign's item files that have the same name as an unlinked item, by lower-cased item name (for the
 * *Link to item file* entry). Looked up when the items' names or the campaign's files change.
 */
export function useItemFileMatches(items: readonly Pick<EquipmentItem, 'name' | 'link'>[]): Record<string, string> {
  const tree = useCampaign((s) => s.tree);
  const names = items
    .filter((i) => !i.link && i.name.trim())
    .map((i) => i.name.trim().toLocaleLowerCase())
    .filter((n, i, all) => all.indexOf(n) === i)
    .sort()
    .join('\n');
  const [found, setFound] = useState<Record<string, string>>({});
  useEffect(() => {
    let live = true;
    void (async () => {
      const next: Record<string, string> = {};
      for (const name of names ? names.split('\n') : []) {
        const path = await findItemFile(name);
        if (path) next[name] = path;
      }
      if (live) setFound(next);
    })();
    return () => {
      live = false;
    };
  }, [names, tree]);
  return found;
}
