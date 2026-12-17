import { useEffect, useState } from 'react';
import type { IconName } from '../../icons/icons';
import { useCampaign } from '../campaign/campaignStore';
import { isMarkdownPath } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { noteTags } from './frontMatter';
import { noteIcon } from './noteIcon';

/**
 * The icon of a markdown file by its tags (`noteIcon()`), as in the picture of the note itself: from the open document
 * if there is one, otherwise read in the background (the text icon for a moment). Not markdown: the text icon.
 */
export function useNoteIcon(path: string | undefined): IconName {
  const markdown = !!path && isMarkdownPath(path);
  const open = useDocuments((s) => (markdown ? s.docs[path!]?.text : undefined));
  const fs = useCampaign((s) => s.fs);
  const [read, setRead] = useState<{ path: string; icon: IconName } | null>(null);
  useEffect(() => {
    if (!markdown || open !== undefined || !fs) return;
    let stale = false;
    fs.readText(path!)
      .then(({ text }) => !stale && setRead({ path: path!, icon: noteIcon(noteTags(text)) }))
      .catch(() => undefined);
    return () => {
      stale = true;
    };
  }, [markdown, path, open, fs]);
  if (!markdown) return 'text';
  if (open !== undefined) return noteIcon(noteTags(open));
  return read?.path === path ? read.icon : 'text';
}
