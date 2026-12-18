import { useResolvedFeatures } from '../features/useFeatureLookup';
import { useResolvedSpells } from '../spell-list/useSpellLookup';
import type { Attack, EquipmentItem, Feature, Spell } from '../../types/statSheet';
import { useResolvedItems } from '../items/useItemLookup';
import { Fragment, useEffect, useRef, useState, type DragEvent } from 'react';
import { Icon } from '../../icons/Icon';
import type { Initiative, Participant } from '../../types/initiative';
import type { StatSheet } from '../../types/statSheet';
import { d20, roll } from '../dice/dice';
import { useRoller } from '../dice/rollerStore';
import { formatModifier } from '../stat-sheet/abilities';
import { DeathSavesTrack, NumberField, Rollable, TextField } from '../stat-sheet/fields';
import { confirm } from '../../app/dialogs/confirmStore';
import { useSettings, type SheetMode } from '../settings/settingsStore';
import { dirname, displayName } from '../campaign/fs/paths';
import { NotesPanel } from '../stat-sheet/MarkdownNotes';
import { openSrdCreatures } from '../srd/creaturePicker';
import { useGameSystem, useSrdAvailable } from '../../systems/campaignSystem';
import { openInOtherTile } from '../workspace/workspaceStore';
import { asksTab } from '../text/linkActions';
import { checkAfterDamage, savePassed, type ConcentrationCheck, type SaveCheck } from './concentration';
import {
  deathSaveOutcome,
  deathSavesAfterDamage,
  deathSavesAfterHpChange,
  deathSavesAfterRoll,
  isDead,
  isStable,
  justDied,
  NO_DEATH_SAVES,
} from './deathSaves';
import type { DeathSaves } from '../../types/statSheet';
import { draggedPaths, DRAG_TYPE } from '../campaign/actions';
import { useCampaign } from '../campaign/campaignStore';
import { serializeDataFile } from '../../types/dataFile';
import {
  concentrationBonus,
  passLinkedRounds,
  writeItemQuantity,
  writeSheets,
  hasDeathSaves,
  isSynced,
  linkedSheetOf,
  liveValues,
  rollBonus,
  useLinkedSheets,
  writeLiveValues,
  type LinkedSheet,
  type LiveValues,
} from './linkedSheets';
import { effectRoundsAfter } from '../stat-sheet/effectRounds';
import { useCampaignFiles } from './sheetFiles';
import { addDroppedEntries } from './droppedEntries';
import { withShortcut } from '../documents/viewShortcuts';
import { TitleField } from '../documents/TitleField';
import { readDroppedFiles, readDroppedSheets, type DroppedEntry } from '../party/partyFiles';
import { MEMBER_DRAG_TYPE, memberAsParticipant, readMemberDrag } from '../party/partyMembers';
import { openSheetLibrary } from '../library/libraryPicker';
import { openMenu } from '../../app/menu/menuStore';
import { CombatantBar, barViewMenu, useBarPanel } from './CombatantBar';
import { ResourcePanel } from './ResourcePanel';
import { remainingForParticipant, spendForParticipant, spentForParticipant } from '../uses/useCode';
import { AddFold } from './AddFold';
import { StrikeTools } from './StrikeTools';
import { hitPointsAfter, type StrikeKind } from './strike';
import { carriesDamage, damageKind, readDamageDrag, rollDamageAt, type DamageDrag } from './damageDrag';
import { Avatar, CardEditToggle, HitPointsBlock, SheetSourceIcon } from './CombatantParts';
import { sheetWithResourceUsed, sheetWithTurnStarted, startTurn, withResourceUsed } from './resources';
import { useDocuments } from '../documents/documentStore';
import {
  activeParticipant,
  adHocParticipant,
  addParticipants,
  hasPreviousTurn,
  isDown,
  isSorted,
  moveParticipant,
  dropParticipant,
  nextTurn,
  participantsFromSheet,
  participantsFromTemplate,
  previousTurn,
  removeParticipant,
  resetEncounter,
  sortTurnOrder,
  noInitiativeStart,
  setInitiative,
  turnIndex,
  updateParticipant,
} from './turnOrder';
import { scrollIntoTop } from './scrollIntoTop';
import { useNameField } from '../documents/namedFiles';
import { useDropHighlight } from '../party/useDropHighlight';
import { PARTICIPANT_DRAG_TYPE, rowDropPlace } from './rowDrop';

function readParticipantDrag(data: DataTransfer): { initiative: string; id: string } | null {
  try {
    const parsed = JSON.parse(data.getData(PARTICIPANT_DRAG_TYPE)) as { initiative?: unknown; id?: unknown };
    return typeof parsed.initiative === 'string' && typeof parsed.id === 'string'
      ? { initiative: parsed.initiative, id: parsed.id }
      : null;
  } catch {
    return null;
  }
}
import { ConcentrationLine } from '../stat-sheet/ConcentrationLine';
import '../../styles/stat-sheet.css';
import '../../styles/initiative.css';

/**
 * Initiative view: encounter bar with round and turn controls, then one row per participant in turn order.
 * Edit mode changes the line-up; view mode only live play values. See docs/ui/Initiative View.md
 */
const NO_SPELLS: Spell[] = [];
const NO_FEATURES: Feature[] = [];
const NO_ITEMS: EquipmentItem[] = [];
const NO_ATTACKS: Attack[] = [];

export interface InitiativeViewProps {
  /** Path of the initiative file; SRD creatures can be saved as stat sheets next to it. */
  path?: string;
  initiative: Initiative;
  mode: SheetMode;
  /** False for read-only campaigns: nothing can be changed. */
  writable: boolean;
  onChange: (next: Initiative) => void;
  /** Tile of this tab; linked stat sheets open next to it. */
  groupId?: string;
}

const DEATH_SAVE_TARGET = 'Death save: 10 or higher succeeds';

/** Death save failures from damage at 0 HP, proposed by the "Hint" setting until marked. */
interface DamageFail {
  /** Death saves once marked. */
  saves: DeathSaves;
  /** Death saves before the first of the hits. */
  from: DeathSaves;
  damage: number;
  /** The hit that dropped them to 0 HP left at least their maximum HP over. */
  massive: boolean;
}

/** Opens a linked sheet in another tile (or this one), never in a new tile; the tab setting decides new tab or replace. */
function openSheet(
  path: string,
  groupId: string | undefined,
  e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean },
) {
  openInOtherTile(path, groupId, asksTab(e));
}

