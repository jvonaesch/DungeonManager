import type { Extension } from '../../systems/types';
import { DND5E_SECTIONS } from './sections';
import { dnd5eSystem } from './system';

/**
 * D&D 5e, bundled and on by default: the D&D system, its sheet sections and the SRD search (which the core asks for
 * with `useSrdAvailable`). A campaign turns it off by using another system. See docs/concepts/Game Systems.md#D&D 5e
 */
export const dnd5eExtension: Extension = {
  id: 'dnd5e',
  name: 'D&D 5e',
  description:
    'Ability scores, saving throws, skills, spellcasting, concentration, death saves, hit dice and the SRD search.',
  attribution:
    'Uses the System Reference Document 5.1 and 5.2 by Wizards of the Coast LLC, licensed under CC BY 4.0 (creativecommons.org/licenses/by/4.0).',
  systems: [dnd5eSystem],
  sections: DND5E_SECTIONS,
};
