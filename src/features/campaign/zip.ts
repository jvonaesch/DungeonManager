/**
 * Minimal ZIP writer (no compression, "stored" entries) for exporting a campaign.
 * See docs/concepts/Browser Support.md#Export as .zip
 */
export interface ZipEntry {
  /** `/`-separated path inside the archive. */
  path: string;
  data: Uint8Array;
  /** Modification time; defaults to now. */
  date?: Date;
}

let crcTable: Uint32Array | null = null;

export function crc32(data: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      crcTable[n] = c >>> 0;
    }
  }
  let crc = 0xffffffff;
  for (const byte of data) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function dosTime(date: Date): { time: number; day: number } {
  const year = Math.max(1980, date.getFullYear());
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    day: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** Builds the bytes of a ZIP archive. File names are stored as UTF-8. */
export function createZip(entries: ZipEntry[]): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const local: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const name = encoder.encode(entry.path);
    const crc = crc32(entry.data);
    const { time, day } = dosTime(entry.date ?? new Date());
    const size = entry.data.length;

    const header = new Uint8Array(30 + name.length);
    const h = new DataView(header.buffer);
    h.setUint32(0, 0x04034b50, true);
    h.setUint16(4, 20, true); // version needed
    h.setUint16(6, 0x0800, true); // UTF-8 names
    h.setUint16(8, 0, true); // stored
    h.setUint16(10, time, true);
    h.setUint16(12, day, true);
    h.setUint32(14, crc, true);
    h.setUint32(18, size, true);
    h.setUint32(22, size, true);
    h.setUint16(26, name.length, true);
    header.set(name, 30);
    local.push(header, entry.data);

    const record = new Uint8Array(46 + name.length);
    const c = new DataView(record.buffer);
    c.setUint32(0, 0x02014b50, true);
    c.setUint16(4, 20, true); // version made by
    c.setUint16(6, 20, true);
    c.setUint16(8, 0x0800, true);
    c.setUint16(10, 0, true);
    c.setUint16(12, time, true);
    c.setUint16(14, day, true);
    c.setUint32(16, crc, true);
    c.setUint32(20, size, true);
    c.setUint32(24, size, true);
    c.setUint16(28, name.length, true);
    c.setUint32(42, offset, true);
    record.set(name, 46);
    central.push(record);

    offset += header.length + size;
  }

  const centralSize = central.reduce((n, r) => n + r.length, 0);
  const end = new Uint8Array(22);
  const e = new DataView(end.buffer);
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, entries.length, true);
  e.setUint16(10, entries.length, true);
  e.setUint32(12, centralSize, true);
  e.setUint32(16, offset, true);

  const out = new Uint8Array(offset + centralSize + end.length);
  let pos = 0;
  for (const part of [...local, ...central, end]) {
    out.set(part, pos);
    pos += part.length;
  }
  return out;
}

const MAX_ENTRY_BYTES = 256 * 1024 * 1024;

/** Inflates a raw deflate stream with the browser's own decompression. */
async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') throw new Error('This browser cannot read compressed .zip files.');
  const inflater = new DecompressionStream('deflate-raw');
  const writer = inflater.writable.getWriter();
  void writer.write(data as BufferSource).then(() => writer.close());
  return new Uint8Array(await new Response(inflater.readable).arrayBuffer());
}

/**
 * Reads the files of a ZIP archive (stored or deflated entries; folders are skipped). Names are read as UTF-8.
 * Throws when the data is not a ZIP archive or uses something this reader does not do (encryption, ZIP64).
 * See docs/concepts/Browser Support.md#Import a .zip
 */
export async function readZip(bytes: Uint8Array): Promise<ZipEntry[]> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // The end-of-central-directory record is in the last 64 KiB (a comment may follow it).
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 0xffff); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      end = i;
      break;
    }
  }
  if (end < 0) throw new Error('This is not a .zip file.');
  const count = view.getUint16(end + 10, true);
  let pos = view.getUint32(end + 16, true);
  if (count === 0xffff || pos === 0xffffffff) throw new Error('Archives of this size (ZIP64) are not supported.');
  const decoder = new TextDecoder();
  const entries: ZipEntry[] = [];
  for (let n = 0; n < count; n++) {
    if (view.getUint32(pos, true) !== 0x02014b50) throw new Error('The .zip file is damaged.');
    const flags = view.getUint16(pos + 8, true);
    const method = view.getUint16(pos + 10, true);
    const time = view.getUint16(pos + 12, true);
    const day = view.getUint16(pos + 14, true);
    const compressed = view.getUint32(pos + 20, true);
    const size = view.getUint32(pos + 24, true);
    const nameLength = view.getUint16(pos + 28, true);
    const extraLength = view.getUint16(pos + 30, true);
    const commentLength = view.getUint16(pos + 32, true);
    const offset = view.getUint32(pos + 42, true);
    const path = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLength));
    pos += 46 + nameLength + extraLength + commentLength;
    if (path.endsWith('/')) continue;
    if (flags & 1) throw new Error('Encrypted .zip files are not supported.');
    if (size > MAX_ENTRY_BYTES) throw new Error(`“${path}” is too large.`);
    if (view.getUint32(offset, true) !== 0x04034b50) throw new Error('The .zip file is damaged.');
    const start = offset + 30 + view.getUint16(offset + 26, true) + view.getUint16(offset + 28, true);
    const raw = bytes.subarray(start, start + compressed);
    let data: Uint8Array;
    if (method === 0) data = raw;
    else if (method === 8) data = await inflateRaw(raw);
    else throw new Error(`“${path}” uses a compression method that is not supported.`);
    const date = new Date(
      1980 + (day >> 9),
      Math.max(0, ((day >> 5) & 15) - 1),
      day & 31 || 1,
      time >> 11,
      (time >> 5) & 63,
      (time & 31) * 2,
    );
    entries.push({ path, data, date });
  }
  return entries;
}
