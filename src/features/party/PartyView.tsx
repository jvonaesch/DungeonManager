import { useResolvedFeatures } from '../features/useFeatureLookup';
import { Reveal } from '../../app/dialogs/Reveal';
import { useResolvedSpells } from '../spell-list/useSpellLookup';
import type { Attack, EquipmentItem, Feature, Spell } from '../../types/statSheet';
import { useResolvedItems } from '../items/useItemLookup';
import { useEffect, useRef, useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import { serializeDataFile } from '../../types/dataFile';
import { memberSheets, type Party, type PartyMember } from '../../types/party';
import type { StatSheet } from '../../types/statSheet';
import type { SheetMode } from '../settings/settingsStore';
import { useCampaign } from '../campaign/campaignStore';
import { draggedPaths, DRAG_TYPE } from '../campaign/actions';
import { useNameField } from '../documents/namedFiles';
import { TitleField } from '../documents/TitleField';
import { dirname, displayName } from '../campaign/fs/paths';
import { NotesPanel } from '../stat-sheet/MarkdownNotes';
import { useDocuments } from '../documents/documentStore';
import { AddFold } from '../initiative/AddFold';
import { CombatantBar, barViewMenu, useBarPanel } from '../initiative/CombatantBar';
import { carriesDamage, damageKind, readDamageDrag, rollDamageAt } from '../initiative/damageDrag';
import { Avatar, CardEditToggle, HitPointsBlock, SheetNameButton, SheetSourceIcon } from '../initiative/CombatantParts';
import {
  isSynced,
  linkedSheetOf,
  liveValues,
  useLinkedSheets,
  writeItemQuantity,
  writeLiveValues,
  type LinkedSheet,
  type LiveValues,
} from '../initiative/linkedSheets';
import { effectRoundsAfter } from '../stat-sheet/effectRounds';
import { ResourcePanel } from '../initiative/ResourcePanel';
import { remainingForParticipant, spendForParticipant, spentForParticipant } from '../uses/useCode';
import { sheetWithResourceUsed, withResourceUsed } from '../initiative/resources';
import { useStatSheetFiles } from '../initiative/sheetFiles';
import { sheetSummary, useSheetLibrary } from '../library/sheetLibrary';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { AddSourceCard, type AddSource } from '../initiative/AddSourceCard';
import { chooseSrdSheetDrop } from '../library/sheetDrop';
import { useGameSystem } from '../../systems/campaignSystem';
import { NumberField, TextField } from '../stat-sheet/fields';
import { RestButtons } from '../stat-sheet/RestButtons';
import { ShortRestDialog } from '../stat-sheet/ShortRestDialog';
import { canSpendHitDice, type HitDiceSpent } from '../stat-sheet/hitDice';
import { useTimedNote } from '../stat-sheet/useTimedNote';
import { openInOtherTile, wantsBackgroundTab } from '../workspace/workspaceStore';
import { readDroppedFiles, type DroppedEntry } from './partyFiles';
import { layoutLinkMenu } from '../library/linkMenuLayout';
import { memberLinkParts, useSheetFileMatch } from './memberLinks';
import { dropZone, isAfter, isNoopDrop, type DropZone } from './dropZone';
import { useDropHighlight } from './useDropHighlight';
import {
  MEMBER_DRAG_TYPE,
  addMembers,
  membersFromTemplate,
  adHocMember,
  memberAsParticipant,
  memberFromSheet,
  moveMember,
  swapMembers,
  readMemberDrag,
  restMembers,
} from './partyMembers';
import { ConcentrationLine } from '../stat-sheet/ConcentrationLine';
import '../../styles/stat-sheet.css';
import '../../styles/initiative.css';
import '../../styles/party.css';

/**
 * The view of a party file: its members as cards with portrait, hit points, armor class, status effects, spells and
 * resources, with group rests. Stat sheets, parties and members of other parties dragged here join the party; members
 * can be dragged into initiatives and other parties, and onto each other to swap or between each other to move. See docs/ui/Party View.md
 */
const NO_SPELLS: Spell[] = [];
const NO_FEATURES: Feature[] = [];
const NO_ITEMS: EquipmentItem[] = [];
const NO_ATTACKS: Attack[] = [];

export interface PartyViewProps {
  path: string;
  party: Party;
  mode: SheetMode;
  writable: boolean;
  onChange: (next: Party) => void;
  /** Tile of this tab; member sheets open next to it. */
  groupId?: string;
}

const writeSheet = (path: string, sheet: StatSheet) => useDocuments.getState().setText(path, serializeDataFile(sheet));

/** The member being dragged right now (the drag data can't be read while dragging over), to tell moves that change nothing. */
let draggingMember: { party: string; id: string } | null = null;

const membersFrom = (entries: DroppedEntry[]): PartyMember[] =>
  entries.map((e) => (e.kind === 'sheet' ? memberFromSheet(e.path, e.sheet) : e.member));

export function PartyView({ path, party, mode, writable, onChange, groupId }: PartyViewProps) {
  const edit = writable && mode === 'edit';
  const live = writable;
  const sheets = useLinkedSheets(memberSheets(party));
  const [note, setNote] = useTimedNote();
  const [dropping, setDropping] = useDropHighlight();
  // SRD creatures arrive after the dialog (and a saved sheet file): add them to the latest party.
  const latest = useRef(party);
  useEffect(() => {
    latest.current = party;
  });

  const [choosingHitDice, setChoosingHitDice] = useState(false);
  const loadedSheets = () =>
    Object.fromEntries(Object.entries(sheets).map(([p, s]) => [p, s.status === 'valid' ? s.sheet : undefined]));
  /** Synced characters who are hurt and have hit dice left: the short rest offers to spend them. */
  const spenders = () => {
    const loaded = loadedSheets();
    return party.members.flatMap((m) => {
      const sheet = m.sync && m.statSheet ? loaded[m.statSheet] : undefined;
      return sheet && canSpendHitDice(sheet) ? [{ id: m.id, name: sheet.name.trim() || m.name, sheet }] : [];
    });
  };
  const { mechanics } = useGameSystem();
  const rest = (kind: 'short' | 'long', spent: Record<string, HitDiceSpent> = {}) => {
    const result = restMembers(party, loadedSheets(), kind, spent);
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
    const rounds = effectRoundsAfter(member.effectRounds, values);
    if (rounds !== member.effectRounds) patch.effectRounds = rounds;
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
  /**
   * A drop on the view adds what was dropped. A member of this party dropped on a card swaps places with it (middle)
   * or moves before / after it (edges, see dropZone.ts); dropped on the view outside the cards nothing happens.
   */
  const drop = async (data: DataTransfer, on?: { index: number; zone: DropZone }) => {
    const dragged = data.types.includes(MEMBER_DRAG_TYPE) ? readMemberDrag(data.getData(MEMBER_DRAG_TYPE)) : null;
    if (dragged) {
      if (dragged.party !== path) return onChange(addMembers(party, [dragged.member]));
      const onto = on ? party.members[on.index] : undefined;
      if (on && onto && on.zone === 'swap') return onChange(swapMembers(party, dragged.member.id, onto.id));
      const from = party.members.findIndex((m) => m.id === dragged.member.id);
      if (!on) return;
      const target = on.index + (isAfter(on.zone) ? 1 : 0);
      return onChange(moveMember(party, dragged.member.id, from >= 0 && from < target ? target - 1 : target));
    }
    const fs = useCampaign.getState().fs;
    if (!fs) return;
    const { entries, error } = await readDroppedFiles(fs, draggedPaths(data), path);
    if (error) useCampaign.getState().setError(error);
    if (entries.length) onChange(addMembers(party, membersFrom(entries)));
  };
  const onDragOver = (e: DragEvent) => {
    if (!acceptsDrag(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = e.dataTransfer.types.includes(MEMBER_DRAG_TYPE) ? 'move' : 'copy';
    // A member over a card shows that card's own frame (swap / before / after), never the view's on top of it.
    const onCard =
      e.dataTransfer.types.includes(MEMBER_DRAG_TYPE) &&
      e.target instanceof Element &&
      !!e.target.closest('.party__member');
    // One of its own members dragged over the view outside the cards stays where it is: no frame, no move.
    setDropping(!onCard && draggingMember?.party !== path);
  };

  /** A party just created from the toolbar starts with its name selected; the file follows the name. */
  const nameField = useNameField(path);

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
          {/* Click to rename; dragging the name drags the whole party, like its file in the sidebar (Party View.md#Into an initiative). */}
          <TitleField
            label="Party name"
            value={party.name}
            fallback={displayName(path)}
            editable={live}
            {...nameField}
            onChange={(name) => onChange({ ...party, name })}
            className="sheet__name sheet__name--drag"
            draggable
            title={
              live
                ? 'Click to rename, drag into an initiative or another party'
                : 'Drag into an initiative or another party'
            }
            onDragStart={(e) => {
              e.dataTransfer.setData(DRAG_TYPE, path);
              e.dataTransfer.effectAllowed = 'copy';
            }}
          />
          <p className="sheet__subtitle text-muted">
            {party.members.length === 1 ? '1 member' : `${party.members.length} members`}
          </p>
        </div>
        {live && party.members.length > 0 && (
          <RestButtons
            onRest={(kind) =>
              kind === 'short' && mechanics.hitDice && spenders().length > 0 ? setChoosingHitDice(true) : rest(kind)
            }
            label="Group rests"
          />
        )}
        {choosingHitDice && (
          <ShortRestDialog
            characters={spenders()}
            onClose={() => setChoosingHitDice(false)}
            onSpend={(id, spent) => {
              const path = party.members.find((m) => m.id === id)?.statSheet;
              if (path) writeSheet(path, spent);
            }}
            onRest={(results) => {
              setChoosingHitDice(false);
              rest('short', Object.fromEntries(results.map((r) => [r.id, r.spent])));
            }}
          />
        )}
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
              onDropMember={(data, zone) => void drop(data, { index: i, zone })}
              acceptsDrag={acceptsDrag}
              isNoopDrop={(zone) =>
                draggingMember?.party === path &&
                isNoopDrop(
                  party.members.findIndex((m) => m.id === draggingMember?.id),
                  i,
                  zone,
                )
              }
            />
          ))}
        </ul>
      )}

      {live && (
        <AddFold label="Add members" command="add-participants">
          {({ open, close }) => (
            <AddMember
              party={party}
              path={path}
              latest={() => latest.current}
              enabled={open}
              onChange={(next) => {
                onChange(next);
                close();
              }}
            />
          )}
        </AddFold>
      )}

      <NotesPanel
        path={path}
        value={party.notes}
        writable={writable}
        onChange={(notes) => onChange({ ...party, notes })}
      />
    </div>
  );
}