export function InitiativeView({ path, initiative, mode, writable, onChange, groupId }: InitiativeViewProps) {
  const edit = writable && mode === 'edit';
  /** Live play values (HP, conditions, initiative, turn and round) stay editable in view mode. */
  const live = writable;
  const sheets = useLinkedSheets(initiative.participants.flatMap((p) => (p.statSheet ? [p.statSheet] : [])));
  const { participants } = initiative;
  /** Index of the active participant, -1 while nobody has initiative (those without never get a turn). */
  const current = turnIndex(initiative);
  /** Participants without initiative (they can sit anywhere); the block at the end gets the separator. */
  const unrolled = participants.filter((p) => p.initiative === null);
  const blockStart = noInitiativeStart(participants);

  // Rolls from the dice popup arrive later (after the shuffle, or on a reroll): apply them to the latest file.
  const latest = useRef(initiative);
  const latestSheets = useRef(sheets);
  useEffect(() => {
    latest.current = initiative;
    latestSheets.current = sheets;
  });
  const update = (id: string, patch: Partial<Participant>) => onChange(updateParticipant(latest.current, id, patch));
  const setRolled = (id: string, total: number) => onChange(setInitiative(latest.current, id, total));

  // The campaign's game system: D&D has concentration, death saves, AC and rolled initiative; others may not.
  const { mechanics } = useGameSystem();
  // Concentration saves caused by damage, by participant id (not saved in the file).
  const concentrationSetting = useSettings((s) => s.concentrationPrompt);
  const prompt = mechanics.concentration ? concentrationSetting : 'off';
  const [checks, setChecks] = useState<Record<string, ConcentrationCheck>>({});
  const setCheck = (id: string, check: ConcentrationCheck | null) =>
    setChecks((all) => {
      const rest = { ...all };
      delete rest[id];
      return check ? { ...rest, [id]: check } : rest;
    });
  const setSaveResult = (id: string, result: number) =>
    setChecks((all) => (all[id]?.kind === 'save' ? { ...all, [id]: { ...all[id], result } } : all));
  /** Setting "Popup": opens the dice roller with the save right away; its total becomes the check's result. */
  const rollSave = (p: Participant, check: SaveCheck) =>
    useRoller.getState().openRoller(
      d20(concentrationBonus(p, sheets)),
      `${p.name} · Concentration save`,
      Object.assign((total: number) => setSaveResult(p.id, total), { target: `Concentration save, DC ${check.dc}` }),
    );

  /** Ends concentration once the downed-participant popup is confirmed (later, so it reads the latest values). */
  const endConcentration = (id: string) => {
    const p = latest.current.participants.find((x) => x.id === id);
    if (!p) return;
    const sheet = p.sync ? linkedSheetOf(p, latestSheets.current) : undefined;
    if (sheet && p.statSheet) writeLiveValues(p.statSheet, sheet, { concentration: null });
    onChange(updateParticipant(latest.current, id, { concentration: null }));
    setCheck(id, null);
  };
  /** Setting "Popup" for a downed or dead participant who is still concentrating: asks to end it. */
  const askToEndConcentration = (p: Participant, concentration: string, dead: boolean) =>
    void confirm({
      title: `${p.name} is ${dead ? 'dead' : 'down'}`,
      message: `${p.name} is still concentrating on ${concentration}. End concentration?`,
      confirmLabel: 'End concentration',
    }).then((ok) => ok && endConcentration(p.id));

  // Death saves: the roll on a dying character's turn and failures from damage at 0 HP (Settings).
  const deathSetting = useSettings((s) => s.deathSavePrompt);
  const deathPrompt = mechanics.deathSaves ? deathSetting : 'off';
  const columns = useSettings((s) => s.initiativeColumns);
  // Setting "Hint": failures from damage wait on the row until marked (not saved in the file).
  const [damageFails, setDamageFails] = useState<Record<string, DamageFail>>({});
  const setDamageFail = (id: string, fail: DamageFail | null) =>
    setDamageFails((all) => {
      const rest = { ...all };
      delete rest[id];
      return fail ? { ...rest, [id]: fail } : rest;
    });

  /**
   * Changes live values; synced participants write them to their stat sheet as well as to the file copy.
   * `damage` is the amount from the Damage button, for death saves at 0 HP (typed HP have none).
   * Reads the latest file and sheets, so it also works for dice results that arrive later.
   */
  const setLive = (participant: Participant, change: Partial<LiveValues>, damage?: number) => {
    const p = latest.current.participants.find((x) => x.id === participant.id) ?? participant;
    const sheets = latestSheets.current;
    const before = liveValues(p, sheets);
    const values = { ...change };
    // Damage at 0 HP fails death saves; massive damage kills outright. "Popup" marks them right away,
    // "Hint" proposes them on the row (several hits add up), "Off" leaves them to the DM.
    if (damage && !values.deathSaves && deathPrompt !== 'off' && hasDeathSaves(p, sheets)) {
      const pending = damageFails[p.id];
      const saves = deathSavesAfterDamage(before.hp, damage, pending?.saves ?? before.deathSaves);
      if (saves && deathPrompt === 'popup') values.deathSaves = saves;
      else if (saves)
        setDamageFail(p.id, {
          saves,
          damage: (pending?.damage ?? 0) + damage,
          massive: before.hp.current > 0 || !!pending?.massive,
          from: pending?.from ?? before.deathSaves ?? NO_DEATH_SAVES,
        });
    }
    if (values.hp && !isDown(values.hp)) setDamageFail(p.id, null);
    // Healed back above 0 hit points: death saves start over (as on the stat sheet).
    if (values.hp && !values.deathSaves) {
      const reset = deathSavesAfterHpChange(before.hp, values.hp, before.deathSaves);
      if (reset) values.deathSaves = reset;
    }
    const concentration = values.concentration !== undefined ? values.concentration : before.concentration;
    // Back on their feet (healed, or death saves corrected): the end-concentration reminder goes away.
    const deadAfter = isDead(values.deathSaves ?? before.deathSaves);
    if (checks[p.id]?.kind === 'down' && !deadAfter && !isDown(values.hp ?? before.hp)) setCheck(p.id, null);
    if (values.concentration === null) setCheck(p.id, null);
    else if (prompt !== 'off') {
      let check: ConcentrationCheck | null = values.hp
        ? checkAfterDamage(concentration, before.hp, values.hp, isDead(before.deathSaves))
        : null;
      if (concentration && justDied(before.deathSaves, values.deathSaves)) check = { kind: 'down', dead: true };
      if (check) {
        setCheck(p.id, check);
        if (prompt === 'popup') {
          if (check.kind === 'save') rollSave(p, check);
          else if (concentration) askToEndConcentration(p, concentration, check.dead);
        }
      }
    }
    const sheet = p.sync ? linkedSheetOf(p, sheets) : undefined;
    if (sheet && p.statSheet) writeLiveValues(p.statSheet, sheet, values);
    const patch: Partial<Participant> = {};
    if (values.hp) patch.hp = values.hp;
    if (values.statusEffects) patch.statusEffects = values.statusEffects;
    if (values.concentration !== undefined) patch.concentration = values.concentration;
    if (values.deathSaves) patch.deathSaves = values.deathSaves;
    const rounds = effectRoundsAfter(p.effectRounds, values);
    if (rounds !== p.effectRounds) patch.effectRounds = rounds;
    update(p.id, patch);
  };

  /** Sword or cross of a participant: damage (which death saves at 0 HP count) or healing. */
  const strike = (id: string, kind: StrikeKind, amount: number) => {
    const target = latest.current.participants.find((x) => x.id === id);
    if (!target) return;
    const { hp } = liveValues(target, latestSheets.current);
    setLive(target, { hp: hitPointsAfter(hp, kind, amount) }, kind === 'damage' ? amount : undefined);
  };

  /** An attack's damage dragged onto a participant: rolled in the dice popup and applied to its hit points. */
  const damageRoll = (id: string, drag: DamageDrag) => {
    const target = latest.current.participants.find((x) => x.id === id);
    if (!target) return;
    const { hp } = liveValues(target, latestSheets.current);
    rollDamageAt(drag, target.name, hp, (next, total, healing) =>
      setLive(target, { hp: next }, healing ? undefined : total),
    );
  };

  // Death save of the downed character whose turn it is (not saved in the file). `base` are the saves before the
  // roll, so a reroll in the dice popup replaces the earlier result instead of adding to it.
  const [deathRoll, setDeathRoll] = useState<{ id: string; base?: DeathSaves; result: number | null } | null>(null);
  const deathRollRef = useRef(deathRoll);
  useEffect(() => {
    deathRollRef.current = deathRoll;
  });
  const applyDeathRoll = (id: string, base: DeathSaves | undefined, result: number) => {
    const p = latest.current.participants.find((x) => x.id === id);
    if (!p) return;
    const { hp } = liveValues(p, latestSheets.current);
    const regain = deathSaveOutcome(result) === 'regain';
    const wasRegain = (deathRollRef.current?.result ?? 0) >= 20;
    const change: Partial<LiveValues> = { deathSaves: deathSavesAfterRoll(base, result) };
    // A natural 20 regains 1 hit point; a reroll that is not a 20 takes it back.
    if (regain && hp.current <= 0) change.hp = { ...hp, current: 1 };
    else if (!regain && wasRegain && hp.current === 1) change.hp = { ...hp, current: 0 };
    deathRollRef.current = { id, base, result };
    setDeathRoll({ id, base, result });
    setLive(p, change);
  };
  /** After the turn moved: asks the new active participant for a death save if they are dying. */
  const promptDeathSave = (next: Initiative) => {
    const p = activeParticipant(next);
    if (!p) return setDeathRoll(null);
    const values = liveValues(p, sheets);
    const dying =
      isDown(values.hp) && hasDeathSaves(p, sheets) && !isDead(values.deathSaves) && !isStable(values.deathSaves);
    if (!dying || deathPrompt === 'off') return setDeathRoll(null);
    const base = values.deathSaves;
    setDeathRoll({ id: p.id, base, result: null });
    if (deathPrompt === 'popup')
      useRoller.getState().openRoller(
        d20(0),
        `${p.name} · Death save`,
        Object.assign((total: number) => applyDeathRoll(p.id, base, total), { target: DEATH_SAVE_TARGET }),
      );
  };
  // After a turn change (buttons, shortcuts or a row's turn button) the new active row scrolls to the top.
  const listRef = useRef<HTMLOListElement>(null);
  /** An initiative just created from the toolbar starts with its name selected; the file follows the name. */
  const nameField = useNameField(path);
  const headerRef = useRef<HTMLElement>(null);
  const scrollPending = useRef(false);
  useEffect(() => {
    if (!scrollPending.current) return;
    scrollPending.current = false;
    const row = listRef.current?.querySelector('[aria-current="step"]');
    // The sticky encounter bar covers the top of the tile, so the row lands just below it.
    if (row) scrollIntoTop(row, headerRef.current?.offsetHeight ?? 0);
  }, [initiative.currentTurn, initiative.round]);
  /** A new turn begins: the active participant's per-turn resources come back, and a dying one rolls. */
  const changeTurn = (moved: Initiative) => {
    scrollPending.current = true;
    const passed = passLinkedRounds(latest.current.round, moved, latestSheets.current);
    const next = passed.initiative;
    const active = activeParticipant(next);
    const linked = active ? linkedSheetOf(active, latestSheets.current) : undefined;
    const sheet = (active?.statSheet && passed.sheets.get(active.statSheet)) || linked;
    const started = startTurn(next, sheet);
    onChange(started);
    if (active?.sync && active.statSheet && sheet) {
      const restored = sheetWithTurnStarted(sheet);
      if (restored !== linked) passed.sheets.set(active.statSheet, restored);
    }
    writeSheets(passed.sheets);
    promptDeathSave(started);
  };
  /** The round changed without a new turn starting (Previous, or the round set by hand): durations follow. */
  const changeRound = (moved: Initiative) => {
    const passed = passLinkedRounds(latest.current.round, moved, latestSheets.current);
    onChange(passed.initiative);
    writeSheets(passed.sheets);
  };

  // The resource panel shows at most one participant at a time (not saved in the file).
  /** Spell slots and custom resources: on the sheet for synced participants, per copy for the others. */
  const setResource = (id: string, key: string, used: number) => {
    const p = latest.current.participants.find((x) => x.id === id);
    if (!p) return;
    const sheet = linkedSheetOf(p, latestSheets.current);
    if (p.sync && sheet && p.statSheet)
      useDocuments.getState().setText(p.statSheet, serializeDataFile(sheetWithResourceUsed(sheet, key, used)));
    else update(id, { resourcesUsed: withResourceUsed(p, key, used) });
  };

  // Stat sheets dragged from the sidebar are added like with "From stat sheet" (edit and view mode); parties add
  // their members, and a single member can be dragged in from a party view.
  const [dropping, setDropping] = useState(false);
  const acceptsDrag = (e: DragEvent) =>
    writable && (e.dataTransfer.types.includes(DRAG_TYPE) || e.dataTransfer.types.includes(MEMBER_DRAG_TYPE));
  const addEntries = (entries: DroppedEntry[]) => {
    const next = addDroppedEntries(latest.current, entries);
    if (next !== latest.current) onChange(next);
  };
  const dropFiles = async (paths: string[]) => {
    const fs = useCampaign.getState().fs;
    if (!fs || !paths.length) return;
    const { entries, error } = await readDroppedFiles(fs, paths);
    if (error) useCampaign.getState().setError(error);
    addEntries(entries);
  };
  const drop = (data: DataTransfer) => {
    const member = data.types.includes(MEMBER_DRAG_TYPE) ? readMemberDrag(data.getData(MEMBER_DRAG_TYPE)) : null;
    if (member) {
      const sheet = member.member.statSheet ? linkedSheetOf(memberAsParticipant(member.member), sheets) : undefined;
      return addEntries([{ kind: 'member', member: member.member, ...(sheet ? { sheet } : {}) }]);
    }
    void dropFiles(draggedPaths(data));
  };

  const rollAll = () => {
    const rolled = initiative.participants.map((p) =>
      p.initiative === null ? { ...p, initiative: roll(d20(rollBonus(p, sheets))).total } : p,
    );
    const sorted = sortTurnOrder({ ...initiative, participants: rolled });
    // Nobody had a turn yet: the turn starts at the top of the freshly sorted order.
    onChange(current < 0 ? { ...sorted, currentTurn: 0 } : sorted);
  };

  return (
    <div
      className={`initiative sheet sheet--${edit ? 'edit' : 'view'}${dropping ? ' initiative--drop' : ''}${columns ? ' initiative--columns' : ''}`}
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
        drop(e.dataTransfer);
      }}
    >
      <header className="initiative__top" ref={headerRef}>
        <div className="initiative__title">
          <TitleField
            label="Encounter name"
            value={initiative.name}
            fallback="Unnamed encounter"
            editable={live}
            {...nameField}
            onChange={(name) => onChange({ ...initiative, name })}
            className="sheet__name"
          />
          <p className="text-muted initiative__summary">
            {participants.length === 1 ? '1 participant' : `${participants.length} participants`}
            {unrolled.length > 0 && participants.length > 0 && ` · ${unrolled.length} without initiative`}
          </p>
        </div>

        <div className="initiative__round" aria-label="Round">
          <span className="stat__label">Round</span>
          <NumberField
            label="Round"
            value={initiative.round}
            min={1}
            max={9999}
            editable={live}
            className="initiative__round-value"
            onChange={(round) => changeRound({ ...initiative, round })}
          />
        </div>

        {live && (
          <div className="initiative__turns">
            <button
              type="button"
              className="secondary-button"
              data-shortcut="previous-turn"
              title={withShortcut('Previous turn', 'previous-turn')}
              disabled={!hasPreviousTurn(initiative)}
              onClick={() => {
                scrollPending.current = true;
                changeRound(previousTurn(initiative));
                setDeathRoll(null);
              }}
            >
              <Icon name="skip-back" size={16} />
              Previous
            </button>
            <button
              type="button"
              className="mana-button"
              data-shortcut="next-turn"
              title={withShortcut('Next turn', 'next-turn')}
              disabled={current < 0}
              onClick={() => changeTurn(nextTurn(initiative))}
            >
              Next turn
              <Icon name="skip-forward" size={16} />
            </button>
          </div>
        )}
      </header>

      {/* Below the sticky bar on purpose: Roll and Sort scroll away with the cards. */}
      {live && participants.length > 0 && (
        <div className="initiative__tools">
          {unrolled.length > 0 && mechanics.initiativeRoll && (
            <button type="button" className="text-button" onClick={rollAll} title="Roll d20 + initiative bonus">
              <Icon name="d20" size={16} />
              Roll initiative
            </button>
          )}
          <button
            type="button"
            className="text-button"
            disabled={isSorted(participants)}
            onClick={() => onChange(sortTurnOrder(initiative))}
            title="Sort by initiative, highest first"
          >
            <Icon name="sort" size={16} />
            Sort
          </button>
          {edit && (
            <button
              type="button"
              className="text-button"
              onClick={() => onChange(resetEncounter(initiative))}
              title="Back to round 1 and clear all initiative values"
            >
              <Icon name="refresh" size={16} />
              Reset
            </button>
          )}
        </div>
      )}

      {participants.length === 0 ? (
        <p className="text-muted initiative__empty">
          {writable ? 'No participants yet. Add characters and creatures below.' : 'No participants.'}
        </p>
      ) : (
        <div className="initiative__body">
          <ol
            ref={listRef}
            className={`initiative__list${columns ? ' initiative__list--columns' : ''}`}
            aria-label="Turn order"
          >
            {participants.map((p, i) => {
              const row = (
                <ParticipantRow
                  key={p.id}
                  participant={p}
                  first={i === 0}
                  last={i === participants.length - 1}
                  active={i === current}
                  sheets={sheets}
                  edit={edit}
                  live={live}
                  groupId={groupId}
                  onUpdate={(patch) =>
                    'initiative' in patch && patch.initiative !== undefined
                      ? onChange(setInitiative(latest.current, p.id, patch.initiative))
                      : update(p.id, patch)
                  }
                  onRolled={(total) => setRolled(p.id, total)}
                  onLive={(values, damage) => setLive(p, values, damage)}
                  onMove={(delta) => onChange(moveParticipant(initiative, p.id, delta))}
                  dragData={JSON.stringify({ initiative: path, id: p.id })}
                  onDropParticipant={(data, place) => {
                    const dragged = readParticipantDrag(data);
                    if (dragged && dragged.initiative === path)
                      onChange(dropParticipant(latest.current, dragged.id, p.id, place));
                  }}
                  onRemove={() => onChange(removeParticipant(initiative, p.id))}
                  deathRoll={live && deathRoll?.id === p.id ? deathRoll : undefined}
                  deathFlashy={deathPrompt === 'hint'}
                  onDeathRolled={(total) => deathRoll && applyDeathRoll(p.id, deathRoll.base, total)}
                  onDismissDeathRoll={() => setDeathRoll(null)}
                  damageFail={live ? damageFails[p.id] : undefined}
                  onMarkDamageFail={() => {
                    const fail = damageFails[p.id];
                    setDamageFail(p.id, null);
                    if (fail) setLive(p, { deathSaves: fail.saves });
                  }}
                  onDismissDamageFail={() => setDamageFail(p.id, null)}
                  check={live ? checks[p.id] : undefined}
                  flashy={prompt === 'hint'}
                  onSaveRolled={(total) => setSaveResult(p.id, total)}
                  onDismissCheck={() => setCheck(p.id, null)}
                  onStrike={(kind, amount) => strike(p.id, kind, amount)}
                  onDamageRoll={(drag) => damageRoll(p.id, drag)}
                  onResource={(key, used) => setResource(p.id, key, used)}
                />
              );
              // The separator shows even while nobody has initiative yet, so new participants visibly wait
              // below it until they roll.
              return i === blockStart ? (
                <Fragment key={p.id}>
                  <li className="initiative__separator" role="separator">
                    Without initiative
                  </li>
                  {row}
                </Fragment>
              ) : (
                row
              );
            })}
          </ol>
        </div>
      )}

      {live && (
        <AddParticipants initiative={initiative} onChange={onChange} path={path} latest={() => latest.current} />
      )}

      <NotesPanel
        path={path ?? ''}
        value={initiative.notes}
        writable={writable}
        onChange={(notes) => onChange({ ...latest.current, notes })}
      />
    </div>
  );
}

