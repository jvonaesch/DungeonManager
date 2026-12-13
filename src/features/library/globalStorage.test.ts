import { beforeEach, describe, expect, it, vi } from 'vitest';
import { globalLibraryStorage } from './globalStorage';

beforeEach(() => localStorage.clear());

describe('globalLibraryStorage', () => {
  it('is the local storage without the desktop app', () => {
    expect(globalLibraryStorage(undefined)).toBe(localStorage);
  });

  it('reads and writes the files of the desktop app', () => {
    const files = { readLibrary: vi.fn(() => '{"a":1}'), writeLibrary: vi.fn() };
    const storage = globalLibraryStorage(files);
    expect(storage.getItem('dm-spell-library')).toBe('{"a":1}');
    storage.setItem('dm-spell-library', '{"b":2}');
    expect(files.writeLibrary).toHaveBeenCalledWith('dm-spell-library', '{"b":2}');
  });

  it('falls back to the local storage of before when the file does not exist yet', () => {
    localStorage.setItem('dm-spell-library', '{"old":true}');
    const storage = globalLibraryStorage({ readLibrary: () => null, writeLibrary: vi.fn() });
    expect(storage.getItem('dm-spell-library')).toBe('{"old":true}');
  });
});
