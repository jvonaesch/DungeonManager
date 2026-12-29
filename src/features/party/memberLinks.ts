import { useEffect, useState } from 'react';
import type { MenuEntry } from '../../app/menu/menuStore';
import type { PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import { useCampaign } from '../campaign/campaignStore';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { confirm } from '../../app/dialogs/confirmStore';
import { findSheetByName } from '../library/fileSearch';
import { memberFromSheet } from './partyMembers';

/**
 * The link options in the menu of a party member (laid out by `layoutLinkMenu`, see docs/ui/Party View.md#Right-click):
 * an unlinked member can be linked to the stat sheet file of the campaign that has its name; a linked one has its own
 * submenu to open the sheet or unlink. Members never link to library entries. `apply` stores the changed member.
 */

/** The stat sheet file that goes by the member's name (file or sheet name) while the member is not linked (looked up when the name or the files change). */
export function useSheetFileMatch(member: Pick<PartyMember, 'name' | 'statSheet'>): string | undefined {
  const tree = useCampaign((s) => s.tree);
  const name = member.statSheet ? '' : member.name;
  const [found, setFound] = useState<{ name: string; path: string } | null>(null);
  useEffect(() => {
    let live = true;
    void findSheetByName(name).then((path) => {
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

/** What linking the member to the sheet replaces: its own values that the sheet doesn't agree with. */
export function overwrittenByLink(member: PartyMember, sheet: StatSheet): string[] {
  const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
  const out: string[] = [];
  const synced = sheet.kind === 'character';
  if (synced && member.name.trim().toLocaleLowerCase() !== sheet.name.trim().toLocaleLowerCase()) out.push('the name');
  if (synced && !same(member.hp, sheet.hitPoints)) out.push('the hit points');
  if (synced && !same(member.statusEffects, sheet.statusEffects)) out.push('the status effects');
  if (synced && (member.concentration ?? null) !== (sheet.concentration ?? null)) out.push('the concentration');
  if (member.armorClass !== undefined && member.armorClass !== sheet.armorClass) out.push('the armor class');
  return out;
}

/**
 * Switches a linked member's sync on (live values come from the sheet) or off. Un-syncing keeps the values as they are
 * (what the sheet showed becomes the member's own HP, conditions and concentration) under the name it showed.
 */
export function syncPatch(sheet: StatSheet | undefined, on: boolean, name: string): Partial<PartyMember> {
  const values = sheet
    ? {
        hp: { ...sheet.hitPoints },
        statusEffects: [...sheet.statusEffects],
        concentration: sheet.concentration,
      }
    : {};
  return on ? { sync: true, ...values } : { sync: false, name, ...values };
}

export function memberLinkParts(
  member: PartyMember,
  file: string | undefined,
  apply: (patch: Partial<PartyMember>) => void,
  openSheet: () => void,
  sheet?: StatSheet,
  name = member.name,
): { linked?: MenuEntry[]; fileLinks?: MenuEntry[] } {
  if (member.statSheet) {
    return {
      linked: [
        {
          label: `Linked to "${displayName(member.statSheet)}" (stat sheet)`,
          icon: 'link',
          submenu: [
            {
              // Named after what it does, not after the current state.
              label: member.sync ? 'Keep own HP and conditions' : 'Sync HP and conditions with the sheet',
              icon: member.sync ? 'link' : 'check',
              onSelect: () => apply(syncPatch(sheet, !member.sync, name)),
            },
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
            .then(async () => {
              const doc = useDocuments.getState().docs[file];
              if (doc?.parsed.status !== 'valid' || doc.parsed.type !== 'statSheet') return;
              const sheet = doc.parsed.data as StatSheet;
              const replaced = overwrittenByLink(member, sheet);
              if (
                replaced.length &&
                !(await confirm({
                  title: 'Overwrite card data?',
                  message: `${member.name} differs from the stat sheet ${displayName(file)}. Linking replaces ${replaced.join(', ')} of the card with the sheet's.`,
                  confirmLabel: 'Link and overwrite',
                  danger: true,
                  defaultCancel: true,
                }))
              )
                return;
              apply(linkMemberToSheet(member, file, sheet));
            });
        },
      },
    ],
  };
}
