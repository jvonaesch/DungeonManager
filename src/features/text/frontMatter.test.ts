import { describe, expect, it } from 'vitest';
import { frontMatterEntries, hasImageKey, noteImage, noteTags, setFrontMatterKey } from './frontMatter';

const note = '---\ntitle: Goblin\nimage: portraits/goblin.png\ntags: [monster, "big, bad"]\n---\n# Goblin';

describe('front matter', () => {
  it('reads entries, the image and the tags', () => {
    expect(frontMatterEntries(note).map((e) => e.key)).toEqual(['title', 'image', 'tags']);
    expect(noteImage(note)).toBe('portraits/goblin.png');
    expect(noteTags(note)).toEqual(['monster', 'big, bad']);
  });

  it('reads other spellings', () => {
    expect(noteImage('---\nimage: "[[dragon.png]]"\n---')).toBe('dragon.png');
    expect(noteTags('---\ntags:\n  - a\n  - "#b"\n---')).toEqual(['a', 'b']);
    expect(noteTags('---\ntags: x, #y\n---')).toEqual(['x', 'y']);
    expect(noteImage('no front matter')).toBeUndefined();
    expect(frontMatterEntries('text\n---\na: b\n---')).toEqual([]);
  });

  it('sets, replaces and removes a key without touching the rest', () => {
    expect(setFrontMatterKey(note, 'image', 'portraits/new.png')).toBe(
      '---\ntitle: Goblin\nimage: portraits/new.png\ntags: [monster, "big, bad"]\n---\n# Goblin',
    );
    expect(setFrontMatterKey(note, 'image', undefined)).toBe(
      '---\ntitle: Goblin\ntags: [monster, "big, bad"]\n---\n# Goblin',
    );
    expect(setFrontMatterKey(note, 'tags', ['a', 'b'])).toContain('tags: [a, b]\n---');
    expect(setFrontMatterKey('---\ntags:\n  - a\n  - b\nx: 1\n---\n', 'tags', ['c'])).toBe(
      '---\ntags: [c]\nx: 1\n---\n',
    );
  });

  it('creates and drops the front matter', () => {
    expect(setFrontMatterKey('# Hi', 'tags', ['a'])).toBe('---\ntags: [a]\n---\n# Hi');
    expect(setFrontMatterKey('---\ntags: [a]\n---\n# Hi', 'tags', [])).toBe('# Hi');
    expect(setFrontMatterKey('# Hi', 'tags', [])).toBe('# Hi');
    expect(setFrontMatterKey('a\r\nb', 'image', 'x.png')).toBe('---\r\nimage: x.png\r\n---\r\na\r\nb');
  });
});

describe('the dash of a switched-on picture', () => {
  it('is no picture, but the key exists', () => {
    const text = '---\nimage: -\n---\nx';
    expect(noteImage(text)).toBeUndefined();
    expect(hasImageKey(text)).toBe(true);
    expect(hasImageKey('---\ntags: [a]\n---\nx')).toBe(false);
  });
});
