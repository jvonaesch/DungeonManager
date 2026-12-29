import { useEffect, useState } from 'react';
import type { MenuEntry } from '../../app/menu/menuStore';
import type { PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import { useCampaign } from '../campaign/campaignStore';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { listFiles } from '../text/links';
import { memberFromSheet } from './partyMembers';

/**
 * The link options in the menu of a party member (laid out by `layoutLinkMenu`, see docs/ui/Party View.md#Right-click):
 * an unlinked member can be linked to the stat sheet file of the campaign that has its name; a linked one has its own
 * submenu to open the sheet or unlink. Members never link to library entries. `apply` stores the changed member.
 */

/** The path of the stat sheet file of the campaign whose file name is `name` (case ignored), or null. */
export async function findSheetFile(name: string): Promise<string | null> {
  const wanted = name.trim().toLocaleLowerCase();
  if (!wanted) return null;
  const candidates = listFiles(useCampaign.getState().tree).filter(
    (p) => /\.json$/i.test(p) && displayName(p).trim().toLocaleLowerCase() === wanted,
  );
  for (const p of candidates) {
    await useDocuments.getState().load(p);
    const doc = useDocuments.getState().docs[p];
    if (doc?.parsed.status === 'valid' && doc.parsed.type === 'statSheet') return p;
  }
  return null;
}

/** The stat sheet file with the member's name while the member is not linked (looked up when the name or the files change). */
export function useSheetFileMatch(member: Pick<PartyMember, 'name' | 'statSheet'>): string | undefined {
  const tree = useCampaign((s) => s.tree);
  const name = member.statSheet ? '' : member.name;
  const [found, setFound] = useState<{ name: string; path: string } | null>(null);
  useEffect(() => {
    let live = true;
    void findSheetFile(name).then((path) => {
      if (live) setFound(path ? { name, path } : null);
    });
    return () => {
      live = false;
    };
  }, [name, tree]);
  return name && found?.name === name ? found.path : undefined;
}

/** The member linked to the stat sheet file `path`: characters synced with it, creatures as copies that keep their own HP. */
export function linkMemberToSheet(member: PartyMember, path: string, sheet: StatSheet): PartyMember {
  const linked = memberFromSheet(path, sheet);
  return {
    ...member,
    statSheet: path,
    sync: linked.sync,
    ...(linked.sync ? { hp: linked.hp, statusEffects: linked.statusEffects, concentration: linked.concentration } : {}),
  };
}

export function memberLinkParts(
  member: PartyMember,
  file: string | undefined,
  apply: (patch: Partial<PartyMember>) => void,
  openSheet: () => void,
): { linked?: MenuEntry[]; fileLinks?: MenuEntry[] } {
  if (member.statSheet) {
    return {
      linked: [
        {
          label: `Linked to "${displayName(member.statSheet)}" (stat sheet)`,
          icon: 'link',
          submenu: [
            { label: 'Open stat sheet', icon: 'user', onSelect: openSheet },
            {
              label: 'Unlink',
              icon: 'link',
              onSelect: () => apply({ statSheet: undefined, sync: undefined, armorClass: undefined }),
            },
          ],
        },
      ],
    };
  }
  if (!file) return {};
  return {
    fileLinks: [
      {
        label: `Link to stat sheet “${displayName(file)}”`,
        icon: 'chest',
        onSelect: () => {
          void useDocuments
            .getState()
            .load(file)
            .then(() => {
              const doc = useDocuments.getState().docs[file];
              if (doc?.parsed.status === 'valid' && doc.parsed.type === 'statSheet')
                apply(linkMemberToSheet(member, file, doc.parsed.data as StatSheet));
            });
        },
      },
    ],
  };
}