function ParticipantRow({
  participant: p,
  first,
  last,
  active,
  sheets,
  edit: tabEdit,
  live,
  groupId,
  onUpdate,
  onRolled,
  onLive,
  onMove,
  dragData,
  onDropParticipant,
  onRemove,
  check,
  flashy,
  onSaveRolled,
  onDismissCheck,
  deathRoll,
  deathFlashy,
  onDeathRolled,
  onDismissDeathRoll,
  damageFail,
  onMarkDamageFail,
  onDismissDamageFail,
  onStrike,
  onDamageRoll,
  onResource,
}: {
  participant: Participant;
  /** First / last card; *Move up* / *Move down* cross the separator like a drag (`moveParticipant`). */
  first: boolean;
  last: boolean;
  active: boolean;
  sheets: Record<string, LinkedSheet>;
  edit: boolean;
  live: boolean;
  groupId?: string;
  onUpdate: (patch: Partial<Participant>) => void;
  onRolled: (total: number) => void;
  onLive: (values: Partial<LiveValues>, damage?: number) => void;
  onMove: (delta: -1 | 1) => void;
  /** Drag data for reordering by dragging the card's head (view and edit mode, writable campaigns). */
  dragData: string;
  onDropParticipant: (data: DataTransfer, place: 'before' | 'after' | 'swap') => void;
  onRemove: () => void;
  check?: ConcentrationCheck;
  flashy: boolean;
  onSaveRolled: (total: number) => void;
  onDismissCheck: () => void;
  deathRoll?: { result: number | null };
  deathFlashy: boolean;
  onDeathRolled: (total: number) => void;
  onDismissDeathRoll: () => void;
  damageFail?: DamageFail;
  onMarkDamageFail: () => void;
  onDismissDamageFail: () => void;
  onStrike: (kind: StrikeKind, amount: number) => void;
  /** An attack's damage was dropped on the row. */
  onDamageRoll: (drag: DamageDrag) => void;
  /** Sets how much of a spell slot level or custom resource is used (resource panel). */
  onResource: (key: string, used: number) => void;
}) {
  // The pencil puts just this card into edit mode while the tab is in view mode.
  const [editing, setEditing] = useState(false);
  const edit = tabEdit || (live && editing);
  const { mechanics } = useGameSystem();
  const sheet = linkedSheetOf(p, sheets);
  // Linked spells show the content of their spell list or library spell.
  const spells = useResolvedSpells(sheet?.spellcasting?.spells ?? NO_SPELLS);
  // Linked features show the content of their library feature or feature card.
  const features = useResolvedFeatures(sheet?.features ?? NO_FEATURES);
  const items = useResolvedItems(sheet?.equipment ?? NO_ITEMS);
  const [barPanel, setBarPanel] = useBarPanel();
  const attacks = sheet?.attacks ?? NO_ATTACKS;
  const linked = p.statSheet ? sheets[p.statSheet] : undefined;
  const synced = isSynced(p, sheets);
  const values = liveValues(p, sheets);
  const down = isDown(values.hp);
  const dead = isDead(values.deathSaves);
  // Death saves are for characters (creatures and ad-hoc participants just drop); kept once marked.
  // A rolled death save stays visible for the turn, also after a natural 20 brought the character back up.
  const showDeathSaves = mechanics.deathSaves && ((down && hasDeathSaves(p, sheets)) || deathRoll?.result != null);
  const bonus = rollBonus(p, sheets);
  const armorClass = sheet ? sheet.armorClass : p.armorClass;
  const [target, setTarget] = useDropHighlight<'before' | 'after' | 'swap' | 'damage' | 'heal'>();
  const carries = (e: DragEvent) => live && e.dataTransfer.types.includes(PARTICIPANT_DRAG_TYPE);

  return (
    <li
      className={`combatant${active ? ' combatant--active' : ''}${down || dead ? ' combatant--down' : ''}${target ? ` combatant--drop-${target}` : ''}`}
      aria-current={active ? 'step' : undefined}
      aria-label={`${p.name}${active ? ', current turn' : ''}${dead ? ', dead' : down ? ', down' : ''}`}
      onContextMenu={(e) => {
        // The *View* submenu opens the lists of the button bar (spells, features, attacks, items, resources).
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
        if (!view.length) return;
        e.preventDefault();
        openMenu({ x: e.clientX, y: e.clientY }, view, `${p.name} options`);
      }}
      onDragOver={(e) => {
        if (carriesDamage(e)) {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setTarget(damageKind(e));
          return;
        }
        if (!carries(e)) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        setTarget(rowDropPlace(e.currentTarget.getBoundingClientRect(), e.clientY));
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
          if (drag) onDamageRoll(drag);
          return;
        }
        if (!carries(e)) return;
        e.preventDefault();
        e.stopPropagation();
        onDropParticipant(e.dataTransfer, rowDropPlace(e.currentTarget.getBoundingClientRect(), e.clientY));
      }}
    >
      <div className="combatant__main">
        <div
          className="combatant__head"
          draggable={live}
          title={live ? 'Drag to reorder' : undefined}
          onDragStart={(e) => {
            e.dataTransfer.setData(PARTICIPANT_DRAG_TYPE, dragData);
            e.dataTransfer.effectAllowed = 'move';
          }}
        >
          <Avatar name={p.name} sheet={sheet} />

          <div className="combatant__identity">
            <span className="combatant__name-row">
              {edit ? (
                <TextField
                  label="Participant name"
                  value={p.name}
                  editable
                  onChange={(name) => onUpdate({ name })}
                  className="combatant__name-input"
                />
              ) : p.statSheet && sheet ? (
                <button
                  type="button"
                  className="combatant__name combatant__name--link"
                  title={`Open ${displayName(p.statSheet)}`}
                  onClick={(e) => openSheet(p.statSheet!, groupId, e)}
                >
                  {p.name}
                </button>
              ) : (
                <span className="combatant__name">{p.name}</span>
              )}
              {linked?.status !== 'missing' && <SheetSourceIcon path={p.statSheet} synced={synced} />}
            </span>
            {((p.statSheet && linked?.status === 'missing') || down || dead) && (
              <span className="combatant__meta text-muted">
                {p.statSheet && linked?.status === 'missing' && (
                  <span className="combatant__broken" title={p.statSheet}>
                    <Icon name="alert" size={12} /> Sheet not found
                  </span>
                )}
                {(down || dead) && <span className="combatant__down-label">{dead ? 'Dead' : 'Down'}</span>}
              </span>
            )}
            {edit && p.statSheet && (
              <span className="combatant__link-edit">
                <label className="check-label">
                  <input
                    type="checkbox"
                    checked={!!p.sync}
                    onChange={(e) => onUpdate(e.target.checked ? { sync: true, ...syncCopy(sheet) } : { sync: false })}
                  />
                  Sync HP and conditions
                </label>
                <button
                  type="button"
                  className="text-button"
                  onClick={() => onUpdate({ statSheet: undefined, sync: undefined })}
                >
                  Unlink
                </button>
              </span>
            )}
          </div>

          {edit && (
            <div className="combatant__edit">
              {!sheet && (
                <span className="stat__inline" title="Dexterity modifier: initiative bonus and tie-breaker">
                  <span className="text-muted">Dex</span>
                  <NumberField
                    label={`${p.name} dexterity modifier`}
                    value={p.dexModifier ?? 0}
                    min={-10}
                    max={20}
                    editable
                    onChange={(dexModifier) => onUpdate({ dexModifier })}
                  />
                </span>
              )}
              <button
                type="button"
                className="icon-button icon-button--small"
                title="Move up"
                disabled={first}
                onClick={() => onMove(-1)}
              >
                <Icon name="chevron-up" size={14} label={`Move ${p.name} up`} />
              </button>
              <button
                type="button"
                className="icon-button icon-button--small"
                title="Move down"
                disabled={last}
                onClick={() => onMove(1)}
              >
                <Icon name="chevron-down" size={14} label={`Move ${p.name} down`} />
              </button>
            </div>
          )}
          {live && !tabEdit && <CardEditToggle name={p.name} editing={editing} onToggle={() => setEditing(!editing)} />}
        </div>

        <div className="combatant__stats">
          <div className="combatant__frame combatant__initiative" title="Initiative">
            <NumberField
              label={`${p.name} initiative`}
              value={p.initiative ?? 0}
              blank={p.initiative === null}
              min={-20}
              max={99}
              editable={live}
              className={`combatant__init${p.initiative === null ? ' combatant__init--unset' : ''}`}
              onChange={(initiative) => onUpdate({ initiative })}
              onClear={() => onUpdate({ initiative: null })}
              arrows={false}
            />
            {!mechanics.initiativeRoll ? null : live ? (
              <Rollable
                dice={d20(bonus)}
                label={`${p.name} · Initiative`}
                name={`${p.name} initiative`}
                className="combatant__roll"
                onRolled={onRolled}
                target="Entered as initiative"
              >
                <Icon name="hourglass" size={16} />
              </Rollable>
            ) : (
              <span className="combatant__roll">
                <Icon name="hourglass" size={16} label="Initiative" />
              </span>
            )}
          </div>

          {mechanics.armorClass && (
            <div className="combatant__frame combatant__ac" title="Armor Class">
              <Icon name="shield" size={14} label="Armor Class" />
              {edit && !sheet ? (
                <NumberField
                  label={`${p.name} armor class`}
                  value={p.armorClass ?? 10}
                  min={0}
                  max={99}
                  editable
                  onChange={(armorClass) => onUpdate({ armorClass })}
                />
              ) : (
                <span className="num-value">{armorClass ?? '—'}</span>
              )}
            </div>
          )}

          {live && <StrikeTools name={p.name} onHit={onStrike} />}

          <HitPointsBlock
            name={p.name}
            hp={values.hp}
            live={live}
            maxEditable={edit && !synced}
            onChange={(hp, damage) => onLive({ hp }, damage)}
          />
        </div>
      </div>

      <div className="combatant__conditions">
        {showDeathSaves && (
          <span className="combatant__death-saves">
            <span className="text-muted">Death saves</span>
            <DeathSavesTrack
              name={p.name}
              saves={values.deathSaves ?? NO_DEATH_SAVES}
              editable={live}
              onChange={(deathSaves) => onLive({ deathSaves })}
            />
            {damageFail && (
              <DamageFailHint
                name={p.name}
                fail={damageFail}
                onMark={onMarkDamageFail}
                onDismiss={onDismissDamageFail}
              />
            )}
            {deathRoll && (
              <DeathSaveHint
                name={p.name}
                result={deathRoll.result}
                flashy={deathFlashy}
                onRolled={onDeathRolled}
                onDismiss={onDismissDeathRoll}
              />
            )}
          </span>
        )}
        {check && values.concentration && (
          <ConcentrationHint
            name={p.name}
            concentration={values.concentration}
            check={check}
            bonus={concentrationBonus(p, sheets)}
            flashy={flashy}
            onRolled={onSaveRolled}
            onEnd={() => onLive({ concentration: null })}
            onDismiss={onDismissCheck}
          />
        )}
        <CombatantBar
          name={p.name}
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
            p.statSheet && sheet ? (i, quantity) => writeItemQuantity(p.statSheet!, sheet, i, quantity) : undefined
          }
          panel={barPanel}
          onPanel={setBarPanel}
          concentration={values.concentration}
          concentrationControl={
            !mechanics.concentration ? undefined : values.concentration ? (
              <ConcentrationLine
                name={p.name}
                concentration={values.concentration}
                live={live}
                onEnd={() => onLive({ concentration: null })}
              />
            ) : (
              live && <ConcentrationStart name={p.name} onStart={(concentration) => onLive({ concentration })} />
            )
          }
          onConcentrate={(concentration) => onLive({ concentration })}
          onRemove={live ? onRemove : undefined}
          onUse={
            live
              ? {
                  spend: (use) => spendForParticipant(p, sheet, use, onUpdate, onResource),
                  spent: (use) => spentForParticipant(p, sheet, use),
                  remaining: (use) => remainingForParticipant(p, sheet, use),
                }
              : undefined
          }
          resources={
            <ResourcePanel
              participant={p}
              sheet={sheet}
              live={live}
              edit={edit}
              onUpdate={onUpdate}
              onResource={onResource}
            />
          }
        />
      </div>
    </li>
  );
}

