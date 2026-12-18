import { describe, expect, it } from 'vitest';
import { parseDataFile, serializeDataFile } from './dataFile';
import { compactStatSheet, newStatSheet, type StatSheet } from './statSheet';

describe('stat sheets of other game systems', () => {
  it('read without the D&D fields, which get their defaults', () => {
    const parsed = parseDataFile(
      JSON.stringify({
        type: 'statSheet',
        version: 1,
        kind: 'character',
        name: 'Hero',
        system: 'drawsteel',
        speed: 5,
        hitPoints: { current: 20, max: 20, temp: 0 },
        attributes: { might: 2 },
      }),
    );
    expect(parsed.status).toBe('valid');
    const sheet = (parsed as { data: StatSheet }).data;
    expect(sheet.abilities.str).toBe(10);
    expect(sheet.attacks).toEqual([]);
    expect(sheet.concentration).toBeNull();
  });

  it('are saved without the D&D defaults, and unchanged otherwise', () => {
    const text =
      '{\n  "type": "statSheet",\n  "version": 1,\n  "kind": "character",\n  "name": "Hero",\n  "system": "drawsteel",\n  "speed": 5,\n  "hitPoints": {\n    "current": 20,\n    "max": 20,\n    "temp": 0\n  }\n}\n';
    const parsed = parseDataFile(text) as { data: StatSheet };
    expect(serializeDataFile(parsed.data)).toBe(text);
    // A D&D value someone set stays.
    expect(compactStatSheet({ ...parsed.data, armorClass: 15 }).armorClass).toBe(15);
  });

  it('leaves D&D sheets as they are', () => {
    const sheet = newStatSheet('A');
    expect(compactStatSheet(sheet)).toBe(sheet);
  });
});
