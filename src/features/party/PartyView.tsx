import { useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { serializeDataFile } from '../../types/dataFile';
import { withMembers, type Party } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import type { SheetMode } from '../settings/settingsStore';
import { useCampaign } from '../campaign/campaignStore';
import { DRAG_TYPE } from '../campaign/actions';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { useLinkedSheets } from '../initiative/linkedSheets';
import { ResourceList } from '../initiative/ResourcePanel';
import { sheetResources, sheetWithResourceUsed } from '../initiative/resources';
import { useStatSheetFiles } from '../initiative/sheetFiles';
import { sheetSummary } from '../library/sheetLibrary';
import { RemoveButton } from '../stat-sheet/fields';
import { RestButtons } from '../stat-sheet/RestButtons';
import { useTimedNote } from '../stat-sheet/useTimedNote';
import { documentPanels, useWorkspace, type DocumentParams } from '../workspace/workspaceStore';
import { readDroppedSheets, restParty } from './partyFiles';
import '../../styles/stat-sheet.css';
import '../../styles/initiative.css';
import '../../styles/party.css';

/**
 * The view of a party file: its members' hit points, spell slots and resources, with group rests.
 * Stat sheets and parties dragged from the sidebar join the party. See docs/ui/Party View.md
 */
export interface PartyViewProps {
  path: string;
  party: Party;
  mode: SheetMode;
  writable: boolean;
  onChange: (next: Party) => void;
  /** Tile of this tab; member sheets open next to it. */
  groupId?: string;
}

function openSheet(path: string, groupId?: string) {
  const { api, openFile } = useWorkspace.getState();
  const open = documentPanels(api).some((p) => (p.params as unknown as DocumentParams).path === path);
  openFile(path, open || !groupId ? {} : { direction: 'right', referenceGroup: groupId });
}

const writeSheet = (path: string, sheet: StatSheet) => useDocuments.getState().setText(path, serializeDataFile(sheet));

export function PartyView({ path, party, mode, writable, onChange, groupId }: PartyViewProps) {
  const edit = writable && mode === 'edit';
  const live = writable;
  const sheets = useLinkedSheets(party.members);
  const valid = party.members.flatMap((p) => {
    const linked = sheets[p];
    return linked?.status === 'valid' ? [{ path: p, sheet: linked.sheet }] : [];
  });
  const [note, setNote] = useTimedNote();
  const [dropping, setDropping] = useState(false);

  const rest = (kind: 'short' | 'long') => {
    const { changed, message } = restParty(valid, kind);
    for (const c of changed) writeSheet(c.path, c.sheet);
    setNote(message);
  };

  const acceptsDrag = (e: DragEvent) => writable && e.dataTransfer.types.includes(DRAG_TYPE);
  const drop = async (dropped: string) => {
    const fs = useCampaign.getState().fs;
    if (!fs || !dropped || dropped === path) return;
    const result = await readDroppedSheets(fs, dropped);
    if (!result.ok) {
      useCampaign.getState().setError(result.error);
      return;
    }
    onChange(
      withMembers(
        party,
        result.sheets.map((s) => s.path),
      ),
    );
  };
  const move = (i: number, by: -1 | 1) => {
    const members = [...party.members];
    [members[i], members[i + by]] = [members[i + by], members[i]];
    onChange({ ...party, members });
  };

  const title = party.name.trim() || displayName(path);

  return (
    <div
      className={`party sheet sheet--${edit ? 'edit' : 'view'}${dropping ? ' party--drop' : ''}`}
      onDragOver={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'copy';
        setDropping(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        setDropping(false);
        void drop(e.dataTransfer.getData(DRAG_TYPE));
      }}
    >
      <header className="party__top">
        <div>
          <h2 className="sheet__name">{title}</h2>
          <p className="sheet__subtitle text-muted">
            {party.members.length === 1 ? '1 member' : `${party.members.length} members`}
          </p>
        </div>
        {live && valid.length > 0 && <RestButtons onRest={rest} label="Group rests" />}
      </header>
      {note && (
        <p className="sheet__rest-note text-muted" role="status">
          {note}
        </p>
      )}

      {party.members.length === 0 ? (
        <p className="text-muted party__empty">
          No members yet. Drag stat sheets or parties here from the sidebar
          {writable ? ', or add them in edit mode' : ''}.
        </p>
      ) : (
        <ul className="party__members">
          {party.members.map((memberPath, i) => {
            const linked = sheets[memberPath];
            const sheet = linked?.status === 'valid' ? linked.sheet : undefined;
            const name = sheet?.name.trim() || displayName(memberPath);
            const resources = sheet ? sheetResources(sheet) : [];
            const slots = resources.filter((r) => r.group === 'slot');
            const custom = resources.filter((r) => r.group === 'custom');
            const onResource = (key: string, used: number) =>
              sheet && writeSheet(memberPath, sheetWithResourceUsed(sheet, key, used));
            return (
              <li key={memberPath} className="card party__member" aria-label={name}>
                <header className="party__member-head">
                  <button
                    type="button"
                    className="text-button party__member-name"
                    title={`Open ${memberPath}`}
                    onClick={() => openSheet(memberPath, groupId)}
                  >
                    {name}
                  </button>
                  {edit && (
                    <span className="party__member-tools">
                      <button
                        type="button"
                        className="icon-button icon-button--small"
                        title="Move up"
                        disabled={i === 0}
                        onClick={() => move(i, -1)}
                      >
                        <Icon name="chevron-up" size={14} label={`Move ${name} up`} />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button--small"
                        title="Move down"
                        disabled={i === party.members.length - 1}
                        onClick={() => move(i, 1)}
                      >
                        <Icon name="chevron-down" size={14} label={`Move ${name} down`} />
                      </button>
                      <RemoveButton
                        label={`Remove ${name} from the party`}
                        onClick={() => onChange({ ...party, members: party.members.filter((m) => m !== memberPath) })}
                      />
                    </span>
                  )}
                </header>
                {linked?.status === 'loading' ? (
                  <p className="text-muted">Loading…</p>
                ) : !sheet ? (
                  <p className="sheet__error">Not found, or not a valid stat sheet.</p>
                ) : (
                  <>
                    <p className="text-muted party__summary">{sheetSummary(sheet)}</p>
                    <dl className="party__vitals">
                      <div>
                        <dt className="stat__label">HP</dt>
                        <dd>
                          {sheet.hitPoints.current} / {sheet.hitPoints.max}
                          {sheet.hitPoints.temp > 0 && <span className="text-muted"> +{sheet.hitPoints.temp}</span>}
                        </dd>
                      </div>
                      <div>
                        <dt className="stat__label">AC</dt>
                        <dd>{sheet.armorClass}</dd>
                      </div>
                      {sheet.concentration && (
                        <div>
                          <dt className="stat__label">Concentration</dt>
                          <dd>{sheet.concentration}</dd>
                        </div>
                      )}
                    </dl>
                    {slots.length > 0 && (
                      <ResourceList title="Spell slots" name={name} items={slots} live={live} onResource={onResource} />
                    )}
                    {custom.length > 0 && (
                      <ResourceList title="Resources" name={name} items={custom} live={live} onResource={onResource} />
                    )}
                    {resources.length === 0 && <p className="text-muted">No spell slots or resources.</p>}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {edit && <AddMember party={party} onChange={onChange} />}
    </div>
  );
}

/** Edit mode: pick a stat sheet of the campaign to add. */
function AddMember({ party, onChange }: { party: Party; onChange: (next: Party) => void }) {
  const files = useStatSheetFiles(true);
  const [selected, setSelected] = useState('');
  const choices = files?.filter((f) => !party.members.includes(f.path));
  return (
    <section className="card party__add" aria-label="Add members">
      <label className="sheet__inline">
        <span className="text-muted">Add stat sheet</span>
        <select
          className="text-input"
          value={selected}
          onChange={(e) => setSelected(e.target.value)}
          disabled={!choices || choices.length === 0}
        >
          <option value="">
            {!choices ? 'Looking for stat sheets…' : choices.length === 0 ? 'No more stat sheets' : 'Choose…'}
          </option>
          {choices?.map((f) => (
            <option key={f.path} value={f.path}>
              {f.sheet.name || displayName(f.path)} ({f.path})
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="secondary-button"
        disabled={!selected}
        onClick={() => {
          onChange(withMembers(party, [selected]));
          setSelected('');
        }}
      >
        <Icon name="plus" size={14} />
        Add
      </button>
    </section>
  );
}