/** Values copied from the sheet when sync is switched on, so the file copy matches. */
function syncCopy(sheet: StatSheet | undefined): Partial<Participant> {
  return sheet
    ? { hp: { ...sheet.hitPoints }, statusEffects: [...sheet.statusEffects], concentration: sheet.concentration }
    : {};
}

/**
 * A plus button at the bottom that unfolds into the "Add participants" card (edit and view mode);
 * the card folds back after something was added.
 */
function AddParticipants({
  initiative,
  onChange,
  path,
  latest,
}: {
  initiative: Initiative;
  onChange: (next: Initiative) => void;
  path?: string;
  /** The current file, for participants added after an await (SRD creatures saved as a sheet first). */
  latest: () => Initiative;
}) {
  return (
    <AddFold label="Add participants">
      {({ open, close }) => (
        <AddParticipantsCard
          initiative={initiative}
          onAdd={(next) => {
            onChange(next);
            close();
          }}
          enabled={open}
          path={path}
          latest={latest}
        />
      )}
    </AddFold>
  );
}

function AddParticipantsCard({
  initiative,
  onAdd,
  enabled,
  path,
  latest,
}: {
  initiative: Initiative;
  onAdd: (next: Initiative) => void;
  enabled: boolean;
  path?: string;
  latest: () => Initiative;
}) {
  const onChange = onAdd;
  const campaignFiles = useCampaignFiles(enabled);
  const files = campaignFiles?.sheets;
  const parties = campaignFiles?.parties;
  const [selected, setSelected] = useState('');
  const [count, setCount] = useState(1);
  /** The SRD search belongs to the D&D 5e extension. */
  const srd = useSrdAvailable();
  const [name, setName] = useState('');
  const [libraryCount, setLibraryCount] = useState(1);
  const chosen = files?.find((f) => f.path === selected);
  const chosenParty = parties?.find((f) => f.path === selected);

  /** A whole party adds all its members, like dropping the party file (members read fresh with their sheets). */
  const addParty = async (partyPath: string) => {
    const fs = useCampaign.getState().fs;
    if (!fs) return;
    const result = await readDroppedSheets(fs, partyPath);
    if (!result.ok) return useCampaign.getState().setError(result.error);
    const current = latest();
    const next = addDroppedEntries(current, result.entries);
    if (next !== current) onChange(next);
  };
  const addFromSheet = () => {
    if (chosenParty) return void addParty(chosenParty.path);
    if (!chosen) return;
    onChange(
      addParticipants(
        initiative,
        participantsFromSheet(initiative, chosen.path, chosen.sheet, chosen.sheet.kind === 'creature' ? count : 1),
      ),
    );
    setCount(1);
  };
  const addFromLibrary = () =>
    openSheetLibrary((sheet) => {
      const current = latest();
      onChange(addParticipants(current, participantsFromTemplate(current, sheet, libraryCount)));
      setLibraryCount(1);
    }, 'Add from library');
  const addAdHoc = () => {
    if (!name.trim()) return;
    onChange(addParticipants(initiative, [adHocParticipant(initiative, name)]));
    setName('');
  };
  const addFromSrd = () =>
    openSrdCreatures({
      target: 'initiative',
      canSaveSheet: path !== undefined,
      onAdd: async (sheet, n, withSheet) => {
        if (!withSheet || path === undefined) {
          const current = latest();
          onChange(addParticipants(current, participantsFromTemplate(current, sheet, n)));
          return;
        }
        // The sheet goes next to the initiative file; the participants use it as a template.
        const sheetPath = await useCampaign.getState().createFileWith(dirname(path), sheet.name, sheet);
        if (!sheetPath) return;
        const current = latest();
        onChange(addParticipants(current, participantsFromSheet(current, sheetPath, sheet, n)));
      },
    });

  return (
    <section className="card initiative__add" aria-label="Add participants">
      <h3 className="card__title">Add participants</h3>
      <div className="initiative__add-row">
        <label className="sheet__inline">
          <span className="text-muted">From stat sheet</span>
          <select
            className="text-input"
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
            disabled={!campaignFiles || (files?.length === 0 && parties?.length === 0)}
          >
            <option value="">
              {!campaignFiles
                ? 'Looking for stat sheets…'
                : files?.length === 0 && parties?.length === 0
                  ? 'No stat sheets found'
                  : 'Choose…'}
            </option>
            {parties && parties.length > 0 && (
              <optgroup label="Parties (all members)">
                {parties.map((f) => (
                  <option key={f.path} value={f.path}>
                    {f.party.name || displayName(f.path)} ({f.path})
                  </option>
                ))}
              </optgroup>
            )}
            {parties && parties.length > 0 && files && files.length > 0 ? (
              <optgroup label="Stat sheets">
                {files.map((f) => (
                  <option key={f.path} value={f.path}>
                    {f.sheet.name || displayName(f.path)} ({f.path})
                  </option>
                ))}
              </optgroup>
            ) : (
              files?.map((f) => (
                <option key={f.path} value={f.path}>
                  {f.sheet.name || displayName(f.path)} ({f.path})
                </option>
              ))
            )}
          </select>
        </label>
        {chosen?.sheet.kind === 'creature' && (
          <span className="stat__inline">
            <span className="text-muted">Count</span>
            <NumberField label="Number of creatures" value={count} min={1} max={20} editable onChange={setCount} />
          </span>
        )}
        <button type="button" className="secondary-button" disabled={!chosen && !chosenParty} onClick={addFromSheet}>
          <Icon name="file-plus" size={14} />
          Add
        </button>
      </div>
      <div className="initiative__add-row">
        <input
          className="text-input"
          aria-label="Name of an ad-hoc participant"
          placeholder="Ad-hoc participant, e.g. Bandit"
          value={name}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addAdHoc()}
        />
        <button type="button" className="secondary-button" disabled={!name.trim()} onClick={addAdHoc}>
          <Icon name="plus" size={14} />
          Add
        </button>
        {srd && (
          <button
            type="button"
            className="secondary-button"
            title="Import a creature from the D&D 5e SRD"
            onClick={addFromSrd}
          >
            <Icon name="book" size={14} />
            From SRD…
          </button>
        )}
      </div>
      <div className="initiative__add-row">
        <span className="text-muted">From library</span>
        <span className="stat__inline">
          <span className="text-muted">Count</span>
          <NumberField
            label="Number of creatures from the library"
            value={libraryCount}
            min={1}
            max={20}
            editable
            onChange={setLibraryCount}
          />
        </span>
        <button type="button" className="secondary-button" onClick={addFromLibrary}>
          <Icon name="book" size={14} />
          Choose…
        </button>
      </div>
      <p className="text-muted initiative__hint">
        Characters stay synced with their stat sheet (HP, status effects, concentration). Creatures use their sheet as a
        template, so each copy tracks its own hit points. Stat sheets from the library are added as unlinked copies (hit
        points, armor class, speed and initiative bonus); the count applies to creatures.
      </p>
    </section>
  );
}

