import { CORE_SECTIONS } from '../features/stat-sheet/coreSections';
import { genericSystem } from '../systems/generic';
import { registerExtension } from '../systems/registry';
import { dnd5eExtension } from './dnd5e';
import { drawSteelExtension } from './drawsteel';

/**
 * Registers the built-in extensions at start-up (imported once by main.tsx and the test setup). The core comes first:
 * its sections and the Generic system. See docs/concepts/Game Systems.md#Registry
 */
registerExtension({
  id: 'core',
  name: 'Core',
  description: 'The sheet sections every system can use, and the Generic system.',
  core: true,
  systems: [genericSystem],
  sections: CORE_SECTIONS,
});
registerExtension(dnd5eExtension);
registerExtension(drawSteelExtension);