function MemberCard({
  member,
  index,
  count,
  partyPath,
  sheets,
  edit: tabEdit,
  live,
  groupId,
  onUpdate,
  onLive,
  onResource,
  onMove,
  onRemove,
  onDropMember,
  acceptsDrag,
  isNoopDrop,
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
  onDropMember: (data: DataTransfer, zone: DropZone) => void;
  acceptsDrag: (e: DragEvent) => boolean;
  /** Whether dropping the dragged member of this party in the zone would change nothing (no highlight then). */
  isNoopDrop: (zone: DropZone) => boolean;
}) {
  // The pencil puts just this card into edit mode while the tab is in view mode.
  const [editing, setEditing] = useState(false);
  const edit = tabEdit || (live && editing);
  const { mechanics } = useGameSystem();
  const [target, setTarget] = useDropHighlight<DropZone | 'damage' | 'heal'>();
  const p = memberAsParticipant(member);
  const linked = member.statSheet ? sheets[member.statSheet] : undefined;
  const sheet = linkedSheetOf(p, sheets);
  const synced = isSynced(p, sheets);
  const values = liveValues(p, sheets);
  const name = (synced && sheet?.name.trim()) || member.name;
  const armorClass = sheet ? sheet.armorClass : member.armorClass;
  // A concentration line while concentrating (it starts from the spell list in the button bar). Spell slots and
  // custom resources are in the resource panel behind the bolt.
  // Linked spells show the content of their spell list or library spell.
  const spells = useResolvedSpells(sheet?.spellcasting?.spells ?? NO_SPELLS);
  // Linked features show the content of their library feature or feature card.
  const features = useResolvedFeatures(sheet?.features ?? NO_FEATURES);
  const items = useResolvedItems(sheet?.equipment ?? NO_ITEMS);
  const [barPanel, setBarPanel] = useBarPanel();
  const attacks = sheet?.attacks ?? NO_ATTACKS;
  const library = useSaveToLibrary(sheet ?? ({ name } as StatSheet), useSheetLibrary);
  const sheetFile = useSheetFileMatch(member);

  return (
    <li
      className={`card party__member${target ? ` party__member--${target === 'swap' ? 'target' : `drop-${target}`}` : ''}`}
      aria-label={name}
      onContextMenu={(e) => {
        // The same options as the card's buttons (edit, move, remove) and, for a linked sheet, the library entries.
        if (e.defaultPrevented || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)
          return;
        const view = barViewMenu(
          {
            spells: spells.length > 0,
            features: features.length > 0,
            attacks: attacks.length > 0,
            items: items.length > 0,
            resources: true,
          },
          barPanel,
          setBarPanel,
        );
        const linkMenu = layoutLinkMenu({
          ...memberLinkParts(
            member,
            sheetFile,
            onUpdate,
            () => member.statSheet && openInOtherTile(member.statSheet, groupId, true),
          ),
          saves: sheet ? library.items : [],
        });
        if (!live && view.length === 0) return;
        e.preventDefault();
        openMenu(
          { x: e.clientX, y: e.clientY },
          !live
            ? view
            : [
                // The card index's layout: Edit, the link options (link to the stat sheet file with the member's name,
                // or the link's own submenu; save-to-library entries in the *Library* submenu), move, remove, then *View*.
                ...(tabEdit
                  ? []
                  : [
                      {
                        label: editing ? 'Done editing' : 'Edit',
                        icon: editing ? ('check' as const) : ('pencil' as const),
                        onSelect: () => setEditing(!editing),
                      },
                    ]),
                ...linkMenu,
                ...(tabEdit && !linkMenu.length ? [] : ['separator' as const]),
                { label: 'Move up', icon: 'chevron-up' as const, disabled: index === 0, onSelect: () => onMove(-1) },
                {
                  label: 'Move down',
                  icon: 'chevron-down' as const,
                  disabled: index === count - 1,
                  onSelect: () => onMove(1),
                },
                'separator' as const,
                { label: 'Remove from party', icon: 'trash' as const, danger: true, onSelect: onRemove },
                ...(view.length ? (['separator', ...view] as MenuEntry[]) : []),
              ],
          `${name} options`,
        );
      }}
      onDragOver={(e) => {
        if (carriesDamage(e)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setTarget(damageKind(e));
          return;
        }
        if (!acceptsDrag(e) || !e.dataTransfer.types.includes(MEMBER_DRAG_TYPE)) return;
        const zone = dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY);
        setTarget(isNoopDrop(zone) ? false : zone);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setTarget(false);
      }}
      onDrop={(e) => {
        setTarget(false);
        if (carriesDamage(e)) {
          e.preventDefault();
          e.stopPropagation();
          const drag = readDamageDrag(e.dataTransfer);
          // Damage applies to the live hit points (a linked sheet's, or the member's own).
          if (drag && live) rollDamageAt(drag, name, values.hp, (hp) => onLive({ hp }));
          return;
        }
        if (!acceptsDrag(e) || !e.dataTransfer.types.includes(MEMBER_DRAG_TYPE)) return;
        e.preventDefault();
        e.stopPropagation();
        const zone = dropZone(e.currentTarget.getBoundingClientRect(), e.clientX, e.clientY);
        if (!isNoopDrop(zone)) onDropMember(e.dataTransfer, zone);
      }}
    >
      <header
        className="party__member-head"
        draggable={live}
        title={live ? 'Drag to reorder, or into an initiative or another party' : undefined}
        onDragStart={(e) => {
          draggingMember = { party: partyPath, id: member.id };
          e.dataTransfer.setData(MEMBER_DRAG_TYPE, JSON.stringify({ party: partyPath, member: { ...member, name } }));
          e.dataTransfer.effectAllowed = 'copyMove';
        }}
        onDragEnd={() => (draggingMember = null)}
      >
        <Avatar name={name} sheet={sheet} />
        <div className="combatant__identity">
          <span className="combatant__name-row">
            {edit && !synced ? (
              <TextField
                label="Member name"
                value={member.name}
                editable
                onChange={(next) => onUpdate({ name: next })}
                className="combatant__name-input"
              />
            ) : member.statSheet && sheet ? (
              <SheetNameButton
                path={member.statSheet}
                onOpen={(e) => openInOtherTile(member.statSheet!, groupId, wantsBackgroundTab(e) ? 'background' : true)}
              >
                {name}
              </SheetNameButton>
            ) : (
              <span className="combatant__name">{name}</span>
            )}
            {linked?.status !== 'missing' && <SheetSourceIcon path={member.statSheet} synced={synced} />}
          </span>
          {member.statSheet && linked?.status === 'missing' && (
            <span className="combatant__meta text-muted">
              <span className="combatant__broken" title={member.statSheet}>
                <Icon name="alert" size={12} /> Sheet not found
              </span>
            </span>
          )}
        </div>
        {mechanics.armorClass && (
          <div className="combatant__frame combatant__ac" title="Armor Class">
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
        )}
        {live && !tabEdit && <CardEditToggle name={name} editing={editing} onToggle={() => setEditing(!editing)} />}
      </header>

      <Reveal show={!!(edit && member.statSheet)} block>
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
      </Reveal>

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
            onChange={(hp) => onLive({ hp })}
          />
          <CombatantBar
            name={name}
            live={live}
            statusEffects={values.statusEffects}
            onStatusEffects={(statusEffects) => onLive({ statusEffects })}
            effectRounds={values.effectRounds}
            onEffectRounds={(effectRounds) => onLive({ effectRounds })}
            spells={spells}
            features={features}
            items={items}
            attacks={attacks}
            onItemQuantity={
              member.statSheet && sheet
                ? (i, quantity) => writeItemQuantity(member.statSheet!, sheet, i, quantity)
                : undefined
            }
            panel={barPanel}
            onPanel={setBarPanel}
            concentration={values.concentration}
            onConcentrate={(concentration) => onLive({ concentration })}
            onRemove={live ? onRemove : undefined}
            removeLabel={`Remove ${name} from the party`}
            onUse={
              live
                ? {
                    spend: (use) =>
                      spendForParticipant(
                        { ...p, name },
                        sheet,
                        use,
                        (patch) => onUpdate(patch as Partial<PartyMember>),
                        onResource,
                      ),
                    spent: (use) => spentForParticipant({ ...p, name }, sheet, use),
                    remaining: (use) => remainingForParticipant({ ...p, name }, sheet, use),
                  }
                : undefined
            }
            resources={
              <ResourcePanel
                participant={{ ...p, name }}
                sheet={sheet}
                live={live}
                edit={edit}
                onUpdate={(patch) => onUpdate(patch as Partial<PartyMember>)}
                onResource={onResource}
              />
            }
          />
          {values.concentration && (
            <ConcentrationLine
              name={name}
              concentration={values.concentration}
              live={live}
              onEnd={() => onLive({ concentration: null })}
            />
          )}
        </>
      )}
    </li>
  );
}

