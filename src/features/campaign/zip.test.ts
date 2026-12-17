import { deflateRawSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import { crc32, createZip, readZip } from './zip';

const text = (s: string) => new TextEncoder().encode(s);

describe('zip', () => {
  it('computes the standard CRC-32', () => {
    expect(crc32(text('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });

  it('writes stored entries with a central directory', () => {
    const zip = createZip([
      { path: 'a.json', data: text('{}'), date: new Date(2026, 0, 2, 3, 4, 6) },
      { path: 'folder/über.json', data: text('[1]') },
    ]);
    const view = new DataView(zip.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // Name and data of the first entry follow its 30-byte header.
    expect(new TextDecoder().decode(zip.slice(30, 36))).toBe('a.json');
    expect(new TextDecoder().decode(zip.slice(36, 38))).toBe('{}');
    // End of central directory: two entries, pointing at the central directory.
    const end = zip.length - 22;
    expect(view.getUint32(end, true)).toBe(0x06054b50);
    expect(view.getUint16(end + 10, true)).toBe(2);
    const centralOffset = view.getUint32(end + 16, true);
    expect(view.getUint32(centralOffset, true)).toBe(0x02014b50);
    // UTF-8 flag for non-ASCII names.
    expect(view.getUint16(centralOffset + 8, true)).toBe(0x0800);
  });

  it('reads back what it writes, with non-ASCII names, and skips folders', async () => {
    const zip = createZip([
      { path: 'a.json', data: text('{"x":1}') },
      { path: 'folder/über.md', data: text('# Hi') },
    ]);
    const entries = await readZip(zip);
    expect(entries.map((e) => e.path)).toEqual(['a.json', 'folder/über.md']);
    expect(new TextDecoder().decode(entries[1].data)).toBe('# Hi');
    expect(await readZip(createZip([{ path: 'dir/', data: new Uint8Array() }]))).toEqual([]);
  });

  it('inflates deflated entries and refuses what is not a zip', async () => {
    // The test environment has no DecompressionStream of its own; Node's is the same API.
    const web = await import('node:stream/web');
    vi.stubGlobal('DecompressionStream', web.DecompressionStream);
    const body = text('hello '.repeat(50));
    const packed = new Uint8Array(deflateRawSync(body));
    const stored = createZip([{ path: 'a.txt', data: packed }]);
    // Turn the stored entry into a deflated one: method 8 in both headers, the real size in the sizes.
    const view = new DataView(stored.buffer);
    view.setUint16(8, 8, true);
    const central = view.getUint32(stored.length - 22 + 16, true);
    view.setUint16(central + 10, 8, true);
    view.setUint32(central + 24, body.length, true);
    expect(new TextDecoder().decode((await readZip(stored))[0].data)).toBe('hello '.repeat(50));
    await expect(readZip(text('nope'))).rejects.toThrow(/not a .zip/);
    vi.unstubAllGlobals();
  });
});
