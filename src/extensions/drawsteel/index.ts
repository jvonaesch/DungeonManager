import type { Extension } from '../../systems/types';
import { DRAW_STEEL } from './rules';
import { DRAW_STEEL_SECTIONS } from './sections';
import { drawSteelSystem } from './system';

/**
 * Draw Steel, an experimental first-party extension: the system, its sheet sections and an example campaign. It is
 * written against the same registry as D&D 5e and will move out of the core code later.
 * See docs/concepts/Draw Steel.md
 */
export const drawSteelExtension: Extension = {
  id: DRAW_STEEL,
  name: 'Draw Steel',
  description: 'The Draw Steel heroic fantasy RPG: characteristics, power rolls with tiers, heroic resources.',
  experimental: true,
  attribution:
    'Dungeon Manager is an independent product published under the DRAW STEEL Creator License and is not affiliated with MCDM Productions, LLC. DRAW STEEL © 2024 MCDM Productions, LLC.',
  systems: [drawSteelSystem],
  sections: DRAW_STEEL_SECTIONS,
};
