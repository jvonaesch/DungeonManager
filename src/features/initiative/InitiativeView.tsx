import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import type { Initiative, Participant } from '../../types/initiative';
import type { StatSheet } from '../../types/statSheet';
import { d20, roll } from '../dice/dice';
import { useRoller } from '../dice/rollerStore';
import { formatModifier } from '../stat-sheet/abilities';
import { DeathSavesTrack, NumberField, RemoveButton, Rollable, TagList, TextField } from '../stat-sheet/fields';
import { confirm } from '../../app/dialogs/confirmStore';
import { usePortraitUrl } from '../stat-sheet/portrait';
import { useSettings, type SheetMode } from '../settings/settingsStore';
import { displayName } from '../campaign/fs/paths';
import { documentPanels, useWorkspace, type DocumentParams } from '../workspace/workspaceStore';
import { checkAfterDamage, savePassed, type ConcentrationCheck, type SaveCheck } from './concentration';
import { deathSavesAfterHpChange, isDead, justDied, NO_DEATH_SAVES } from './deathSaves';
import {
  concentrationBonus,
  isSynced,
  linkedSheetOf,
  liveValues,
  rollBonus,
  useLinkedSheets,
  writeLiveValues,
  type LinkedSheet,
  type LiveValues,
} from './linkedSheets';
import { useStatSheetFiles } from './sheetFiles';
import {
  adHocParticipant,
  addParticipants,
  applyDamage,
  applyHealing,
  isDown,
  isSorted,
  moveParticipant,
  nextTurn,
  participantsFromSheet,
  previousTurn,
  removeParticipant,
  resetEncounter,
  sortTurnOrder,
  updateParticipant,
} from './turnOrder';
import '../../styles/stat-sheet.css';
import '../../styles/initiative.css';

/**
 * Initiative view: encounter bar with round and turn controls, then one row per participant in turn order.
 * Edit mode changes the line-up; view mode only live play values. See docs/ui/Initiative View.md
 */
export interface InitiativeViewProps {
  initiative: Initiative;
  mode: SheetMode;
  /** False for read-only campaigns: nothing can be changed. */
  writable: boolean;
  onChange: (next: Initiative) => void;
  /** Tile of this tab; linked stat sheets open next to it. */
  groupId?: string;
}

function openSheet(path: string, groupId?: string) {
  const { api, openFile } = useWorkspace.getState();
  const open = documentPanels(api).some((p) => (p.params as unknown as DocumentParams).path === path);
  openFile(path, open || !groupId ? {} : { direction: 'right', referenceGroup: groupId });
}

