import { Icon } from '../../icons/Icon';
import type { StatSheet } from '../../types/statSheet';
import { NumberField } from '../stat-sheet/fields';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { closeCreatures, useCreaturePicker, type CreatureRequest } from './creaturePicker';

/**
 * What can be done with a creature that was found (in the SRD or in a creature source): create a stat sheet file,
 * or add it to the initiative or party that asked. See docs/ui/SRD Import.md#Creatures
 */
export function CreatureActions({ sheet, request }: { sheet: StatSheet; request: CreatureRequest }) {
  const count = useCreaturePicker((s) => s.count);
  const setCount = (n: number) => useCreaturePicker.setState({ count: n });

  if (request.target === 'file')
    return (
      <button
        type="button"
        className="mana-button"
        onClick={async () => {
          closeCreatures();
          const path = await useCampaign.getState().createFileWith(request.parent, sheet.name, sheet);
          if (path) request.onCreated?.(path);
          // New stat sheets start in edit mode, like sheets created by hand.
          if (path) useWorkspace.getState().openFile(path, { mode: 'edit' });
        }}
      >
        <Icon name="file-plus" size={14} />
        Create stat sheet
      </button>
    );
  if (request.target === 'pick')
    return (
      <button
        type="button"
        className="mana-button"
        onClick={() => {
          closeCreatures();
          request.onPick(sheet);
        }}
      >
        <Icon name="plus" size={14} />
        Use this creature
      </button>
    );
  const into = request.target === 'party' ? 'party' : 'initiative';
  const add = (withSheet: boolean) => {
    request.onAdd(sheet, count, withSheet);
    closeCreatures();
  };
  return (
    <>
      <span className="stat__inline">
        <span className="text-muted">Count</span>
        <NumberField label="Number of creatures" value={count} min={1} max={20} editable onChange={setCount} />
      </span>
      <button type="button" className="mana-button" onClick={() => add(false)}>
        <Icon name="plus" size={14} />
        Add to {into}
      </button>
      {request.canSaveSheet && (
        <button
          type="button"
          className="text-button"
          title={`Also saves the creature as a stat sheet next to the ${into} and links the ${into === 'party' ? 'members' : 'participants'} to it`}
          onClick={() => add(true)}
        >
          <Icon name="link" size={14} />
          Add with stat sheet
        </button>
      )}
    </>
  );
}
