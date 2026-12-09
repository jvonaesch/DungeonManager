import { useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { serializeDataFile } from '../../types/dataFile';
import { memberSheets, type Party, type PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import type { SheetMode } from '../settings/settingsStore';
import { useCampaign } from '../campaign/campaignStore';
import { DRAG_TYPE } from '../campaign/actions';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { AddFold } from '../initiative/AddFold';
import { Avatar, HitPointsBlock } from '../initiative/CombatantParts';
import {
  isSynced,
  linkedSheetOf,
  liveValues,
  useLinkedSheets,
  writeLiveValues,
  type LinkedSheet,
  type LiveValues,
} from '../initiative/linkedSheets';
import { ResourceList } from '../initiative/ResourcePanel';
import { participantResources, sheetWithResourceUsed, withResourceUsed } from '../initiative/resources';
import { useStatSheetFiles } from '../initiative/sheetFiles';
import { sheetSummary } from '../library/sheetLibrary';
import { NumberField, RemoveButton, TagList, TextField } from '../stat-sheet/fields';
import { RestButtons } from '../stat-sheet/RestButtons';
import { useTimedNote } from '../stat-sheet/useTimedNote';
import { useWorkspace } from '../workspace/workspaceStore';
import { readDroppedSheets, type DroppedEntry } from './partyFiles';
import { SpellListButton } from './SpellListButton';
import { useDropHighlight } from './useDropHighlight';
import {
  MEMBER_DRAG_TYPE,
  addMembers,
  adHocMember,
  memberAsParticipant,
  memberFromSheet,
  moveMember,
  readMemberDrag,
  restMembers,
} from './partyMembers';
import '../../styles/stat-sheet.css';
import '../../styles/initiative.css';
import '../../styles/party.css';

/**
 * The view of a party file: its members as cards with portrait, hit points, armor class, status effects, spells and
 * resources, with group rests. Stat sheets, parties and members of other parties dragged here join the party; members
 * can be dragged into initiatives and other parties, and dragged onto each other to reorder. See docs/ui/Party View.md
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

/**
 * Opens a member's sheet as a tab without creating a tile: in another tile when there is one (the most recently
 * added), otherwise next to the party's tab. An already open sheet is just focused.
 */
function openSheet(path: string, groupId?: string) {
  const { api, openFile } = useWorkspace.getState();
  const other = api?.groups.filter((g) => g.id !== groupId).at(-1);
  openFile(path, { referenceGroup: other?.id ?? groupId });
}

const writeSheet = (path: string, sheet: StatSheet) => useDocuments.getState().setText(path, serializeDataFile(sheet));

const membersFrom = (entries: DroppedEntry[]): PartyMember[] =>
  entries.map((e) => (e.kind === 'sheet' ? memberFromSheet(e.path, e.sheet) : e.member));

export function PartyView({ path, party, mode, writable, onChange, groupId }: PartyViewProps) {
  const edit = writable && mode === 'edit';
  const live = writable;
  const sheets = useLinkedSheets(memberSheets(party));
  const [note, setNote] = useTimedNote();
  const [dropping, setDropping] = useDropHighlight();

  const rest = (kind: 'short' | 'long') => {
    const loaded = Object.fromEntries(
      Object.entries(sheets).map(([p, s]) => [p, s.status === 'valid' ? s.sheet : undefined]),
    );
    const result = restMembers(party, loaded, kind);
    for (const c of result.sheets) writeSheet(c.path, c.sheet);
    if (result.party !== party) onChange(result.party);
    setNote(result.message);
  };

  const update = (id: string, patch: Partial<PartyMember>) =>
    onChange({ ...party, members: party.members.map((m) => (m.id === id ? { ...m, ...patch } : m)) });
  /** HP, status effects and concentration: on the sheet for synced members, on the member otherwise. */
  const setLive = (member: PartyMember, values: Partial<LiveValues>) => {
    const p = memberAsParticipant(member);
    const sheet = linkedSheetOf(p, sheets);
    if (isSynced(p, sheets) && sheet && member.statSheet) return writeLiveValues(member.statSheet, sheet, values);
    const patch: Partial<PartyMember> = {};
    if (values.hp) patch.hp = values.hp;
    if (values.statusEffects) patch.statusEffects = values.statusEffects;
    if (values.concentration !== undefined) patch.concentration = values.concentration;
    update(member.id, patch);
  };
  const setResource = (member: PartyMember, key: string, used: number) => {
    const p = memberAsParticipant(member);
    const sheet = linkedSheetOf(p, sheets);
    if (member.sync && sheet && member.statSheet) writeSheet(member.statSheet, sheetWithResourceUsed(sheet, key, used));
    else update(member.id, { resourcesUsed: withResourceUsed(member, key, used) });
  };

  const acceptsDrag = (e: DragEvent) =>
    writable && (e.dataTransfer.types.includes(DRAG_TYPE) || e.dataTransfer.types.includes(MEMBER_DRAG_TYPE));
  /** A drop on the view adds what was dropped; a member of this party dropped on a card moves before that card. */
  const drop = async (data: DataTransfer, before?: number) => {
    const dragged = data.types.includes(MEMBER_DRAG_TYPE) ? readMemberDrag(data.getData(MEMBER_DRAG_TYPE)) : null;
    if (dragged) {
      if (dragged.party !== path) return onChange(addMembers(party, [dragged.member]));
      const from = party.members.findIndex((m) => m.id === dragged.member.id);
      const target = before ?? party.members.length;
      return onChange(moveMember(party, dragged.member.id, from >= 0 && from < target ? target - 1 : target));
    }
    const dropped = data.getData(DRAG_TYPE);
    const fs = useCampaign.getState().fs;
    if (!fs || !dropped || dropped === path) return;
    const result = await readDroppedSheets(fs, dropped);
    if (!result.ok) {
      useCampaign.getState().setError(result.error);
      return;
    }
    onChange(addMembers(party, membersFrom(result.entries)));
  };
  const onDragOver = (e: DragEvent) => {
    if (!acceptsDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = e.dataTransfer.types.includes(MEMBER_DRAG_TYPE) ? 'move' : 'copy';
    setDropping(true);
  };

  const title = party.name.trim() || displayName(path);

  return (
    <div
      className={`party sheet sheet--${edit ? 'edit' : 'view'}${dropping ? ' party--drop' : ''}`}
      onDragOver={onDragOver}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false);
      }}
      onDrop={(e) => {
        if (!acceptsDrag(e)) return;
        e.preventDefault();
        setDropping(false);
        void drop(e.dataTransfer);
      }}
    >
      <header className="party__top">
        <div>
          {edit ? (
            <TextField
              label="Party name"
              value={party.name}
              editable
              onChange={(name) => onChange({ ...party, name })}
              className="sheet__name-input"
            />
          ) : (
            <h2 className="sheet__name">{title}</h2>
          )}
          <p className="sheet__subtitle text-muted">
            {party.members.length === 1 ? '1 member' : `${party.members.length} members`}
          </p>
        </div>
        {live && party.members.length > 0 && <RestButtons onRest={rest} label="Group rests" />}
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
          {party.members.map((member, i) => (
            <MemberCard
              key={member.id}
              member={member}
              index={i}
              count={party.members.length}
              partyPath={path}
              sheets={sheets}
              edit={edit}
              live={live}
              groupId={groupId}
              onUpdate={(patch) => update(member.id, patch)}
              onLive={(values) => setLive(member, values)}
              onResource={(key, used) => setResource(member, key, used)}
              onMove={(by) => onChange(moveMember(party, member.id, i + by))}
              onRemove={() => onChange({ ...party, members: party.members.filter((m) => m.id !== member.id) })}
              onDropBefore={(data) => void drop(data, i)}
              acceptsDrag={acceptsDrag}
            />
          ))}
        </ul>
      )}

      {live && (
        <AddFold label="Add members">
          {({ open, close }) => (
            <AddMember
              party={party}
              enabled={open}
              onChange={(next) => {
                onChange(next);
                close();
              }}
            />
          )}
        </AddFold>
      )}
    </div>
  );
}

