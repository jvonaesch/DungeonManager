import { registerPlugin } from '@capacitor/core';

/**
 * The app-local Capacitor plugin for campaign folders in the Android app (Storage Access Framework).
 * Java side: android/app/src/main/java/io/github/jvonaesch/dungeonmanager/CampaignFolderPlugin.java
 * `uri` is the folder the user picked; `path` is relative to it ("" is the folder itself).
 * See docs/setup/Android App.md#Campaign folders
 */
export interface NativeEntry {
  name: string;
  directory: boolean;
  lastModified: number;
  children?: NativeEntry[];
}

export type NativeEncoding = 'utf8' | 'base64';

export interface CampaignFolderPlugin {
  /** Opens the system folder picker and keeps access to the chosen folder. Rejects with code CANCELLED. */
  pickFolder(): Promise<{ uri: string; name: string }>;
  /** Whether access to a picked folder is still granted and the folder is still there. */
  hasAccess(o: { uri: string }): Promise<{ granted: boolean }>;
  /** Gives up the kept access to a folder. */
  release(o: { uri: string }): Promise<void>;
  readTree(o: { uri: string; path: string }): Promise<{ entries: NativeEntry[] }>;
  stat(o: { uri: string; path: string }): Promise<{ exists: boolean; directory?: boolean; lastModified?: number }>;
  readFile(o: { uri: string; path: string; encoding: NativeEncoding }): Promise<{ data: string; lastModified: number }>;
  /** Creates missing parent folders. */
  writeFile(o: {
    uri: string;
    path: string;
    data: string;
    encoding: NativeEncoding;
  }): Promise<{ lastModified: number }>;
  mkdir(o: { uri: string; path: string }): Promise<void>;
  remove(o: { uri: string; path: string }): Promise<void>;
  move(o: { uri: string; from: string; to: string }): Promise<void>;
  /** Opens the system "save as" dialog and writes the file there. Rejects with code CANCELLED. */
  saveFile(o: { name: string; mimeType: string; data: string }): Promise<void>;
}

export const CampaignFolder = registerPlugin<CampaignFolderPlugin>('CampaignFolder');

/** True when a plugin call failed because the user closed the picker or dialog. */
export function isCancelled(e: unknown): boolean {
  return (e as { code?: string })?.code === 'CANCELLED';
}
