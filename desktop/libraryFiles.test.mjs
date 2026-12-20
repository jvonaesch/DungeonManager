import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { fileFor, libraryCandidates, pickLibraryDir, readLibrary, writeLibrary } from './libraryFiles.cjs';

const temp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'dm-lib-'));

describe('libraryFiles', () => {
  it('keeps the libraries in a library folder next to the executable, then in the user data', () => {
    expect(libraryCandidates(path.join('/opt', 'dm', 'dungeon-manager'), '/home/u/.config/dm')).toEqual([
      path.join('/opt', 'dm', 'library'),
      path.join('/home/u/.config/dm', 'library'),
    ]);
  });

  it('writes and reads a library, and reports a missing one as null', () => {
    const dir = path.join(temp(), 'library');
    expect(readLibrary(dir, 'dm-spell-library')).toBeNull();
    writeLibrary(dir, 'dm-spell-library', '{"state":{}}');
    expect(readLibrary(dir, 'dm-spell-library')).toBe('{"state":{}}');
  });

  it('overwrites an existing library and leaves no temporary file', () => {
    const dir = path.join(temp(), 'library');
    expect(writeLibrary(dir, 'dm-feature-library', 'a')).toBe(true);
    expect(writeLibrary(dir, 'dm-feature-library', 'b')).toBe(true);
    expect(readLibrary(dir, 'dm-feature-library')).toBe('b');
    expect(fs.readdirSync(dir).filter((f) => f.endsWith('.tmp'))).toEqual([]);
  });

  it('never throws when the library can not be written (it would crash the main process)', () => {
    const base = temp();
    fs.writeFileSync(path.join(base, 'file'), '');
    expect(writeLibrary(path.join(base, 'file', 'library'), 'dm-feature-library', 'x')).toBe(false);
  });

  it('only accepts safe file names', () => {
    const file = fileFor('/lib', '../../etc/passwd');
    expect(path.dirname(file)).toBe(path.resolve('/lib'));
  });

  it('skips a folder that can not be created', () => {
    const base = temp();
    fs.writeFileSync(path.join(base, 'file'), '');
    const dir = pickLibraryDir([path.join(base, 'file', 'library'), path.join(base, 'ok')]);
    expect(dir).toBe(path.join(base, 'ok'));
  });
});