/** The pending or rolled concentration save on a participant's row. "Flashy" when the popup is replaced by a hint. */
function ConcentrationHint({
  name,
  concentration,
  check,
  bonus,
  flashy,
  onRolled,
  onEnd,
  onDismiss,
}: {
  name: string;
  concentration: string;
  check: ConcentrationCheck;
  bonus: number;
  flashy: boolean;
  onRolled: (total: number) => void;
  onEnd: () => void;
  onDismiss: () => void;
}) {
  const dismiss = (
    <button type="button" className="icon-button icon-button--small" title="Dismiss" onClick={onDismiss}>
      <Icon
        name="close"
        size={12}
        label={`Dismiss ${name} concentration ${check.kind === 'down' ? 'reminder' : 'save'}`}
      />
    </button>
  );
  if (check.kind === 'down')
    return (
      <span
        className={`concentration-check concentration-check--pending concentration-check--down${flashy ? ' concentration-check--flashy' : ''}`}
        role="status"
        aria-label={`${name} concentration reminder`}
      >
        <Icon name="alert" size={14} />
        <span>
          {name} is {check.dead ? 'dead' : 'down'} but still concentrating on {concentration}
        </span>
        <button type="button" className="text-button" onClick={onEnd}>
          End concentration
        </button>
        {dismiss}
      </span>
    );
  const passed = savePassed(check);
  const state = passed === null ? 'pending' : passed ? 'passed' : 'failed';
  return (
    <span
      className={`concentration-check concentration-check--${state}${flashy && state === 'pending' ? ' concentration-check--flashy' : ''}`}
      role="status"
      aria-label={`${name} concentration save`}
    >
      <Icon name={state === 'passed' ? 'check' : 'alert'} size={14} />
      {state === 'pending' ? (
        <>
          <span>
            Took {check.damage} damage: concentration save DC {check.dc}
          </span>
          <Rollable
            dice={d20(bonus)}
            label={`${name} · Concentration save`}
            name={`${name} concentration save`}
            onRolled={onRolled}
            target={`Concentration save, DC ${check.dc}`}
          >
            {formatModifier(bonus)}
          </Rollable>
        </>
      ) : (
        <span>
          Save {state} ({check.result} vs DC {check.dc})
        </span>
      )}
      {state === 'failed' && (
        <button type="button" className="text-button" onClick={onEnd}>
          End concentration
        </button>
      )}
      {dismiss}
    </span>
  );
}

