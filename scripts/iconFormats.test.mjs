import { describe, expect, it } from 'vitest';
import { packIcns, packIco } from './iconFormats.mjs';

const png = (n) => Buffer.alloc(n, 7);

describe('packIco', () => {
  it('writes a directory entry per image followed by the PNG data', () => {
    const ico = packIco([
      [16, png(10)],
      [256, png(20)],
    ]);
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(2);
    expect(ico.readUInt8(6)).toBe(16);
    expect(ico.readUInt8(22)).toBe(0); // 256 px is stored as 0
    expect(ico.readUInt32LE(6 + 8)).toBe(10);
    expect(ico.readUInt32LE(6 + 12)).toBe(38);
    expect(ico.readUInt32LE(22 + 12)).toBe(48);
    expect(ico.length).toBe(38 + 30);
  });

  it('rejects images larger than 256 px', () => {
    expect(() => packIco([[512, png(1)]])).toThrow();
  });
});

describe('packIcns', () => {
  it('writes typed chunks and the total length', () => {
    const icns = packIcns([
      [128, png(5)],
      [1024, png(9)],
    ]);
    expect(icns.toString('ascii', 0, 4)).toBe('icns');
    expect(icns.readUInt32BE(4)).toBe(icns.length);
    expect(icns.toString('ascii', 8, 12)).toBe('ic07');
    expect(icns.readUInt32BE(12)).toBe(13);
    expect(icns.toString('ascii', 21, 25)).toBe('ic10');
  });

  it('rejects sizes without an entry type', () => {
    expect(() => packIcns([[100, png(1)]])).toThrow();
  });
});
