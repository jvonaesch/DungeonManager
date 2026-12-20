import { confirm } from '../../app/dialogs/confirmStore';
import { flushAll } from '../documents/documentStore';
import { useCampaign } from './campaignStore';
import { exampleIdOf } from './example';

/** Asks, then restores the bundled example campaign and opens it (the same as *Reset example campaign* in the campaign menu). */
export async function resetExampleCampaign(done?: () => void): Promise<boolean> {
  const open = useCampaign.getState().kind === 'example';
  const ok = await confirm({
    title: 'Reset the example campaign?',
    message: open
      ? 'All changes you made to the example campaign are lost and the original files come back.'
      : 'All changes you made to the example campaign are lost and the original files come back. It opens now, and the campaign that is open is closed.',
    confirmLabel: 'Reset',
    danger: true,
  });
  if (!ok) return false;
  await flushAll();
  // The example that is open is reset; from Settings without one open, the D&D 5e example.
  await useCampaign.getState().openExample(true, open ? exampleIdOf(useCampaign.getState().fs?.name) : 'dnd5e');
  done?.();
  return true;
}
