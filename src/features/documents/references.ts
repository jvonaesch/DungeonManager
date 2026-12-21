import { onPathEvent } from '../campaign/events';
import { onLibraryRename } from '../library/libraryStore';
import { renameLibraryLinks, type LinkRename } from '../library/renameLinks';
import { useCampaign } from '../campaign/campaignStore';
import { basename, displayName, isInside, isMarkdownPath, rebasePath } from '../campaign/fs/paths';
import type { CampaignFs, TreeNode } from '../campaign/fs/types';
import { onDocumentSaved, useDocuments } from './documentStore';
import type { TableMove } from '../tables/tableEdits';
import { loadTableName } from '../tables/remoteTable';
import { sameHeading } from '../text/markdown';
import { isLinkable, renameAnchorLinks, renamedAnchors } from '../text/anchors';
import { listFiles, resolveWikiTarget, wikiInsertFor } from '../text/links';

/**
 * Keeps references between campaign files pointing at their files when a file or folder is renamed or moved in the
 * sidebar: stat sheets in initiatives and parties, portraits of stat sheets, and any reference a future file type
 * stores. It does not need to know the file types: every string value in a JSON file that is the path of a file
 * inside the moved file or folder is rewritten, and so are the links in markdown texts (`rebaseMarkdownLinks`).
 *
 * When a file or folder is deleted (in the sidebar or outside the app), the links to the files in it are removed:
 * see `LINK_KEYS`. See docs/concepts/Documents.md#Renames and deletions
 */

/** A string counts as a reference when it is a path to a file (has an extension) inside `from`. */
export function isReferenceInto(value: string, from: string): boolean {
  return from !== '' && isInside(value, from) && /\.[a-z0-9]+$/i.test(value);
}

/** `value` with references into `from` rewritten to `to` (deeply, object keys untouched), or null when none changes. */
export function rebaseReferences(value: unknown, from: string, to: string): unknown {
  let changed = false;
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (!isReferenceInto(v, from)) return v;
      changed = true;
      return rebasePath(v, from, to);
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const next = walk(value);
  return changed ? next : null;
}

/**
 * Properties that link to another campaign file: table entries (`file`, and `tableFile` with the `table` in it), initiative participants and party members
 * (`statSheet`) and stat sheet portraits (`portrait`). A deleted target removes the property; other text is kept.
 */
export const LINK_KEYS = ['file', 'tableFile', 'statSheet', 'portrait', 'picture'] as const;

/**
 * `value` without links into any of `removed` (deeply), or null when none is found. A participant or member that
 * loses its stat sheet also loses `sync`, so it keeps its own copy of the values as an ad-hoc entry.
 */
export function unlinkReferences(value: unknown, removed: string[]): unknown {
  let changed = false;
  const isGone = (v: unknown) => typeof v === 'string' && removed.some((r) => isReferenceInto(v, r));
  const walk = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(walk);
    if (!v || typeof v !== 'object') return v;
    const record = v as Record<string, unknown>;
    const gone = new Set<string>(LINK_KEYS.filter((k) => isGone(record[k])));
    if (gone.has('statSheet')) gone.add('sync');
    if (gone.has('tableFile')) gone.add('table');
    if (gone.size) changed = true;
    return Object.fromEntries(
      Object.entries(record)
        .filter(([k]) => !gone.has(k))
        .map(([k, x]) => [k, walk(x)]),
    );
  };
  const next = walk(value);
  return changed ? next : null;
}

/**
 * `value` with `change` applied to every string value that has a markdown link or embed in it (deeply, object keys
 * untouched), or null when none changes. These are the inline markdown fields of data files (names and notes of stat
 * sheets, spell names, ...), which can hold `[text](Note.md)` and `[[Note]]` links like a text does.
 */
export function mapMarkdownStrings(value: unknown, change: (text: string) => string | null): unknown {
  let changed = false;
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') {
      if (!v.includes('](') && !v.includes('[[')) return v;
      const next = change(v);
      if (next === null) return v;
      changed = true;
      return next;
    }
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x)]));
    return v;
  };
  const next = walk(value);
  return changed ? next : null;
}

const withoutExt = (path: string) => path.replace(/\.[^./]+$/, '');

/**
 * `text` (a markdown file) with its links to `from` rewritten for the move to `to`, or null when none changes:
 * `[text](path)` links and `![](path)` images (paths from the campaign folder, also without the `.md`), and `[[links]]`
 * and `![[embeds]]` that spell the path of the file or a folder it is in. A `[[Name]]` link that finds its file by name
 * follows a rename (`[[Old]]` becomes `[[New]]`, `#heading` and `|alias` are kept) and needs nothing for a move to
 * another folder. Links that start with `./` or `../` and links to a file that only shares the name are not followed.
 */