function MemberCard({
  member,
  index,
  count,
  partyPath,
  sheets,
  edit,
  live,
  groupId,
  onUpdate,
  onLive,
  onResource,
  onMove,
  onRemove,
  onDropBefore,
  acceptsDrag,
}: {
  member: PartyMember;
  index: number;
  count: number;
  partyPath: string;
  sheets: Record<string, LinkedSheet>;
  edit: boolean;
  live: boolean;
  groupId?: string;
  onUpdate: (patch: Partial<PartyMember>) => void;
  onLive: (values: Partial<LiveValues>) => void;
  onResource: (key: string, used: number) => void;
  onMove: (by: -1 | 1) => void;
  onRemove: () => void;
  onDropBefore: (data: DataTransfer) => void;
  acceptsDrag: (e: DragEvent) => boolean;
}) {
  const [target, setTarget] = useDropHighlight();
  const p = memberAsParticipant(member);
  const linked = member.statSheet ? sheets[member.statSheet] : undefined;
  const sheet = linkedSheetOf(p, sheets);
  const synced = isSynced(p, sheets);
  const values = liveValues(p, sheets);
  const name = (synced && sheet?.name.trim()) || member.name;
  const resources = participantResources(p, sheet);
  const slots = resources.filter((r) => r.group === 'slot');
  const custom = resources.filter((r) => r.group === 'custom');
  const armorClass = sheet ? sheet.armorClass : member.armorClass;
  // Spells: concentration, the spell list and the slots; nothing for members without spells (unless concentrating).
  const spells = sheet?.spellcasting?.spells ?? [];
  const casts = slots.length > 0 || spells.length > 0 || !!values.concentration;

  return (
    <li
      className={`card party__member${target ? ' party__member--target' : ''}`}
      aria-label={name}
      onDragOver={(e) => {
        if (!acceptsDrag(e) || !e.dataTransfer.types.includes(MEMBER_DRAG_TYPE)) return;
        setTarget(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(false);
      }}
      onDrop={(e) => {
        setTarget(false);
        if (!acceptsDrag(e) || !e.dataTransfer.types.includes(MEMBER_DRAG_TYPE)) return;
        e.preventDefault();
        e.stopPropagation();
        onDropBefore(e.dataTransfer);
      }}
    >
      <header
        className="party__member-head"
        draggable={live}
        title={live ? 'Drag to reorder, or into an initiative or another party' : undefined}
        onDragStart={(e) => {
          e.dataTransfer.setData(MEMBER_DRAG_TYPE, JSON.stringify({ party: partyPath, member: { ...member, name } }));
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
      >
        <Avatar name={name} sheet={sheet} />
        <div className="combatant__identity">
          {edit && !synced ? (
            <TextField
              label="Member name"
              value={member.name}
              editable
              onChange={(next) => onUpdate({ name: next })}
              className="combatant__name-input"
            />
          ) : member.statSheet && sheet ? (
            <button
              type="button"
              className="combatant__name combatant__name--link"
              title={`Open ${displayName(member.statSheet)}`}
              onClick={() => openSheet(member.statSheet!, groupId)}
            >
              {name}
            </button>
          ) : (
            <span className="combatant__name">{name}</span>
          )}
          <span className="combatant__meta text-muted">
            {member.statSheet ? (
              linked?.status === 'missing' ? (
                <span className="combatant__broken" title={member.statSheet}>
                  <Icon name="alert" size={12} /> Sheet not found
                </span>
              ) : (
                <span title={member.statSheet}>
                  <Icon name="link" size={12} /> {synced ? 'Synced with sheet' : 'From sheet'}
                </span>
              )
            ) : (
              'Ad hoc'
            )}
          </span>
        </div>
        <div className="combatant__ac" title="Armor Class">
          <Icon name="shield" size={14} label="Armor Class" />
          {edit && !sheet ? (
            <NumberField
              label={`${name} armor class`}
              value={member.armorClass ?? 10}
              min={0}
              max={99}
              editable
              onChange={(next) => onUpdate({ armorClass: next })}
            />
          ) : (
            <span className="num-value">{armorClass ?? '—'}</span>
          )}
        </div>
        {live && (
          <span className="party__member-tools">
            {edit && (
              <>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  title="Move up"
                  disabled={index === 0}
                  onClick={() => onMove(-1)}
                >
                  <Icon name="chevron-up" size={14} label={`Move ${name} up`} />
                </button>
                <button
                  type="button"
                  className="icon-button icon-button--small"
                  title="Move down"
                  disabled={index === count - 1}
                  onClick={() => onMove(1)}
                >
                  <Icon name="chevron-down" size={14} label={`Move ${name} down`} />
                </button>
              </>
            )}
            <RemoveButton label={`Remove ${name} from the party`} onClick={onRemove} />
          </span>
        )}
      </header>

      {edit && member.statSheet && (
        <span className="combatant__link-edit">
          <label className="check-label">
            <input
              type="checkbox"
              checked={!!member.sync}
              onChange={(e) =>
                onUpdate(
                  e.target.checked && sheet
                    ? {
                        sync: true,
                        hp: { ...sheet.hitPoints },
                        statusEffects: [...sheet.statusEffects],
                        concentration: sheet.concentration,
                      }
                    : { sync: false, name },
                )
              }
            />
            Sync HP and conditions
          </label>
          <button
            type="button"
            className="text-button"
            onClick={() =>
              onUpdate({ statSheet: undefined, sync: undefined, name, armorClass: armorClass ?? undefined })
            }
          >
            Unlink
          </button>
        </span>
      )}

      {linked?.status === 'loading' ? (
        <p className="text-muted">Loading…</p>
      ) : (
        <>
          {sheet && <p className="text-muted party__summary">{sheetSummary(sheet)}</p>}
          <HitPointsBlock
            name={name}
            hp={values.hp}
            live={live}
            maxEditable={edit && !synced}
            adjust={false}
            onChange={(hp) => onLive({ hp })}
          />
          {(live || values.statusEffects.length > 0) && (
            <TagList
              label={`${name} status effects`}
              items={values.statusEffects}
              editable={live}
              placeholder="Add a status effect…"
              empty="No status effects"
              onChange={(statusEffects) => onLive({ statusEffects })}
            />
          )}
          {casts && (
            <section className="party__spells" aria-label={`${name} spells`}>
              <div className="party__spells-head">
                <h4 className="sheet__subhead">Spells</h4>
                {spells.length > 0 && (
                  <SpellListButton
                    name={name}
                    spells={spells}
                    concentration={values.concentration}
                    live={live}
                    onConcentrate={(concentration) => onLive({ concentration })}
                  />
                )}
              </div>
              <span className="concentration">
                <span className="text-muted">Concentration</span>
                {live ? (
                  <>
                    <input
                      className="text-input"
                      aria-label={`${name} concentrating on`}
                      placeholder="None"
                      value={values.concentration ?? ''}
                      onChange={(e) => onLive({ concentration: e.target.value || null })}
                    />
                    {values.concentration && (
                      <button type="button" className="text-button" onClick={() => onLive({ concentration: null })}>
                        End
                      </button>
                    )}
                  </>
                ) : (
                  <span className={values.concentration ? '' : 'text-muted'}>{values.concentration ?? 'None'}</span>
                )}
              </span>
              {slots.length > 0 && (
                <ResourceList
                  title="Spell slots"
                  hideTitle
                  name={name}
                  items={slots}
                  live={live}
                  onResource={onResource}
                />
              )}
            </section>
          )}
          {custom.length > 0 && (
            <ResourceList title="Resources" name={name} items={custom} live={live} onResource={onResource} />
          )}
        </>
      )}
    </li>
  );
}

/** The card behind the *Add members* plus button: a stat sheet of the campaign, or an ad-hoc member by name. */
function AddMember({ party, enabled, onChange }: { party: Party; enabled: boolean; onChange: (next: Party) => void }) {
  const files = useStatSheetFiles(enabled);
  const [selected, setSelected] = useState('');
  const [adHoc, setAdHoc] = useState('');
  const synced = new Set(party.members.flatMap((m) => (m.sync && m.statSheet ? [m.statSheet] : [])));
  const choices = files?.filter((f) => !synced.has(f.path));
  const addAdHoc = () => {
    if (!adHoc.trim()) return;
    onChange(addMembers(party, [adHocMember(adHoc)]));
    setAdHoc('');
  };
  return (
    <section className="card party__add" aria-label="Add members">
      <h3 className="card__title">Add members</h3>
      <span className="party__add-row">
        <label className="sheet__inline">
          <span className="text-muted">From stat sheet</span>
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
            const file = files?.find((f) => f.path === selected);
            if (file) onChange(addMembers(party, [memberFromSheet(file.path, file.sheet)]));
            setSelected('');
          }}
        >
          <Icon name="plus" size={14} />
          Add
        </button>
      </span>
      <span className="party__add-row">
        <label className="sheet__inline">
          <span className="text-muted">Ad hoc</span>
          <input
            className="text-input"
            placeholder="Name"
            value={adHoc}
            onChange={(e) => setAdHoc(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && addAdHoc()}
          />
        </label>
        <button type="button" className="secondary-button" disabled={!adHoc.trim()} onClick={addAdHoc}>
          <Icon name="plus" size={14} />
          Add ad hoc
        </button>
      </span>
    </section>
  );
}