/** The death save of a dying character whose turn it is: a d20 to roll, then the result. */
function DeathSaveHint({
  name,
  result,
  flashy,
  onRolled,
  onDismiss,
}: {
  name: string;
  result: number | null;
  flashy: boolean;
  onRolled: (total: number) => void;
  onDismiss: () => void;
}) {
  const outcome = result === null ? null : deathSaveOutcome(result);
  const state = outcome === null ? 'pending' : outcome === 'regain' || outcome === 'success' ? 'passed' : 'failed';
  const text: Record<NonNullable<typeof outcome>, string> = {
    regain: 'natural 20, regains 1 hit point',
    success: 'success',
    failure: 'failure',
    'double-failure': 'natural 1, two failures',
  };
  return (
    <span
      className={`concentration-check death-save-check concentration-check--${state}${flashy && state === 'pending' ? ' concentration-check--flashy' : ''}`}
      role="status"
      aria-label={`${name} death save`}
    >
      <Icon name={state === 'passed' ? 'check' : state === 'failed' ? 'alert' : 'd20'} size={14} />
      {outcome === null ? (
        <>
          <span>{name}'s turn: roll a death save</span>
          <Rollable
            dice={d20(0)}
            label={`${name} · Death save`}
            name={`${name} death save`}
            onRolled={onRolled}
            target={DEATH_SAVE_TARGET}
          >
            d20
          </Rollable>
        </>
      ) : (
        <span>
          Death save {result}: {text[outcome]}
        </span>
      )}
      <button type="button" className="icon-button icon-button--small" title="Dismiss" onClick={onDismiss}>
        <Icon name="close" size={12} label={`Dismiss ${name} death save`} />
      </button>
    </span>
  );
}

