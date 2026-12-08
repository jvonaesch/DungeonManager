import { describe, expect, it } from 'vitest';
import { crc32, createZip } from './zip';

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
});
