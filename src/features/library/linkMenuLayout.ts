import { isSubmenu, type MenuEntry } from '../../app/menu/menuStore';

/** The parts of the link options of an item, spell or feature in a right-click menu. */
export interface LinkMenuParts {
  /** The options of an entry that is linked already (its *Linked to …* submenu); they take the top place. */
  linked?: MenuEntry[];
  /** Entries that link to the file with the entry's name. */
  fileLinks?: MenuEntry[];
  /** Entries that link to the library entry with the entry's name. */
  sameName?: MenuEntry[];
  /** *Link to library ……*: pick any library entry. */
  pick?: MenuEntry;
  /** *Make item file* and the like. */
  makeFile?: MenuEntry[];
  /** *Save to / Update in … library*. */
  saves?: MenuEntry[];
}

/**
 * Lays out link options the same way for items, spells and features: the single most important option goes right
 * under *Edit* (the entry's own link submenu when it is linked, else link to the file with its name, else link to the
 * library entry with its name, else make a file, else *Link to library …*), everything else sits in a *File* and a *Library* submenu (for a linked entry the *Library* options move into its link submenu). Empty
 * submenus are left out. See docs/ui/Library Links.md#Right-click menu
 */
export function layoutLinkMenu(parts: LinkMenuParts): MenuEntry[] {
  const { linked = [], fileLinks = [], sameName = [], makeFile = [], saves = [] } = parts;
  const top: MenuEntry[] = linked.length
    ? linked
    : [fileLinks[0] ?? sameName[0] ?? makeFile[0] ?? parts.pick].filter(Boolean);
  const rest = (list: MenuEntry[]) => list.filter((e) => !top.includes(e));
  const fileMenu = rest([...fileLinks, ...makeFile]);
  const links = rest([...sameName, ...(parts.pick && !linked.length ? [parts.pick] : [])]);
  const libraryMenu: MenuEntry[] = [
    ...links,
    ...(saves.length && links.length ? ['separator' as const] : []),
    ...saves,
  ];
  // A linked entry has its library options (save, update …) inside its own link submenu.
  const own = linked.findLast(isSubmenu);
  if (own && libraryMenu.length) {
    const merged = {
      ...own,
      submenu: [...own.submenu, ...(own.submenu.length ? ['separator' as const] : []), ...libraryMenu],
    };
    return [
      ...top.map((e) => (e === own ? merged : e)),
      ...(fileMenu.length ? [{ label: 'File', icon: 'chest' as const, submenu: fileMenu }] : []),
    ];
  }
  return [
    ...top,
    ...(fileMenu.length ? [{ label: 'File', icon: 'chest' as const, submenu: fileMenu }] : []),
    ...(libraryMenu.length ? [{ label: 'Library', icon: 'book' as const, submenu: libraryMenu }] : []),
  ];
}

/**
 * Splits the entries of `spellLinkItems` / `featureLinkEntries` / `itemLinkEntries` into the parts `layoutLinkMenu`
 * takes: a linked entry's submenu, or for an unlinked one the same-name library entries and the final *Link to library …*.
 */
export function linkMenuParts(
  entries: MenuEntry[],
  linked: boolean,
): Pick<LinkMenuParts, 'linked' | 'sameName' | 'pick'> {
  return linked ? { linked: entries } : { sameName: entries.slice(0, -1), pick: entries.at(-1) };
}