/** Setting "Hint": death save failures caused by damage at 0 HP, to mark with one click. */
function DamageFailHint({
  name,
  fail,
  onMark,
  onDismiss,
}: {
  name: string;
  fail: DamageFail;
  onMark: () => void;
  onDismiss: () => void;
}) {
  const dies = isDead(fail.saves);
  const count = Math.max(1, fail.saves.failures - fail.from.failures);
  const failures = count === 1 ? '1 failed death save' : `${count} failed death saves`;
  const text = fail.massive
    ? `Massive damage (${fail.damage}): ${name} dies outright`
    : `Took ${fail.damage} damage at 0 HP: ${failures}${dies ? `, ${name} dies` : ''}`;
  return (
    <span
      className="concentration-check death-save-check concentration-check--pending concentration-check--flashy"
      role="status"
      aria-label={`${name} death save failures from damage`}
    >
      <Icon name="alert" size={14} />
      <span>{text}</span>
      <button type="button" className="text-button" onClick={onMark}>
        {dies ? 'Mark as dead' : count === 1 ? 'Mark failure' : 'Mark failures'}
      </button>
      <button type="button" className="icon-button icon-button--small" title="Dismiss" onClick={onDismiss}>
        <Icon name="close" size={12} label={`Dismiss ${name} death save failures`} />
      </button>
    </span>
  );
}

/**
 * While nobody concentrates, a small icon button that expands into a field for the spell. Enter or leaving the field
 * starts concentration (an empty field just folds back), Escape folds back without starting it. Once concentrating,
 * the card shows the ConcentrationLine instead (the same as in the party view).
 * See docs/ui/Initiative View.md#Concentration
 */
function ConcentrationStart({ name, onStart }: { name: string; onStart: (spell: string) => void }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const close = (commit: boolean) => {
    const spell = text.trim();
    setOpen(false);
    setText('');
    if (commit && spell) onStart(spell);
  };
  if (!open)
    return (
      <button
        type="button"
        className="icon-button icon-button--small concentration__expand"
        title="Concentrate on a spell"
        aria-expanded={false}
        onClick={() => setOpen(true)}
      >
        <Icon name="concentration" size={16} label={`${name} concentrating on`} />
      </button>
    );
  return (
    <input
      className="text-input concentration__input"
      aria-label={`${name} concentrating on`}
      placeholder="Concentrate on…"
      value={text}
      autoFocus
      onChange={(e) => setText(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') close(true);
        else if (e.key === 'Escape') close(false);
      }}
      onBlur={() => close(true)}
    />
  );
}
