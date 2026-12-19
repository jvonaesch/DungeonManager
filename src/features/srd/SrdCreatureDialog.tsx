import { useEffect, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import { SrdSearch, type SrdEntry } from './SrdSearch';
import { CreatureActions } from './CreatureActions';
import { closeSrdCreatures, useCreaturePicker } from './creaturePicker';
import '../../styles/library.css';

/**
 * Dialog that imports a creature from the SRD, mounted once in App.tsx: as a new stat sheet file
 * (*New Stat Sheet from SRD…*), as initiative participants or as party members (*From SRD…*).
 * See docs/ui/SRD Import.md#Creatures
 */
export function SrdCreatureDialog() {
  const request = useCreaturePicker((s) => (s.dialog === 'srd' ? s.request : null));
  const open = request !== null;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  function actions(item: SrdEntry) {
    if (item.kind !== 'monsters' || !request) return null;
    return <CreatureActions sheet={item.entry.sheet} request={request} />;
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