export function InitiativeView({ initiative, mode, writable, onChange, groupId }: InitiativeViewProps) {
  const edit = writable && mode === 'edit';
  /** Live play values (HP, conditions, initiative, turn and round) stay editable in view mode. */
  const live = writable;
  const sheets = useLinkedSheets(initiative.participants.flatMap((p) => (p.statSheet ? [p.statSheet] : [])));
  const { participants } = initiative;
  const current = Math.min(initiative.currentTurn, Math.max(0, participants.length - 1));
  const unrolled = participants.filter((p) => p.initiative === null);

  const update = (id: string, patch: Partial<Participant>) => onChange(updateParticipant(initiative, id, patch));
  // Rolls from the dice popup arrive later (after the shuffle, or on a reroll): apply them to the latest file.
  const latest = useRef(initiative);
  const latestSheets = useRef(sheets);
  useEffect(() => {
    latest.current = initiative;
    latestSheets.current = sheets;
  });
  const setRolled = (id: string, total: number) =>
    onChange(updateParticipant(latest.current, id, { initiative: total }));

  // Concentration saves caused by damage, by participant id (not saved in the file).
  const prompt = useSettings((s) => s.concentrationPrompt);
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

  /** Changes live values; synced participants write them to their stat sheet as well as to the file copy. */
  const setLive = (p: Participant, change: Partial<LiveValues>) => {
    const before = liveValues(p, sheets);
    const values = { ...change };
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
    update(p.id, patch);
  };

  const rollAll = () => {
    const rolled = initiative.participants.map((p) =>
      p.initiative === null ? { ...p, initiative: roll(d20(rollBonus(p, sheets))).total } : p,
    );
    onChange(sortTurnOrder({ ...initiative, participants: rolled }));
  };

  return (
    <div className={`initiative sheet sheet--${edit ? 'edit' : 'view'}`}>
      <header className="initiative__top">
        <div className="initiative__title">
          {edit ? (
            <TextField
              label="Encounter name"
              value={initiative.name}
              onChange={(name) => onChange({ ...initiative, name })}
              editable
              className="sheet__name-input"
            />
          ) : (
            <h2 className="sheet__name">{initiative.name || 'Unnamed encounter'}</h2>
          )}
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
            onChange={(round) => onChange({ ...initiative, round })}
          />
        </div>

        {live && (
          <div className="initiative__turns">
            <button
              type="button"
              className="secondary-button"
              disabled={participants.length === 0 || (initiative.round === 1 && current === 0)}
              onClick={() => onChange(previousTurn(initiative))}
            >
              <Icon name="skip-back" size={16} />
              Previous
            </button>
            <button
              type="button"
              className="mana-button"
              disabled={participants.length === 0}
              onClick={() => onChange(nextTurn(initiative))}
            >
              Next turn
              <Icon name="skip-forward" size={16} />
            </button>
          </div>
        )}

        {live && participants.length > 0 && (
          <div className="initiative__tools">
            {unrolled.length > 0 && (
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
      </header>

      {participants.length === 0 ? (
        <p className="text-muted initiative__empty">
          {edit
            ? 'No participants yet. Add characters and creatures below.'
            : writable
              ? 'No participants yet. Switch to Edit mode to add some.'
              : 'No participants.'}
        </p>
      ) : (
        <ol className="initiative__list" aria-label="Turn order">
          {participants.map((p, i) => (
            <ParticipantRow
              key={p.id}
              participant={p}
              index={i}
              count={participants.length}
              active={i === current}
              sheets={sheets}
              edit={edit}
              live={live}
              groupId={groupId}
              onUpdate={(patch) => update(p.id, patch)}
              onRolled={(total) => setRolled(p.id, total)}
              onLive={(values) => setLive(p, values)}
              onMove={(delta) => onChange(moveParticipant(initiative, p.id, delta))}
              onRemove={() => onChange(removeParticipant(initiative, p.id))}
              onActivate={() => onChange({ ...initiative, currentTurn: i })}
              check={live ? checks[p.id] : undefined}
              flashy={prompt === 'hint'}
              onSaveRolled={(total) => setSaveResult(p.id, total)}
              onDismissCheck={() => setCheck(p.id, null)}
            />
          ))}
        </ol>
      )}

      {edit && <AddParticipants initiative={initiative} onChange={onChange} />}
    </div>
  );
}

function ParticipantRow({
  participant: p,
  index,
  count,
  active,
  sheets,
  edit,
  live,
  groupId,
  onUpdate,
  onRolled,
  onLive,
  onMove,
  onRemove,
  onActivate,
  check,
  flashy,
  onSaveRolled,
  onDismissCheck,
}: {
  participant: Participant;
  index: number;
  count: number;
  active: boolean;
  sheets: Record<string, LinkedSheet>;
  edit: boolean;
  live: boolean;
  groupId?: string;
  onUpdate: (patch: Partial<Participant>) => void;
  onRolled: (total: number) => void;
  onLive: (values: Partial<LiveValues>) => void;
  onMove: (delta: -1 | 1) => void;
  onRemove: () => void;
  onActivate: () => void;
  check?: ConcentrationCheck;
  flashy: boolean;
  onSaveRolled: (total: number) => void;
  onDismissCheck: () => void;
}) {
  const sheet = linkedSheetOf(p, sheets);
  const linked = p.statSheet ? sheets[p.statSheet] : undefined;
  const synced = isSynced(p, sheets);
  const values = liveValues(p, sheets);
  const down = isDown(values.hp);
  const dead = isDead(values.deathSaves);
  // Death saves are for characters (creatures and ad-hoc participants just drop); kept once marked.
  const showDeathSaves = down && (sheet?.kind === 'character' || !!values.deathSaves);
  const bonus = rollBonus(p, sheets);
  const armorClass = sheet ? sheet.armorClass : p.armorClass;

  return (
    <li
      className={`combatant${active ? ' combatant--active' : ''}${down || dead ? ' combatant--down' : ''}`}
      aria-current={active ? 'step' : undefined}
      aria-label={`${p.name}${active ? ', current turn' : ''}${dead ? ', dead' : down ? ', down' : ''}`}
    >
      <div className="combatant__main">
        <div className="combatant__initiative">
          {live && !active ? (
            <button
              type="button"
              className="combatant__turn"
              title={`Make it ${p.name}'s turn`}
              aria-label={`Make it ${p.name}'s turn`}
              onClick={onActivate}
            />
          ) : (
            <span className="combatant__turn" aria-hidden="true" />
          )}
          <NumberField
            label={`${p.name} initiative`}
            value={p.initiative ?? 0}
            blank={p.initiative === null}
            min={-20}
            max={99}
            editable={live}
            className={`combatant__init${p.initiative === null ? ' combatant__init--unset' : ''}`}
            onChange={(initiative) => onUpdate({ initiative })}
          />
          {live && (
            <Rollable
              dice={d20(bonus)}
              label={`${p.name} · Initiative`}
              name={`${p.name} initiative`}
              className="combatant__bonus"
              onRolled={onRolled}
              target="Entered as initiative"
            >
              {formatModifier(bonus)}
            </Rollable>
          )}
        </div>

        <Avatar participant={p} sheet={sheet} />

        <div className="combatant__identity">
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
              onClick={() => openSheet(p.statSheet!, groupId)}
            >
              {p.name}
            </button>
          ) : (
            <span className="combatant__name">{p.name}</span>
          )}
          <span className="combatant__meta text-muted">
            {p.statSheet ? (
              linked?.status === 'missing' ? (
                <span className="combatant__broken" title={p.statSheet}>
                  <Icon name="alert" size={12} /> Sheet not found
                </span>
              ) : (
                <span title={p.statSheet}>
                  <Icon name="link" size={12} /> {synced ? 'Synced with sheet' : 'From sheet'}
                </span>
              )
            ) : (
              'Ad hoc'
            )}
            {(down || dead) && <span className="combatant__down-label">{dead ? 'Dead' : 'Down'}</span>}
          </span>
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

        <div className="combatant__ac" title="Armor Class">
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

        <HitPointsBlock
          name={p.name}
          hp={values.hp}
          live={live}
          maxEditable={edit && !synced}
          onChange={(hp) => onLive({ hp })}
        />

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
              disabled={index === 0}
              onClick={() => onMove(-1)}
            >
              <Icon name="chevron-up" size={14} label={`Move ${p.name} up`} />
            </button>
            <button
              type="button"
              className="icon-button icon-button--small"
              title="Move down"
              disabled={index === count - 1}
              onClick={() => onMove(1)}
            >
              <Icon name="chevron-down" size={14} label={`Move ${p.name} down`} />
            </button>
            <RemoveButton label={`Remove ${p.name}`} onClick={onRemove} />
          </div>
        )}
      </div>

      {(live || values.concentration || values.statusEffects.length > 0 || showDeathSaves) && (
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
            </span>
          )}
          <span className="concentration">
            <span className="text-muted">Concentration</span>
            {live ? (
              <>
                <input
                  className="text-input"
                  aria-label={`${p.name} concentrating on`}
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
          <TagList
            label={`${p.name} status effects`}
            items={values.statusEffects}
            editable={live}
            placeholder="Add a status effect…"
            empty="No status effects"
            onChange={(statusEffects) => onLive({ statusEffects })}
          />
        </div>
      )}
    </li>
  );
}

