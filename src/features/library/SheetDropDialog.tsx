import { useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import { useSheetDropRequest, type SheetDropChoice } from './sheetDrop';

/**
 * Popup that asks what a stat sheet added to an initiative or party becomes (see sheetDrop.ts). SRD creatures also get
 * *Save to the campaign library* and the switch *Always do this*. Mounted once in App.tsx.
 */
export function SheetDropDialog() {
  const request = useSheetDropRequest((s) => s.request);
  // Keyed by the request, so the switch starts off every time.
  return request ? <DropPopup key={request.name} request={request} /> : null;
}

function DropPopup({ request }: { request: NonNullable<ReturnType<typeof useSheetDropRequest.getState>['request']> }) {
  const [remember, setRemember] = useState(false);
  const answer = (choice: SheetDropChoice | null) => {
    request.resolve(choice ? { choice, remember } : null);
    useSheetDropRequest.setState({ request: null });
  };
  return (
    <Popup open title={`Add ${request.name}`} onClose={() => answer(null)}>
      <div className="srd-drop">
        <p className="text-muted">What should the stat sheet become?</p>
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
          {request.srd && (
            <button type="button" className="srd-drop__choice" onClick={() => answer('library')}>
              <Icon name="bookmark" size={16} />
              <span>
                <strong>Save to the campaign library</strong>
                <span className="text-muted">
                  The sheet goes into the campaign library (unless it is there already) and is added here as a copy of
                  it.
                </span>
              </span>
            </button>
          )}
        </div>
        {request.srd && (
          <label className="srd-drop__remember">
            <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
            <span>Always do this (change it in Settings, Files)</span>
          </label>
        )}
      </div>
    </Popup>
  );
}
