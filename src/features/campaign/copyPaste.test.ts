import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from './campaignStore';
import { MemoryFs } from './fs/memoryFs';
import { clearCopied, copyItems, cutItems, pasteItems, uniqueName } from './copyPaste';

const paths = async () => {
  const out: string[] = [];
  const walk = (nodes: { path: string; kind: string; children?: unknown[] }[]) =>
    nodes.forEach((n) => (out.push(n.path), n.children && walk(n.children as never)));
  walk(await useCampaign.getState().fs!.readTree());
  return out.sort();
};

beforeEach(async () => {
  clearCopied();
  await useCampaign
    .getState()
    .openFs(
      new MemoryFs('T', { 'a/goblin.json': '{}', 'a/sub/x.md': 'hi', 'b/keep.json': '{}', 'n.json': '{}' }),
      'folder',
    );
});

describe('uniqueName', () => {
  it('numbers copies and ignores case', () => {
    expect(uniqueName('n.json', ['N.JSON'], true)).toBe('n copy.json');
    expect(uniqueName('n.json', ['n.json', 'n copy.json'], true)).toBe('n copy 2.json');
    expect(uniqueName('a', ['a'], false)).toBe('a copy');
    expect(uniqueName('a', [], false)).toBe('a');
  });
});

describe('paste', () => {
  it('copies a folder into another folder', async () => {
    copyItems(['a']);
    await pasteItems('b');
    expect(await paths()).toContain('b/a/sub/x.md');
    expect(await paths()).toContain('a/sub/x.md');
  });

  it('names a copy in the same folder "copy"', async () => {
    copyItems(['n.json', 'a']);
    await pasteItems('');
    await pasteItems('');
    const all = await paths();
    expect(all).toContain('n copy.json');
    expect(all).toContain('a copy/goblin.json');
    expect(all).toContain('n copy 2.json');
  });

  it('does not paste a folder into itself', async () => {
    copyItems(['a']);
    expect(await pasteItems('a/sub')).toEqual([]);
  });

  it('moves cut items', async () => {
    cutItems(['n.json']);
    await pasteItems('b');
    const all = await paths();
    expect(all).toContain('b/n.json');
    expect(all).not.toContain('n.json');
  });
});