/** Values copied from the sheet when sync is switched on, so the file copy matches. */
function syncCopy(sheet: StatSheet | undefined): Partial<Participant> {
  return sheet
    ? { hp: { ...sheet.hitPoints }, statusEffects: [...sheet.statusEffects], concentration: sheet.concentration }
    : {};
}

function Avatar({ participant, sheet }: { participant: Participant; sheet: StatSheet | undefined }) {
  const url = usePortraitUrl(sheet?.portrait);
  const [failed, setFailed] = useState<string | null>(null);
  const initial = (participant.name.trim()[0] ?? '?').toUpperCase();
  return (
    <div className="portrait combatant__avatar">
      {url && failed !== url ? (
        <img src={url} alt="" onError={() => setFailed(url)} />
      ) : (
        <span className="portrait__initial" aria-hidden="true">
          {initial}
        </span>
      )}
    </div>
  );
}

/** Current / max HP and temp, plus an amount field with Damage and Heal buttons. */
function HitPointsBlock({
  name,
  hp,
  live,
  maxEditable,
  onChange,
}: {
  name: string;
  hp: LiveValues['hp'];
  live: boolean;
  maxEditable: boolean;
  onChange: (hp: LiveValues['hp']) => void;
}) {
  const [amount, setAmount] = useState('');
  const value = Number(amount);
  const valid = /^\d+$/.test(amount.trim()) && value > 0;
  const apply = (kind: 'damage' | 'heal') => {
    if (!valid) return;
    onChange(kind === 'damage' ? applyDamage(hp, value) : applyHealing(hp, value));
    setAmount('');
  };
  const ratio = hp.max > 0 ? Math.max(0, Math.min(1, hp.current / hp.max)) : 0;

  return (
    <div className="combatant__hp">
      <span className="hp">
        <Icon name="heart" size={14} label="Hit points" />
        <NumberField
          label={`${name} current hit points`}
          value={hp.current}
          min={-999}
          max={9999}
          editable={live}
          className="hp__current"
          onChange={(current) => onChange({ ...hp, current })}
        />
        <span className="text-muted">/</span>
        <NumberField
          label={`${name} maximum hit points`}
          value={hp.max}
          min={0}
          editable={maxEditable}
          onChange={(max) => onChange({ ...hp, max })}
        />
        {(live || hp.temp > 0) && (
          <span className="hp__temp">
            <span className="text-muted">Temp</span>
            <NumberField
              label={`${name} temporary hit points`}
              value={hp.temp}
              min={0}
              editable={live}
              onChange={(temp) => onChange({ ...hp, temp })}
            />
          </span>
        )}
      </span>
      <span className="hp-bar" aria-hidden="true">
        <span className="hp-bar__fill" style={{ width: `${ratio * 100}%` }} />
      </span>
      {live && (
        <span className="hp-adjust">
          <input
            className="text-input hp-adjust__input"
            inputMode="numeric"
            aria-label={`Damage or healing for ${name}`}
            placeholder="Amount"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') apply(e.shiftKey ? 'heal' : 'damage');
            }}
          />
          <button type="button" className="text-button" disabled={!valid} onClick={() => apply('damage')}>
            <Icon name="minus" size={14} />
            Damage
          </button>
          <button type="button" className="text-button" disabled={!valid} onClick={() => apply('heal')}>
            <Icon name="plus" size={14} />
            Heal
          </button>
        </span>
      )}
    </div>
  );
}

