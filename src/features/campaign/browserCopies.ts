import { fileSave } from 'browser-fs-access';
import type { CampaignFs, TreeNode } from './fs/types';
import { isImagePath, isMarkdownPath } from './fs/paths';
import { HandleFs } from './fs/handleFs';
import { createZip, readZip, type ZipEntry } from './zip';
import { blobToBase64 } from './fs/base64';
import { CampaignFolder } from './fs/nativeFolder';
import { isNativeApp } from '../../app/pwa/native';

/**
 * Browser copies: campaign folders copied into the browser's private storage (OPFS) for browsers that
 * cannot write to folders on disk (Firefox, Safari), new campaigns created in the browser, "Save as…" to a real
 * folder, and exporting any campaign as a .zip.
 * See docs/concepts/Browser Support.md
 */

/** OPFS folder that holds the browser copies (the example campaign lives next to it). */
export const BROWSER_COPIES_FOLDER = 'Campaigns';

/** Folders a new campaign starts with (the app does not depend on them, see docs/concepts/Campaign Vault.md). */
export const STARTER_FOLDERS = ['characters', 'creatures', 'encounters'];

/** Files of a picked folder, by campaign-relative path: JSON as text, images as blobs. */
export type FolderFiles = Record<string, string | Blob>;

/**
 * Turns the files of `<input webkitdirectory>` (browser-fs-access `directoryOpen`) into campaign files.
 * Only JSON files, markdown texts and images are kept. Returns the folder name and the files.
 */
export async function readPickedFolder(files: File[]): Promise<{ name: string; files: FolderFiles }> {
  const contents: FolderFiles = {};
  let name = 'Campaign';
  for (const file of files) {
    const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
    const [top, ...rest] = rel.split('/');
    name = top;
    if (!rest.length) continue;
    if (rel.toLowerCase().endsWith('.json') || isMarkdownPath(rel)) contents[rest.join('/')] = await file.text();
    else if (isImagePath(rel)) contents[rest.join('/')] = file;
  }
  return { name, files: contents };
}

/** Writes all files into a campaign (creating folders as needed). */
export async function copyFiles(target: CampaignFs, files: FolderFiles): Promise<void> {
  for (const [path, content] of Object.entries(files)) {
    if (typeof content === 'string') await target.writeText(path, content);
    else await target.writeBlob(path, content);
  }
}

/** First name of `wanted`, `wanted (2)`, `wanted (3)`, ... not in `taken`. */
export function uniqueName(wanted: string, taken: string[]): string {
  const lower = new Set(taken.map((t) => t.toLowerCase()));
  if (!lower.has(wanted.toLowerCase())) return wanted;
  for (let i = 2; ; i++) if (!lower.has(`${wanted} (${i})`.toLowerCase())) return `${wanted} (${i})`;
}

async function copiesRoot(): Promise<FileSystemDirectoryHandle> {
  const root = await navigator.storage.getDirectory();
  return root.getDirectoryHandle(BROWSER_COPIES_FOLDER, { create: true });
}

/** Names of the campaigns stored in this browser, sorted. */
export async function listBrowserCopies(): Promise<string[]> {
  try {
    const names: string[] = [];
    for await (const [name, entry] of (await copiesRoot()).entries()) if (entry.kind === 'directory') names.push(name);
    return names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  } catch {
    return [];
  }
}

/** Creates a new, empty browser copy folder named after `wanted` (made unique). */
export async function createBrowserCopy(wanted: string): Promise<FileSystemDirectoryHandle> {
  // Ask the browser not to clear its storage under pressure (best effort; some browsers ask the user).
  await navigator.storage.persist?.().catch(() => false);
  const name = uniqueName(wanted, await listBrowserCopies());
  return (await copiesRoot()).getDirectoryHandle(name, { create: true });
}

export async function browserCopy(name: string): Promise<FileSystemDirectoryHandle> {
  return (await copiesRoot()).getDirectoryHandle(name);
}

export async function deleteBrowserCopy(name: string): Promise<void> {
  await (await copiesRoot()).removeEntry(name, { recursive: true });
}

/** Creates a new, empty campaign in this browser's storage with the starter folders. Returns its folder. */
export async function createBrowserCampaign(wanted: string): Promise<FileSystemDirectoryHandle> {
  const folder = await createBrowserCopy(wanted);
  for (const name of STARTER_FOLDERS) await folder.getDirectoryHandle(name, { create: true });
  return folder;
}

