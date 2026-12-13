import type { MenuEntry } from '../../app/menu/menuStore';
import type { Spell } from '../../types/statSheet';
import { useWorkspace } from '../workspace/workspaceStore';
import { openSpellLibrary } from '../library/libraryPicker';
import {
  LINKED_FIELDS,
  globalLink,
  libraryLink,
  linkWhere,
  setSync,
  unlinkSpell,
  type SpellLookup,
} from './spellLinks';

/** The linked content of a library spell, as the fields of a spell. */
function contentOf(entry: Record<string, unknown>): Partial<Spell> {
  return Object.fromEntries(LINKED_FIELDS.filter((f) => entry[f] !== undefined).map((f) => [f, entry[f]]));
}

/**
 * The link options in the menu of a spell: for a linked spell whether it updates from its source, opening the source and
 * unlinking; for any other spell linking it to a spell of the campaign library. `apply` stores the changed spell.
 * See docs/ui/Spell Links.md
 */
export function spellLinkItems<T extends Pick<Spell, 'name' | 'level' | 'link'>>(
  spell: T,
  lookup: SpellLookup,
  apply: (next: T) => void,
): MenuEntry[] {
  const link = spell.link;
  if (!link)
    return [
      {
        label: 'Link to library spell…',
        icon: 'link',
        onSelect: () =>
          openSpellLibrary((entry, scope) => {
            // The link follows the spell by name, in the library it was picked from (the global one is the top).
            const base = Object.fromEntries(LINKED_FIELDS.map((f) => [f, undefined]));
            const link = scope === 'global' ? globalLink(entry.name) : libraryLink(entry.name);
            apply({ ...spell, ...base, ...contentOf(entry), link } as T);
          }),
      },
    ];
  const where = linkWhere(link);
  return [
    {
      label: link.sync ? `Updates from the ${where}` : `Keeps its own copy (${where} link)`,
      icon: link.sync ? 'check' : 'link',
      onSelect: () => apply(setSync(spell, !link.sync, lookup)),
    },
    ...(link.file
      ? [
          {
            label: 'Open spell list',
            icon: 'scroll' as const,
            onSelect: () => useWorkspace.getState().openFile(link.file!, { newTab: true }),
          },
        ]
      : []),
    { label: 'Unlink', icon: 'link', onSelect: () => apply(unlinkSpell(spell, lookup)) },
  ];
}