function AddParticipants({ initiative, onChange }: { initiative: Initiative; onChange: (next: Initiative) => void }) {
  const files = useStatSheetFiles(true);
  const [selected, setSelected] = useState('');
  const [count, setCount] = useState(1);
  const [name, setName] = useState('');
  const chosen = files?.find((f) => f.path === selected);

  const addFromSheet = () => {
    if (!chosen) return;
    onChange(
      addParticipants(
        initiative,
        participantsFromSheet(initiative, chosen.path, chosen.sheet, chosen.sheet.kind === 'creature' ? count : 1),
      ),
    );
    setCount(1);
  };
  const addAdHoc = () => {
    if (!name.trim()) return;
    onChange(addParticipants(initiative, [adHocParticipant(initiative, name)]));
    setName('');
  };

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
            disabled={!files || files.length === 0}
          >
            <option value="">
              {!files ? 'Looking for stat sheets…' : files.length === 0 ? 'No stat sheets found' : 'Choose…'}
            </option>
            {files?.map((f) => (
              <option key={f.path} value={f.path}>
                {f.sheet.name || displayName(f.path)} ({f.path})
              </option>
            ))}
          </select>
        </label>
        {chosen?.sheet.kind === 'creature' && (
          <span className="stat__inline">
            <span className="text-muted">Count</span>
            <NumberField label="Number of creatures" value={count} min={1} max={20} editable onChange={setCount} />
          </span>
        )}
        <button type="button" className="secondary-button" disabled={!chosen} onClick={addFromSheet}>
          <Icon name="link" size={14} />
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
      </div>
      <p className="text-muted initiative__hint">
        Characters stay synced with their stat sheet (HP, status effects, concentration). Creatures use their sheet as a
        template, so each copy tracks its own hit points.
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
