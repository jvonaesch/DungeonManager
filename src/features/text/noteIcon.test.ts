import { describe, expect, it } from 'vitest';
import { noteIcon } from './noteIcon';

describe('noteIcon', () => {
  it('is the text icon without a matching tag', () => {
    expect(noteIcon([])).toBe('text');
    expect(noteIcon(['Quest'])).toBe('text');
  });
  it('picks the icon of the tag, ignoring case', () => {
    expect(noteIcon(['LOCATION'])).toBe('pin');
    expect(noteIcon(['Npc'])).toBe('npc');
    expect(noteIcon([' Village '])).toBe('village');
  });
  it('prefers the more specific tag', () => {
    expect(noteIcon(['Location', 'City'])).toBe('city');
    expect(noteIcon(['City', 'Town', 'Village'])).toBe('village');
    expect(noteIcon(['Location', 'NPC'])).toBe('npc');
    expect(noteIcon(['Town', 'City'])).toBe('town');
  });
});
