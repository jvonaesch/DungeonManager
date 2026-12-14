import { basename, dirname, joinPath } from '../campaign/fs/paths';
import type { TreeNode } from '../campaign/fs/types';

/**
 * Where the links of a text point: Obsidian-style `[[Name]]` links find a file by name anywhere in the campaign,
 * and `[text](path)` links are paths from the campaign folder. See docs/ui/Text View.md#Links
 */

/** Paths of all files in the tree. */
export function listFiles(nodes: TreeNode[]): string[] {
  return nodes.flatMap((n) => (n.kind === 'directory' ? listFiles(n.children) : [n.path]));
}

const stripExt = (path: string) => path.replace(/\.[^./]+$/, '');

/** How well a file type suits a link without extension: notes first, then data files, then everything else. */
function typeRank(path: string): number {
  if (/\.(md|markdown)$/i.test(path)) return 0;
  if (/\.json$/i.test(path)) return 1;
  return 2;
}

/**
 * The file a `[[target]]` link means: matched by name without extension (or with it), by the end of its path
 * (`[[monsters/Goblin]]`) or by its whole path, ignoring letter case. With several matches an exact path wins,
 * then notes before data files before other files, then a file in the same folder as `from`, then the shortest path.
 */
export function resolveWikiTarget(target: string, files: string[], from: string): string | null {
  const wanted = target
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .toLowerCase();
  if (!wanted) return null;
  const folder = dirname(from).toLowerCase();
  const matches = files.filter((file) => {
    const lower = file.toLowerCase();
    return [lower, stripExt(lower)].some((name) => name === wanted || name.endsWith('/' + wanted));
  });
  if (!matches.length) return null;
  const score = (file: string) => {
    const lower = file.toLowerCase();
    return [
      lower === wanted || stripExt(lower) === wanted ? 0 : 1,
      typeRank(file),
      dirname(lower) === folder ? 0 : 1,
      file.split('/').length,
    ];
  };
  matches.sort((a, b) => {
    const [sa, sb] = [score(a), score(b)];
    for (let i = 0; i < sa.length; i++) if (sa[i] !== sb[i]) return sa[i] - sb[i];
    return a.localeCompare(b);
  });
  return matches[0];
}

/** `path` with `.` and `..` segments resolved; null when it leaves the campaign folder. */
export function normalizeSegments(path: string): string | null {
  const out: string[] = [];
  for (const part of path.replace(/\\/g, '/').split('/')) {
    if (part === '' || part === '.') continue;
    if (part === '..') {
      if (!out.pop()) return null;
    } else out.push(part);
  }
  return out.join('/');
}

function decode(href: string): string {
  try {
    return decodeURIComponent(href);
  } catch {
    return href;
  }
}

/**
 * The file a `[text](path)` link means. The path counts from the campaign folder; paths that start with `./` or
 * `../` count from the folder of the text instead. A path without extension also finds the `.md` file. Letter case is
 * ignored. Null when no such file exists.
 */
export function resolvePathTarget(href: string, files: string[], from: string): string | null {
  const raw = decode(href.trim());
  const relative = /^\.\.?\//.test(raw);
  const bases = relative ? [dirname(from), ''] : ['', dirname(from)];
  const byLower = new Map(files.map((f) => [f.toLowerCase(), f]));
  for (const base of bases) {
    const path = normalizeSegments(relative || base ? joinPath(base, raw.replace(/^\/+/, '')) : raw);
    if (!path) continue;
    const hit = byLower.get(path.toLowerCase()) ?? byLower.get(`${path.toLowerCase()}.md`);
    if (hit) return hit;
  }
  return null;
}

/** How an `href` of a markdown link is handled. */
export type HrefKind =
  | { kind: 'external'; url: string }
  /** `#heading` of the text itself. */
  | { kind: 'anchor'; heading: string }
  | { kind: 'file'; path: string; heading: string }
  /** `[text](library:Fireball)`: an entry of the library, `target` is the `library:...` text (see `libraryRef.ts`). */
  | { kind: 'library'; target: string }
  /** Schemes that could run code (`javascript:`, `data:` …): shown as text, never linked. */
  | { kind: 'unsafe' };

export function classifyHref(href: string): HrefKind {
  const value = href.trim();
  if (/^library:/i.test(value)) return { kind: 'library', target: decode(value) };
  const scheme = /^([a-z][a-z0-9+.-]*):/i.exec(value);
  if (scheme) return /^(https?|mailto)$/i.test(scheme[1]) ? { kind: 'external', url: value } : { kind: 'unsafe' };
  if (value.startsWith('//')) return { kind: 'unsafe' };
  const hash = value.indexOf('#');
  const path = hash === -1 ? value : value.slice(0, hash);
  const heading = hash === -1 ? '' : decode(value.slice(hash + 1));
  return path ? { kind: 'file', path, heading } : { kind: 'anchor', heading };
}

/** Where a missing `[[Name]]` note is created: `Name.md` in the folder of the text (or the given folder of the name). */
export function newNotePath(target: string, from: string): string | null {
  const clean = normalizeSegments(target.trim().replace(/\.(md|markdown)$/i, ''));
  if (!clean) return null;
  const path = clean.includes('/') ? clean : joinPath(dirname(from), clean);
  return basename(path) ? `${path}.md` : null;
}

/** A file for the `[[` autocomplete: what is inserted, what is shown and where it lives. */
export interface WikiSuggestion {
  path: string;
  /** Text typed between `[[` and `]]`, the shortest form that `resolveWikiTarget()` resolves back to this file. */
  insert: string;
  /** File name without extension. */
  label: string;
  /** Folder of the file, empty in the campaign root. */
  folder: string;
}

/** The shortest `[[...]]` text that resolves to `path` (see `wikiSuggestions`). */
export function wikiInsertFor(path: string, files: string[], from: string): string {
  const candidates = [stripExt(basename(path)), stripExt(path), basename(path), path];
  return candidates.find((c) => resolveWikiTarget(c, files, from) === path) ?? path;
}

/**
 * The files `[[` can link to, notes first, then data files, then the rest, each by alphabetical name. `insert` is the
 * plain name when it finds the file again, otherwise the path without extension, otherwise the whole path, so a
 * completed link always opens the file it was picked for.
 */
export function wikiSuggestions(files: string[], from: string): WikiSuggestion[] {
  return files
    .map((path) => ({
      path,
      insert: wikiInsertFor(path, files, from),
      label: stripExt(basename(path)),
      folder: dirname(path),
    }))
    .sort(
      (a, b) => typeRank(a.path) - typeRank(b.path) || a.label.localeCompare(b.label) || a.path.localeCompare(b.path),
    );
}
