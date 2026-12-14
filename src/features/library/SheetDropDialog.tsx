import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import { useSheetDropRequest, type SheetDropChoice } from './sheetDrop';

/** Popup that asks what a library stat sheet dropped on an initiative or party becomes. Mounted once in App.tsx. */
export function SheetDropDialog() {
  const request = useSheetDropRequest((s) => s.request);
  if (!request) return null;
  const answer = (choice: SheetDropChoice | null) => {
    request.resolve(choice);
    useSheetDropRequest.setState({ request: null });
  };
  return (
    <Popup open title={`Add ${request.name}`} onClose={() => answer(null)}>
      <div className="srd-drop">
        <p className="text-muted">What should the dropped stat sheet become?</p>
        <div className="srd-drop__choices">
          <button type="button" className="srd-drop__choice" onClick={() => answer('file')}>
            <Icon name="file-plus" size={16} />
            <span>
              <strong>Create a stat sheet file</strong>
              <span className="text-muted">A new file next to this one holds the sheet; the entry follows it.</span>
            </span>
          </button>
          <button type="button" className="srd-drop__choice" onClick={() => answer('adhoc')}>
            <Icon name="plus" size={16} />
            <span>
              <strong>Add ad hoc</strong>
              <span className="text-muted">Only added here, with the sheet's hit points and armor class; no file.</span>
            </span>
          </button>
        </div>
      </div>
    </Popup>
  );
}