/** Copies every file and folder of a campaign, hidden app files (`.dungeon-manager/`) included. */
export async function copyCampaign(from: CampaignFs, to: CampaignFs): Promise<void> {
  const walk = async (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'directory') {
        await to.createDirectory(node.path);
        await walk(node.children);
      } else await to.writeBlob(node.path, await from.readBlob(node.path));
    }
  };
  await walk(await from.readTree(true));
}

/**
 * Where "Save as…" writes a campaign named `name` inside the folder the user picked, given the names in it:
 * null for the picked folder itself when it is empty, else a free sub-folder name.
 */
export function saveFolderName(name: string, existing: string[]): string | null {
  return existing.length ? uniqueName(name, existing) : null;
}

/** Writes a copy of the campaign into the picked folder (see `saveFolderName`) and returns the folder written to. */
export async function saveCampaignTo(
  fs: CampaignFs,
  picked: FileSystemDirectoryHandle,
): Promise<FileSystemDirectoryHandle> {
  const existing: string[] = [];
  for await (const key of picked.keys()) existing.push(key);
  const sub = saveFolderName(fs.name, existing);
  const target = sub ? await picked.getDirectoryHandle(sub, { create: true }) : picked;
  await copyCampaign(fs, new HandleFs(target));
  return target;
}

/** Every file of the campaign, hidden app files (`.dungeon-manager/`) included, as ZIP entries under `folder/`. */
export async function campaignZipEntries(fs: CampaignFs, folder: string): Promise<ZipEntry[]> {
  const entries: ZipEntry[] = [];
  const walk = async (nodes: TreeNode[]) => {
    for (const node of nodes) {
      if (node.kind === 'directory') await walk(node.children);
      else {
        const blob = await fs.readBlob(node.path);
        entries.push({
          path: `${folder}/${node.path}`,
          data: new Uint8Array(await blob.arrayBuffer()),
          // MemoryFs uses a counter instead of real times.
          date: node.lastModified > 1e11 ? new Date(node.lastModified) : undefined,
        });
      }
    }
  };
  await walk(await fs.readTree(true));
  return entries;
}

/** Downloads the whole campaign as `<name>.zip` (a save dialog where the browser has one). */
export async function exportCampaign(fs: CampaignFs): Promise<void> {
  const zip = createZip(await campaignZipEntries(fs, fs.name));
  if (isNativeApp()) {
    // The Android app's WebView cannot download files: the system's save dialog writes the archive instead.
    const data = await blobToBase64(new Blob([zip]));
    await CampaignFolder.saveFile({ name: `${fs.name}.zip`, mimeType: 'application/zip', data });
    return;
  }
  await fileSave(new Blob([zip], { type: 'application/zip' }), {
    fileName: `${fs.name}.zip`,
    extensions: ['.zip'],
    description: 'Campaign archive',
    id: 'campaign-export',
  });
}

/**
 * The files of a campaign archive as campaign-relative paths, and the campaign's name: the folder every file is in
 * (what "Export as .zip" writes) is taken off and names the campaign, else the archive's file name does. Unsafe paths
 * (`..`, absolute) and the junk of other tools (`__MACOSX/`, `.DS_Store`) are dropped.
 */
export function zipCampaignFiles(entries: ZipEntry[], archiveName: string): { name: string; files: ZipEntry[] } {
  const safe = entries
    .map((e) => ({ ...e, path: e.path.replace(/\\/g, '/').replace(/^\/+/, '') }))
    .filter((e) => e.path && !e.path.split('/').some((part) => part === '..' || part === ''))
    .filter((e) => !e.path.startsWith('__MACOSX/') && !e.path.endsWith('.DS_Store'));
  const tops = new Set(safe.map((e) => e.path.split('/')[0]));
  const single = tops.size === 1 && safe.every((e) => e.path.includes('/'));
  const fallback = archiveName.replace(/\.zip$/i, '').trim() || 'Imported campaign';
  const name = single ? [...tops][0] : fallback;
  return {
    name,
    files: single ? safe.map((e) => ({ ...e, path: e.path.slice(name.length + 1) })) : safe,
  };
}

/** Creates a browser campaign from a .zip archive (the counterpart of {@link exportCampaign}) and returns its folder. */
export async function importCampaignZip(file: File): Promise<FileSystemDirectoryHandle> {
  const { name, files } = zipCampaignFiles(await readZip(new Uint8Array(await file.arrayBuffer())), file.name);
  if (!files.length) throw new Error('The .zip file has no files in it.');
  const folder = await createBrowserCopy(name);
  const target = new HandleFs(folder);
  for (const f of files) await target.writeBlob(f.path, new Blob([f.data as BlobPart]));
  return folder;
}