export function rebaseMarkdownLinks(text: string, from: string, to: string): string | null {
  const lowerFrom = from.toLowerCase();
  const fromNote = isMarkdownPath(from);
  /** The new spelling of `value` when it points into `from` (case-insensitive), else null. */
  const move = (value: string): string | null => {
    const lower = value.toLowerCase();
    if (fromNote && lower === withoutExt(lowerFrom)) return withoutExt(to);
    if (from !== '' && (lower === lowerFrom || lower.startsWith(lowerFrom + '/'))) return to + value.slice(from.length);
    return null;
  };
  let changed = false;
  const next = text
    .replace(/(\]\()(<?)([^)\s>]+)(>?)/g, (all, open: string, lt: string, href: string, gt: string) => {
      if (/^([a-z][a-z0-9+.-]*:|#|\.{1,2}\/|\/\/)/i.test(href)) return all;
      const hash = href.indexOf('#');
      const path = hash === -1 ? href : href.slice(0, hash);
      const encoded = path.includes('%');
      let decoded = path;
      try {
        decoded = decodeURIComponent(path);
      } catch {
        // Keep the text as written.
      }
      const moved = move(decoded);
      if (moved === null) return all;
      changed = true;
      return `${open}${lt}${encoded ? encodeURI(moved) : moved}${hash === -1 ? '' : href.slice(hash)}${gt}`;
    })
    .replace(/(!?\[\[)([^\]|#\n]*)([^\]\n]*\]\])/g, (all, open: string, target: string, rest: string) => {
      const trimmed = target.trim();
      if (!trimmed) return all;
      const lower = trimmed.toLowerCase();
      let result: string | null = null;
      if (trimmed.includes('/')) {
        result = move(trimmed);
      } else if (lower === displayName(from).toLowerCase() || lower === basename(from).toLowerCase()) {
        const renamed = lower === basename(from).toLowerCase() ? basename(to) : displayName(to);
        if (renamed !== trimmed && basename(to) !== basename(from)) result = renamed;
      }
      if (result === null || result === trimmed) return all;
      changed = true;
      return `${open}${result}${rest}`;
    });
  return changed ? next : null;
}

function notePaths(nodes: TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === 'directory' ? notePaths(node.children) : isMarkdownPath(node.name) ? [node.path] : [],
  );
}

function jsonPaths(nodes: TreeNode[]): string[] {
  return nodes.flatMap((node) =>
    node.kind === 'directory' ? jsonPaths(node.children) : node.name.toLowerCase().endsWith('.json') ? [node.path] : [],
  );
}

/**
 * Rewrites the references in every JSON file of the campaign, keeping the file's indentation. Open files go
 * through the document store (so they autosave and can be undone). Returns how many files changed.
 */
export function updateReferences(fs: CampaignFs, from: string, to: string): Promise<number> {
  return rewriteAll(
    fs,
    (data) => rebaseReferences(data, from, to),
    (text) => rebaseMarkdownLinks(text, from, to),
  );
}

/** Removes the links to deleted files and folders from every JSON file of the campaign, like `updateReferences`. */
export function removeReferences(fs: CampaignFs, removed: string[]): Promise<number> {
  return removed.length ? rewriteAll(fs, (data) => unlinkReferences(data, removed)) : Promise.resolve(0);
}

/**
 * After a table was moved into another tables file or a card index: the links to it by name (`[[Old doc#Table]]`, in
 * texts and in the entries of tables, which are markdown too) are pointed at the file it went into. Entries of the
 * file it left that link to it as `[[#Table]]` are changed by that file's view (`removeMovedTable()`) or here.
 * Returns how many files changed.
 */
export async function updateTableLinks(fs: CampaignFs, move: TableMove): Promise<number> {
  const name = await loadTableName(move.to.file, move.to.id);
  return name ? updateMovedCardLinks(fs, { from: move.from.file, to: move.to.file, name }) : 0;
}

/**
 * After a card or table called `name` moved from the file `from` into the file `to` (cards of a card index, tables of
 * a tables file, in any combination): the links to it by name (`[[From#Name]]`, also `[[#Name]]` in `from` itself) in
 * the texts and in the inline fields and table entries of the data files are pointed at `to`. Returns how many files
 * changed.
 */
export async function updateMovedCardLinks(
  fs: CampaignFs,
  move: { from: string; to: string; name: string },
): Promise<number> {
  const { from, to: target, name } = move;
  if (!name || !isLinkable(name) || from === target) return 0;
  const files = listFiles(await fs.readTree());
  return rewriteAll(fs, null, (text, notePath) => {
    const to = wikiInsertFor(target, files, notePath);
    return retargetTableWikiLinks(text, { notePath, files, from, to, name });
  });
}

/**
 * `text` with the `[[Doc#name]]` links to the table or card `name` of the file `from` (`[[#name]]` when the text is
 * in `from`) pointed at the file written as `to` (a `[[...]]` name that resolves to the new file), or null when none
 * changes.
 */
export function retargetTableWikiLinks(
  text: string,
  change: { notePath: string; files: string[]; from: string; to: string; name: string },
): string | null {
  const { notePath, files, from, to, name } = change;
  let changed = false;
  const next = text.replace(
    /(!?\[\[)([^\]|#\n]*)#([^\]|\n]*)([^\]\n]*\]\])/g,
    (all, open: string, target: string, anchor: string, rest: string) => {
      // `[[#Name]]` in the file the card left now points at the file it went into.
      const here = target.trim() ? resolveWikiTarget(target, files, notePath) : notePath;
      if (here !== from || !sameHeading(anchor, name)) return all;
      changed = true;
      return `${open}${to}#${anchor}${rest}`;
    },
  );
  return changed ? next : null;
}

/** `data` as JSON with the indentation of `text` (the file's old content). */
function serializeLike(text: string, data: unknown): string {
  const indent = text.match(/^[{[]\r?\n([ \t]+)/)?.[1] ?? 2;
  return JSON.stringify(data, null, indent) + '\n';
}

/** Current text of a campaign file: the open document's, or the file's on disk. */
async function currentText(fs: CampaignFs, path: string): Promise<string> {
  const doc = useDocuments.getState().docs[path];
  return doc ? doc.text : (await fs.readText(path)).text;
}

/** A JSON file that links into deleted files, with its text before the links were removed. */
export interface LinkSnapshot {
  path: string;
  before: string;
}

/**
 * Before deleting `removed`: the JSON files outside them that link into them, with their current text, so an undo
 * of the deletion can put the links back (`restoreLinks`).
 */
export async function snapshotLinks(fs: CampaignFs, removed: string[]): Promise<LinkSnapshot[]> {
  const out: LinkSnapshot[] = [];
  for (const path of jsonPaths(await fs.readTree())) {
    if (removed.some((r) => isInside(path, r))) continue;
    try {
      const text = await currentText(fs, path);
      if (unlinkReferences(JSON.parse(text), removed) !== null) out.push({ path, before: text });
    } catch {
      // Unreadable or invalid files have no links to restore.
    }
  }
  return out;
}

/**
 * Undo of a deletion: gives the files in `snapshots` their links back. A file only gets its old text if it is still
 * exactly what removing the links made of it; a file edited since keeps the edit. Returns how many files changed.
 */
export async function restoreLinks(fs: CampaignFs, snapshots: LinkSnapshot[], removed: string[]): Promise<number> {
  let restored = 0;
  for (const { path, before } of snapshots) {
    try {
      const unlinked = unlinkReferences(JSON.parse(before), removed);
      if (unlinked === null || (await currentText(fs, path)) !== serializeLike(before, unlinked)) continue;
      const doc = useDocuments.getState().docs[path];
      if (doc) useDocuments.getState().setText(path, before);
      else await fs.writeText(path, before);
      restored++;
    } catch {
      // A file that is gone or cannot be read keeps what it has.
    }
  }
  return restored;
}

/**
 * The campaign files that link to `target`, in tree order: data files with a reference to it (a stat sheet in an
 * initiative, a portrait, a linked card…) or a link in one of their markdown fields, and texts with a `[[link]]`,
 * `![[embed]]` or `[text](path)` to it. Found as the files a rename of `target` would change (the same rules as
 * `updateReferences`), read through the document store when open. `stop` ends the scan early.
 * See docs/ui/Backlinks.md
 */
export async function findBacklinks(
  fs: CampaignFs,
  target: string,
  stop: () => boolean = () => false,
): Promise<string[]> {
  const slash = target.lastIndexOf('/');
  // A new name that differs in the file name, so links by name count too.
  const probe = `${target.slice(0, slash + 1)}\u0001backlink ${target.slice(slash + 1)}`;
  const tree = await fs.readTree();
  const found = new Set<string>();
  for (const path of notePaths(tree)) {
    if (stop()) return [];
    if (path === target) continue;
    try {
      if (rebaseMarkdownLinks(await currentText(fs, path), target, probe) !== null) found.add(path);
    } catch {
      // An unreadable text links to nothing.
    }
  }
  for (const path of jsonPaths(tree)) {
    if (stop()) return [];
    if (path === target) continue;
    try {
      const data: unknown = JSON.parse(await currentText(fs, path));
      if (
        rebaseReferences(data, target, probe) !== null ||
        mapMarkdownStrings(data, (t) => rebaseMarkdownLinks(t, target, probe)) !== null
      )
        found.add(path);
    } catch {
      // An unreadable or invalid file links to nothing.
    }
  }
  const order = listFiles(tree);
  return [...found].sort((a, b) => order.indexOf(a) - order.indexOf(b));
}

async function rewriteAll(
  fs: CampaignFs,
  change: ((data: unknown, path: string) => unknown) | null,
  changeText?: (text: string, path: string) => string | null,
): Promise<number> {
  if (!fs.writable) return 0;
  let updated = 0;
  const tree = await fs.readTree();
  // Markdown texts: their links are rewritten as text, through the document store when open.
  for (const path of changeText ? notePaths(tree) : []) {
    try {
      const text = await currentText(fs, path);
      const next = changeText?.(text, path);
      if (next == null) continue;
      if (useDocuments.getState().docs[path]) useDocuments.getState().setText(path, next);
      else await fs.writeText(path, next);
      updated++;
    } catch {
      // A text that cannot be read or written keeps its old links.
    }
  }
  for (const path of change || changeText ? jsonPaths(tree) : []) {
    try {
      const doc = useDocuments.getState().docs[path];
      const text = await currentText(fs, path);
      const data = JSON.parse(text);
      const changedData = change ? change(data, path) : null;
      if (changedData === undefined) continue;
      // The links inside the inline markdown fields follow like those of a text.
      const linked = changeText ? mapMarkdownStrings(changedData ?? data, (t) => changeText(t, path)) : null;
      const next = linked ?? changedData;
      if (next === null) continue;
      const serialized = serializeLike(text, next);
      if (doc) useDocuments.getState().setText(path, serialized);
      else await fs.writeText(path, serialized);
      updated++;
    } catch {
      // A file that cannot be read, parsed or written keeps its old references (e.g. "Sheet not found").
    }
  }
  return updated;
}

/**
 * After a library entry was renamed: the links of stat sheet features, spells and items and of card index cards that
 * name it follow (`renameLibraryLinks()`). Returns how many files changed. See docs/ui/Library Links.md#Renaming
 */
export function updateLibraryLinks(fs: CampaignFs, rename: LinkRename): Promise<number> {
  return rewriteAll(fs, (data) => renameLibraryLinks(data, rename));
}

onLibraryRename((rename) => {
  const fs = useCampaign.getState().fs;
  if (!fs) return;
  void Promise.resolve().then(() => updateLibraryLinks(fs, rename));
});

/** Runs after the other listeners (open tabs and documents follow the move or deletion first). */
onPathEvent((event) => {
  const fs = useCampaign.getState().fs;
  if (!fs) return;
  void Promise.resolve().then(() =>
    event.type === 'moved' ? updateReferences(fs, event.from, event.to) : removeReferences(fs, [event.path]),
  );
});

/**
 * Renames the links to a heading or table when it was renamed: after a text or tables file is saved, the links
 * `[[Note#Old]]` (also `[[#Old]]` in the note itself and `[text](note.md#old)`) in every text of the campaign are
 * rewritten to the new name. The files themselves are followed when they are renamed or moved (`updateReferences`).
 */
export async function updateAnchorLinks(fs: CampaignFs, target: string, renames: [string, string][]): Promise<number> {
  if (!renames.length) return 0;
  const files = listFiles(await fs.readTree());
  return rewriteAll(
    fs,
    () => null,
    (text, notePath) => {
      let current = text;
      for (const [from, to] of renames)
        current = renameAnchorLinks(current, { notePath, files, target, from, to }) ?? current;
      return current === text ? null : current;
    },
  );
}

onDocumentSaved((path, before, after) => {
  const fs = useCampaign.getState().fs;
  const renames = renamedAnchors(path, before, after);
  if (fs && renames.length) void updateAnchorLinks(fs, path, renames);
});
