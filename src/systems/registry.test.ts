import { describe, expect, it } from 'vitest';
import { getSystem, listSystems, sheetSection } from './registry';
import '../extensions';

describe('built-in systems', () => {
  it('registers D&D 5e, Generic and Draw Steel', () => {
    expect(listSystems().map((s) => s.id)).toEqual(expect.arrayContaining(['dnd5e', 'generic', 'drawsteel']));
    expect(getSystem('drawsteel')?.experimental).toBe(true);
  });

  it('only places sections that are registered', () => {
    for (const system of listSystems()) {
      const { identity, header, vitals, status, columns } = system.layout;
      for (const id of [...identity, ...header, ...vitals, ...status, ...columns.flat()])
        expect(sheetSection(id), `${system.id}: ${id}`).toBeDefined();
    }
  });

  it('makes new sheets that name their system, except D&D (the default)', () => {
    expect(getSystem('dnd5e')!.newSheet('A').system).toBeUndefined();
    expect(getSystem('drawsteel')!.newSheet('A').system).toBe('drawsteel');
    expect(getSystem('generic')!.newSheet('A').system).toBe('generic');
  });
});
