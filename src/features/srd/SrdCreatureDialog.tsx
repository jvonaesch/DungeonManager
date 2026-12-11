import { useEffect, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import { NumberField } from '../stat-sheet/fields';
import { useCampaign } from '../campaign/campaignStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { SrdSearch, type SrdEntry } from './SrdSearch';
import { closeSrdCreatures, useCreaturePicker } from './creaturePicker';
import '../../styles/library.css';

/**
 * Dialog that imports a creature from the SRD, mounted once in App.tsx: as a new stat sheet file
 * (*New Stat Sheet from SRD…*), as initiative participants or as party members (*From SRD…*).
 * See docs/ui/SRD Import.md#Creatures
 */
export function SrdCreatureDialog() {
  const request = useCreaturePicker((s) => s.request);
  const open = request !== null;
  const ref = useRef<HTMLDialogElement>(null);
  const count = useCreaturePicker((s) => s.count);
  const setCount = (n: number) => useCreaturePicker.setState({ count: n });

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  function actions(item: SrdEntry) {
    if (item.kind !== 'monsters' || !request) return null;
    const { sheet } = item.entry;
    if (request.target === 'file')
      return (
        <button
          type="button"
          className="mana-button"
          onClick={async () => {
            closeSrdCreatures();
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
    const into = request.target === 'party' ? 'party' : 'initiative';
    const add = (withSheet: boolean) => {
      request.onAdd(sheet, count, withSheet);
      closeSrdCreatures();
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

  return (
    <dialog
      ref={ref}
      className="settings feature-library"
      aria-labelledby="srd-creature-title"
      onClose={closeSrdCreatures}
      onClick={(e) => e.target === e.currentTarget && closeSrdCreatures()}
    >
      <header className="settings__header">
        <h2 id="srd-creature-title">
          {request && request.target !== 'file' ? 'Add a creature from the SRD' : 'New stat sheet from the SRD'}
        </h2>
        <button type="button" className="icon-button" onClick={closeSrdCreatures} title="Close">
          <Icon name="close" label="Close creature search" />
        </button>
      </header>
      {/* Mounted only while open, so the search starts empty every time. */}
      {open && (
        <div className="feature-library__body">
          <SrdSearch kind="monsters" actions={actions} />
        </div>
      )}
    </dialog>
  );
}