/** The card behind the *Add members* plus button: the shared add card (from library, from file, ad hoc). */
function AddMember({
  party,
  path,
  latest,
  enabled,
  onChange,
}: {
  party: Party;
  path: string;
  /** The current party, for members added after an await (SRD creatures saved as a sheet first). */
  latest: () => Party;
  enabled: boolean;
  onChange: (next: Party) => void;
}) {
  const files = useStatSheetFiles(enabled);
  const synced = new Set(party.members.flatMap((m) => (m.sync && m.statSheet ? [m.statSheet] : [])));

  /**
   * Library entries are added as copies, campaign files are linked, and SRD creatures follow the setting *Dragging
   * SRD entries into files* (a stat sheet file next to the party, or copies). Characters are added once.
   */
  const add = async (source: AddSource, n: number) => {
    if (source.kind === 'adhoc')
      return onChange(
        addMembers(
          latest(),
          Array.from({ length: n }, () => adHocMember(source.name)),
        ),
      );
    let sheet: StatSheet;
    let sheetPath: string | undefined;
    if (source.kind === 'file') {
      const file = files?.find((f) => f.path === source.path);
      if (!file) return useCampaign.getState().setError(`${source.path} is not a stat sheet of this campaign.`);
      sheet = file.sheet;
      sheetPath = file.path;
    } else {
      sheet = source.sheet;
      if (source.origin.from === 'file') sheetPath = source.origin.path;
      if (source.origin.from === 'srd') {
        const choice = await chooseSrdSheetDrop([sheet]);
        if (!choice) return;
        // The sheet goes next to the party file; the members use it for portrait, AC and resources.
        if (choice === 'file') {
          sheetPath = (await useCampaign.getState().createFileWith(dirname(path), sheet.name, sheet)) ?? undefined;
          if (!sheetPath) return;
        }
      }
    }
    const linked = sheetPath;
    onChange(
      addMembers(
        latest(),
        linked
          ? Array.from({ length: sheet.kind === 'character' ? 1 : n }, () => memberFromSheet(linked, sheet))
          : membersFromTemplate(sheet, n),
      ),
    );
  };

  return (
    <AddSourceCard
      title="Add members"
      files={
        files
          ?.filter((f) => !synced.has(f.path))
          .map((f) => ({ path: f.path, label: f.sheet.name || displayName(f.path) })) ?? null
      }
      hints={{
        library:
          'Saved stat sheets are added as unlinked copies. SRD creatures become a stat sheet file or copies, as set under Settings → Files (Dragging SRD entries).',
        file: 'Characters stay synced with their stat sheet; creatures are copies that use it for portrait, armor class and resources.',
        adhoc: 'Just a name, without a sheet: 10 HP; armor class is set in edit mode.',
      }}
      onAdd={add}
    />
  );
}
