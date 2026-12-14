import { beforeEach, describe, expect, it, vi } from 'vitest';

/** A tiny in-memory stand-in for the browser's private storage (OPFS). */
class Dir {
  kind = 'directory' as const;
  children = new Map<string, Dir | File>();
  constructor(readonly name: string) {}
  async getDirectoryHandle(name: string, opts?: { create?: boolean }) {
    let c = this.children.get(name);
    if (!c && opts?.create) this.children.set(name, (c = new Dir(name)));
    if (!(c instanceof Dir)) throw new DOMException('not found', 'NotFoundError');
    return c;
  }
  async getFileHandle(name: string, opts?: { create?: boolean }) {
    let c = this.children.get(name);
    if (!c && opts?.create) this.children.set(name, (c = new File(name)));
    if (!(c instanceof File)) throw new DOMException('not found', 'NotFoundError');
    return c;
  }
  refuseRemoval = false;
  async removeEntry(name: string, opts?: { recursive?: boolean }) {
    if (this.refuseRemoval && opts?.recursive) throw new DOMException('locked', 'NoModificationAllowedError');
    if (!this.children.delete(name)) throw new DOMException('not found', 'NotFoundError');
  }
  async *keys() {
    yield* this.children.keys();
  }
  async *entries() {
    yield* this.children.entries();
  }
}
class File {
  kind = 'file' as const;
  text = '';
  constructor(readonly name: string) {}
  async getFile() {
    const text = this.text;
    return { lastModified: 1, text: async () => text };
  }
  async createWritable() {
    let buffer = '';
    return {
      write: async (t: string) => void (buffer += t),
      close: async () => void (this.text = buffer),
    };
  }
}

const root = new Dir('');
beforeEach(() => {
  root.children.clear();
  vi.stubGlobal('navigator', { storage: { getDirectory: async () => root } });
});

const { useCampaign } = await import('./campaignStore');
const { useSpellLibrary } = await import('../library/spellLibrary');
const { useItemLibrary } = await import('../library/itemLibrary');
const { resetExampleCampaign } = await import('./exampleReset');
const { useConfirmStore } = await import('../../app/dialogs/confirmStore');

describe('reset example campaign', () => {
  it('shows the bundled library entries right after the reset', async () => {
    await useCampaign.getState().openExample();
    await vi.waitFor(() => expect(useSpellLibrary.getState().campaign.length).toBeGreaterThan(0));
    // The user empties the libraries, then resets.
    await useSpellLibrary.getState().remove('campaign', useSpellLibrary.getState().campaign[0].name);
    const done = resetExampleCampaign();
    await vi.waitFor(() => expect(useConfirmStore.getState().request).not.toBeNull());
    useConfirmStore.getState().request!.resolve(true);
    await done;
    await vi.waitFor(() => expect(useSpellLibrary.getState().loaded).toBe(true));
    expect(useSpellLibrary.getState().campaign.map((s) => s.name)).toContain('Goblin Gamble');
    expect(useItemLibrary.getState().campaign.map((s) => s.name)).toContain('Crude Map Scrap');
  });

  it('also fills the library when another campaign (or none) was open', async () => {
    const done = resetExampleCampaign();
    await vi.waitFor(() => expect(useConfirmStore.getState().request).not.toBeNull());
    useConfirmStore.getState().request!.resolve(true);
    await done;
    await vi.waitFor(() => expect(useSpellLibrary.getState().loaded).toBe(true));
    expect(useSpellLibrary.getState().campaign.map((s) => s.name)).toContain('Goblin Gamble');
  });

  it('restores the library files when the old folder cannot be removed in one go', async () => {
    await useCampaign.getState().openExample();
    await vi.waitFor(() => expect(useSpellLibrary.getState().campaign.length).toBeGreaterThan(0));
    const folder = await root.getDirectoryHandle('Example Campaign');
    (await folder.getDirectoryHandle('.dungeon-manager')).children.clear();
    root.refuseRemoval = true;
    const done = resetExampleCampaign();
    await vi.waitFor(() => expect(useConfirmStore.getState().request).not.toBeNull());
    useConfirmStore.getState().request!.resolve(true);
    await done;
    await vi.waitFor(() => expect(useSpellLibrary.getState().campaign.length).toBeGreaterThan(0));
    expect(useItemLibrary.getState().campaign.map((s) => s.name)).toContain('Crude Map Scrap');
  });
});
