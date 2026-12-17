import { useState } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { Icon } from '../../icons/Icon';
import type { IconName } from '../../icons/icons';
import { srdDropChoices, srdEntryName, useSrdDropRequest, type SrdDropChoice } from './srdDrop';
import type { SrdEntry } from './SrdSearch';

const NOUN: Record<SrdEntry['kind'], string> = {
  features: 'feature',
  spells: 'spell',
  equipment: 'item',
  monsters: 'creature',
};

/** What each way of dropping does, per kind (the file of an item is an item file, of a creature a stat sheet). */
function describe(choice: SrdDropChoice, kind: SrdEntry['kind']): { icon: IconName; label: string; hint: string } {
  switch (choice) {
    case 'card':
      return {
        icon: 'plus',
        label: `Store in the file`,
        hint: `The ${NOUN[kind]} is stored in the file it is dropped on (a card index gets a card of its own).`,
      };
    case 'file':
      return {
        icon: 'file-plus',
        label: kind === 'monsters' ? 'Create a stat sheet file' : 'Create an item file',
        hint: `A new file next to the one it is dropped on holds the ${NOUN[kind]}; the entry links to it.`,
      };
    case 'library':
      return {
        icon: 'bookmark',
        label: 'Save to the campaign library and link',
        hint: `The ${NOUN[kind]} goes into the campaign library (unless it is there already) and the entry follows it.`,
      };
  }
}

/**
 * Popup that asks what an SRD entry dropped into a card index should become (see srdDrop.ts), with a switch that
 * makes the choice the default (the setting *Dragging SRD entries*). Mounted once in App.tsx.
 */
export function SrdDropDialog() {
  const request = useSrdDropRequest((s) => s.request);
  // Keyed by the request, so the switch starts off for every drop.
  return request ? (
    <DropPopup key={request.item === undefined ? '' : srdEntryName(request.item)} request={request} />
  ) : null;
}

function DropPopup({ request }: { request: NonNullable<ReturnType<typeof useSrdDropRequest.getState>['request']> }) {
  const [remember, setRemember] = useState(false);
  const { item } = request;
  const answer = (choice: SrdDropChoice | null) => {
    request.resolve(choice ? { choice, remember } : null);
    useSrdDropRequest.setState({ request: null });
  };
  return (
    <Popup open title={`Add ${srdEntryName(item)}`} onClose={() => answer(null)}>
      <div className="srd-drop">
        <p className="text-muted">What should the dropped {NOUN[item.kind]} become?</p>
        <div className="srd-drop__choices">
          {srdDropChoices(item.kind).map((choice) => {
            const d = describe(choice, item.kind);
            return (
              <button key={choice} type="button" className="srd-drop__choice" onClick={() => answer(choice)}>
                <Icon name={d.icon} size={16} />
                <span>
                  <strong>{d.label}</strong>
                  <span className="text-muted">{d.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
        <label className="srd-drop__remember">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          <span>Always do this (change it in Settings, Files)</span>
        </label>
      </div>
    </Popup>
  );
}
