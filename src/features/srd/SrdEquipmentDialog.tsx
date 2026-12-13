import { useEffect, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import { SrdSearch, type SrdEntry } from './SrdSearch';
import { closeSrdEquipment, useEquipmentPicker } from './equipmentPicker';
import '../../styles/library.css';

/**
 * Dialog that adds SRD equipment or magic items to a stat sheet, mounted once in App.tsx and opened with
 * *Add from SRD* on the Equipment card. See docs/ui/SRD Import.md#Equipment
 */
export function SrdEquipmentDialog() {
  const onPick = useEquipmentPicker((s) => s.onPick);
  const file = useEquipmentPicker((s) => s.file);
  const open = onPick !== null;
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal?.();
    if (!open && dialog.open) dialog.close?.();
  }, [open]);

  function actions(item: SrdEntry) {
    if (item.kind !== 'equipment') return null;
    // The search text is only for reading; the sheet keeps name, quantity, notes and pack contents.
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { description, ...entry } = item.entry;
    return (
      <button
        type="button"
        className="mana-button"
        onClick={() => {
          onPick?.(entry);
          closeSrdEquipment();
        }}
      >
        <Icon name={file ? 'file-plus' : 'plus'} size={14} />
        {file ? 'Create item' : 'Add to sheet'}
      </button>
    );
  }

  return (
    <dialog
      ref={ref}
      className="settings feature-library"
      aria-labelledby="srd-equipment-title"
      onClose={closeSrdEquipment}
      onClick={(e) => e.target === e.currentTarget && closeSrdEquipment()}
    >
      <header className="settings__header">
        <h2 id="srd-equipment-title">{file ? 'New item from the SRD' : 'Add equipment from the SRD'}</h2>
        <button type="button" className="icon-button" onClick={closeSrdEquipment} title="Close">
          <Icon name="close" label="Close equipment search" />
        </button>
      </header>
      {/* Mounted only while open, so the search starts empty every time. */}
      {open && (
        <div className="feature-library__body">
          <SrdSearch kind="equipment" actions={actions} />
        </div>
      )}
    </dialog>
  );
}
