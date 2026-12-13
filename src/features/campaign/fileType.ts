import { useEffect, useState } from 'react';
import type { IconName } from '../../icons/icons';
import { dataFileLabels, parseDataFile, type DataFileType } from '../../types/dataFile';
import { useDocuments } from '../documents/documentStore';
import { useCampaign } from './campaignStore';

/**
 * The icon of a file by its data type, as used for the "new file" buttons: stat sheet, initiative, party, random
 * tables, and a plain file for anything else (or a file that can't be read). See docs/ui/Icons.md
 */
export function fileTypeIcon(type: DataFileType | null | undefined): IconName {
  switch (type) {
    case 'statSheet':
      return 'user';
    case 'initiative':
      return 'sword';
    case 'party':
      return 'users';
    case 'tables':
      return 'table';
    case 'spellList':
      return 'scroll';
    case 'cardIndex':
      return 'cards';
    case 'item':
      return 'chest';
    default:
      return 'file';
  }
}

/** Name of a file's type for tooltips, e.g. "Stat Sheet"; "File" when it isn't a Dungeon Manager data file. */
export function fileTypeLabel(type: DataFileType | null | undefined): string {
  return type ? dataFileLabels[type] : 'File';
}

/**
 * The data type of the file at `path`: from the open document if there is one, otherwise read in the background (so
 * it is `undefined` for a moment). `null` for files that aren't data files or can't be read.
 */
export function useFileType(path: string | undefined): DataFileType | null | undefined {
  const open = useDocuments((s) => (path ? s.docs[path]?.parsed : undefined));
  const fs = useCampaign((s) => s.fs);
  const [read, setRead] = useState<{ path: string; type: DataFileType | null } | null>(null);
  useEffect(() => {
    if (!path || open || !fs) return;
    let stale = false;
    fs.readText(path)
      .then(({ text }) => {
        const parsed = parseDataFile(text);
        if (!stale) setRead({ path, type: parsed.status === 'unknown' ? null : parsed.type });
      })
      .catch(() => !stale && setRead({ path, type: null }));
    return () => {
      stale = true;
    };
  }, [path, open, fs]);
  if (!path) return undefined;
  if (open) return open.status === 'unknown' ? null : open.type;
  return read?.path === path ? read.type : undefined;
}
