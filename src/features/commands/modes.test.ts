import { describe, expect, it } from 'vitest';
import { parseQuery } from './modes';

describe('palette modes', () => {
  it('reads the prefix', () => {
    expect(parseQuery('> print')).toEqual({ mode: 'commands', text: 'print' });
    expect(parseQuery('@goblin')).toEqual({ mode: 'files', text: 'goblin' });
    expect(parseQuery('#fire')).toEqual({ mode: 'library', text: 'fire' });
    expect(parseQuery('/2d6+3')).toEqual({ mode: 'dice', text: '2d6+3' });
    expect(parseQuery(' goblin ')).toEqual({ mode: 'all', text: 'goblin' });
    expect(parseQuery('')).toEqual({ mode: 'all', text: '' });
  });
});
