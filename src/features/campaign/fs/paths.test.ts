import { describe, expect, it } from 'vitest';
import { basename, dirname, displayName, isInside, joinPath, rebasePath, validateName } from './paths';

describe('paths', () => {
  it('joins and splits campaign paths', () => {
    expect(joinPath('', 'characters', 'aria.json')).toBe('characters/aria.json');
    expect(joinPath('a/', '/b')).toBe('a/b');
    expect(dirname('characters/aria.json')).toBe('characters');
    expect(dirname('aria.json')).toBe('');
    expect(basename('characters/aria.json')).toBe('aria.json');
  });

  it('drops the extension for display', () => {
    expect(displayName('characters/goblin.json')).toBe('goblin');
    expect(displayName('.hidden')).toBe('.hidden');
  });

  it('checks containment and rebases moved paths', () => {
    expect(isInside('a/b/c.json', 'a/b')).toBe(true);
    expect(isInside('a/bc', 'a/b')).toBe(false);
    expect(isInside('anything', '')).toBe(true);
    expect(rebasePath('a/b/c.json', 'a/b', 'x/b')).toBe('x/b/c.json');
  });

  it('rejects names that do not work on every operating system', () => {
    expect(validateName('Goblin King')).toBeNull();
    expect(validateName('  ')).not.toBeNull();
    expect(validateName('a/b')).not.toBeNull();
    expect(validateName('what?')).not.toBeNull();
    expect(validateName('.secret')).not.toBeNull();
    expect(validateName('trailing.')).not.toBeNull();
  });
});
