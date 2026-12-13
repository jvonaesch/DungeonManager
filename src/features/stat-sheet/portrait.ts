import { useEffect, useState } from 'react';
import { useCampaign, findNode } from '../campaign/campaignStore';
import { displayName, isImagePath, isInside, joinPath } from '../campaign/fs/paths';
import type { TreeNode } from '../campaign/fs/types';

/**
 * Portrait images: stored inside the campaign folder under `portraits/`, referenced by a
 * campaign-relative path in the sheet's `portrait` field. See docs/ui/Stat Sheet View.md#Portrait
 */
export const PORTRAIT_FOLDER = 'portraits';
/** Larger images are refused so the campaign folder stays small. */
export const MAX_PORTRAIT_BYTES = 5 * 1024 * 1024;

const TYPE_EXTENSIONS: Record<string, string> = {
  'image/png': 'png',
  'image/jpeg': 'jpg',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'image/avif': 'avif',
  'image/svg+xml': 'svg',
};

/** File name for a new portrait: the sheet's name, made safe, with a number if the name is taken. */
export async function portraitPathFor(
  sheetPath: string,
  file: Pick<File, 'name' | 'type'>,
  exists: (path: string) => Promise<boolean>,
): Promise<string> {
  const ext = TYPE_EXTENSIONS[file.type] ?? file.name.split('.').pop()?.toLowerCase() ?? 'png';
  const base =
    displayName(sheetPath)
      .replace(/[<>:"/\\|?*]/g, '')
      .replace(/^\.+|[. ]+$/g, '')
      .trim() || 'portrait';
  for (let n = 1; ; n++) {
    const path = joinPath(PORTRAIT_FOLDER, `${base}${n > 1 ? `-${n}` : ''}.${ext}`);
    if (!(await exists(path))) return path;
  }
}

/** Saves an uploaded image into the campaign folder and returns its path. */
export async function savePortrait(sheetPath: string, file: File): Promise<string> {
  const fs = useCampaign.getState().fs;
  if (!fs) throw new Error('No campaign is open.');
  if (!fs.writable) throw new Error('This campaign is read-only in this browser.');
  if (!file.type.startsWith('image/') && !isImagePath(file.name)) throw new Error('Please choose an image file.');
  if (file.size > MAX_PORTRAIT_BYTES) throw new Error('The image is larger than 5 MB.');
  const path = await portraitPathFor(sheetPath, file, (p) => fs.exists(p));
  await fs.writeBlob(path, file);
  await useCampaign.getState().refresh();
  return path;
}

function jsonFiles(nodes: TreeNode[]): string[] {
  return nodes.flatMap((n) =>
    n.kind === 'directory' ? jsonFiles(n.children) : n.name.toLowerCase().endsWith('.json') ? [n.path] : [],
  );
}

/**
 * Deletes a portrait image that is no longer used: only images inside `portraits/` (the ones the app saved),
 * and only when no other sheet in the campaign still references it. Returns true when the file was deleted.
 */
export async function deleteUnusedPortrait(imagePath: string, sheetPath: string): Promise<boolean> {
  const { fs, tree } = useCampaign.getState();
  if (!fs?.writable || !isInside(imagePath, PORTRAIT_FOLDER) || !(await fs.exists(imagePath))) return false;
  for (const file of jsonFiles(tree)) {
    if (file === sheetPath) continue;
    try {
      const data: unknown = JSON.parse((await fs.readText(file)).text);
      const used = data as { portrait?: unknown; picture?: unknown } | null;
      if (used && typeof used === 'object' && (used.portrait === imagePath || used.picture === imagePath)) return false;
    } catch {
      // Unreadable or invalid files cannot reference the image.
    }
  }
  return useCampaign.getState().remove(imagePath);
}

/** Object URL of a portrait in the campaign folder, or null while loading / when it cannot be read. */
export function usePortraitUrl(path: string | undefined): string | null {
  const fs = useCampaign((s) => s.fs);
  // Re-read when the image file changes on disk.
  const version = useCampaign((s) => {
    const node = path ? findNode(s.tree, path) : undefined;
    return node?.kind === 'file' ? node.lastModified : 0;
  });
  const [loaded, setLoaded] = useState<{ path: string; url: string } | null>(null);

  useEffect(() => {
    if (!fs || !path) return;
    let url: string | null = null;
    let cancelled = false;
    fs.readBlob(path).then(
      (blob) => {
        if (cancelled || typeof URL.createObjectURL !== 'function') return;
        url = URL.createObjectURL(blob);
        setLoaded({ path, url });
      },
      () => !cancelled && setLoaded(null),
    );
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [fs, path, version]);

  return loaded && loaded.path === path ? loaded.url : null;
}
