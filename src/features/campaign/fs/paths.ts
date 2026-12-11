/** Helpers for campaign-relative paths ("characters/aria.json"). Always `/`-separated, no leading slash. */

export function joinPath(...parts: string[]): string {
  return parts
    .flatMap((p) => p.split('/'))
    .filter((p) => p !== '' && p !== '.')
    .join('/');
}

export function dirname(path: string): string {
  const i = path.lastIndexOf('/');
  return i === -1 ? '' : path.slice(0, i);
}

export function basename(path: string): string {
  return path.slice(path.lastIndexOf('/') + 1);
}

/** Name shown in the sidebar and on tabs: file names without extension. */
export function displayName(fileName: string): string {
  const name = basename(fileName);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(0, dot) : name;
}

/** True if `path` is `ancestor` or lies inside it. */
export function isInside(path: string, ancestor: string): boolean {
  return ancestor === '' || path === ancestor || path.startsWith(ancestor + '/');
}

/** Rewrites `path` after `from` was moved to `to` (works for files and folders). */
export function rebasePath(path: string, from: string, to: string): string {
  return path === from ? to : to + path.slice(from.length);
}

const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'avif', 'svg'];

/** True for image files (portraits etc.), judged by the extension. */
export function isImagePath(path: string): boolean {
  const ext = basename(path).split('.').pop()?.toLowerCase();
  return !!ext && basename(path).includes('.') && IMAGE_EXTENSIONS.includes(ext);
}

/** True for markdown text files (`.md`, `.markdown`), which open in the Text view instead of as JSON data. */
export function isMarkdownPath(path: string): boolean {
  return /\.(md|markdown)$/i.test(path);
}

/** Characters Windows, macOS and Linux all reject in file names. */
const INVALID = /[<>:"/\\|?*]/;

export function validateName(name: string): string | null {
  const trimmed = name.trim();
  if (!trimmed) return 'Name cannot be empty.';
  if (INVALID.test(trimmed)) return 'Name cannot contain < > : " / \\ | ? *';
  if (trimmed.startsWith('.')) return 'Name cannot start with a dot.';
  if (/[. ]$/.test(trimmed)) return 'Name cannot end with a dot or space.';
  return null;
}
