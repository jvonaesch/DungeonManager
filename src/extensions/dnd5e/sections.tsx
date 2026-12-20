import { useMemo, useState, type DragEvent } from 'react';
import { LinkIcon } from '../../features/library/LinkIcon';
import { Icon } from '../../icons/Icon';
import { ConcentrationMark } from '../../features/stat-sheet/ConcentrationMark';
import { FoldToggle } from '../../features/stat-sheet/FoldToggle';
import { copyItem, moveItems, useFoldedRows } from '../../features/stat-sheet/foldRows';
import { insertAttack } from '../../features/stat-sheet/attackDrag';
import { RowMenu } from '../../features/stat-sheet/RowMenu';
import { asHealingAction, hasSpellAttackDamage, spellAttack } from '../../features/stat-sheet/itemAttack';
import {
  nameEditable as spellNameEditable,
  sourceOf as spellSourceOf,
  writeSource as writeSpellSource,
} from '../../features/spell-list/spellSource';
import { useRowReorder } from '../../features/stat-sheet/useRowReorder';
import { type AbilityKey, type Spell, type StatSheet } from '../../types/statSheet';
import { d20 } from '../../features/dice/dice';
import { parseNotation } from '../../features/dice/notation';
import {
  ABILITY_NAMES,
  ABILITY_ORDER,
  derivedProficiencyBonus,
  formatModifier,
  initiativeBonus,
  isSkillSet,
  passivePerception,
  proficiencyOf,
  isSaveSet,
  savingThrowBonus,
  savingThrowProficiency,
  withSaveOverride,
  skillBonus,
  skillProficiency,
  SKILLS,
  spellAttackBonus,
  spellSaveDc,
  withSkillOverride,
} from '../../features/stat-sheet/abilities';
import {
  AddButton,
  DeathSavesTrack,
  DoneButton,
  NumberField,
  Pips,
  RemoveButton,
  Rollable,
  RollableNotation,
  TextField,
} from '../../features/stat-sheet/fields';
import { MarkdownField } from '../../features/text/MarkdownField';
import { useFocusNew } from '../../features/stat-sheet/useFocusNew';
import { useRowEdit } from '../../features/stat-sheet/useRowEdit';
import { HitDiceRows } from '../../features/stat-sheet/HitDiceRows';
import { openSpellLibrary } from '../../features/library/libraryPicker';
import { layoutLinkMenu, linkMenuParts } from '../../features/library/linkMenuLayout';
import { spellCardEntries, useSameNameCards } from '../../features/library/cardFileLinks';
import { LinkedName } from '../../features/library/LinkedName';
import { useDecoupleMissing } from '../../features/library/useDecoupleMissing';
import {
  SPELL_DETAIL_KEYS,
  SPELL_DETAIL_LABELS,
  SPELL_LEVEL_NAMES,
  spellDetailRows,
  useSpellLibrary,
} from '../../features/library/spellLibrary';
import { useSpellLookup } from '../../features/spell-list/useSpellLookup';
import { globalLink, isSynced, libraryLink, linkSource, resolveSpell } from '../../features/spell-list/spellLinks';
import { spellLinkItems } from '../../features/spell-list/spellLinkMenu';
import {
  SHEET_SPELL_DRAG_TYPE,
  SPELL_DRAG_TYPE,
  readSpellDrag,
  spellForSheet,
  takeSheetSpellLink,
} from '../../features/spell-list/spellListEdits';
import { saveToLibraryEntries } from '../../features/library/useSaveToLibrary';
import { insertLinked, keepPrepared, mergeLinked } from '../../features/stat-sheet/sheetDrop';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { plainName } from '../../features/stat-sheet/equipment';
import { InlineMarkdown } from '../../features/text/TextView';
import { InlineField } from '../../features/text/InlineField';
import '../../styles/stat-sheet.css';
import { Card, ProficiencyMark, Stat } from '../../features/stat-sheet/sheetParts';
import type { SheetContext, SheetSection } from '../../systems/types';

const SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];

/** A listed spell as a spell of a sheet, without its list id; only a link to a library stays (a dragged library entry). */
function withoutId(spell: Parameters<typeof spellForSheet>[0]) {
  const { id: _id, prepared: _prepared, link, ...rest } = spell;
  void _id;
  void _prepared;
  return link?.library || link?.global ? { ...rest, link } : rest;
}

/** Edit mode: whether un-set saving throws and skills are listed in view mode. */
function UnsetProficienciesSection({ sheet, edit, set }: SheetContext) {
  return (
    <>
      {edit && (
        <label className="sheet__inline sheet__unset">
          <span className="text-muted">Un-set proficiencies in view mode</span>
          <select
            className="text-input"
            value={
              sheet.showUnsetProficiencies === undefined ? 'default' : sheet.showUnsetProficiencies ? 'show' : 'hide'
            }
            onChange={(e) =>
              set({ showUnsetProficiencies: e.target.value === 'default' ? undefined : e.target.value === 'show' })
            }
          >
            <option value="show">Show</option>
            <option value="hide">Hide</option>
            <option value="default">Default from Settings</option>
          </select>
        </label>
      )}
    </>
  );
}

/** Saving throws: proficiency, manual values and rolls. */
function SavingThrowsSection({ sheet, edit, who, showUnset, set }: SheetContext) {
  return (
    <>
      <Card title="Saving Throws">
        {!showUnset && !ABILITY_ORDER.some((key) => isSaveSet(sheet, key)) && (
          <p className="text-muted sheet__empty">None proficient</p>
        )}
        {edit && (
          <p className="text-muted sheet__hint">
            The number replaces the proficiency bonus for one saving throw. Leave it empty for the automatic value.
          </p>
        )}
        <ul className="checks">
          {ABILITY_ORDER.filter((key) => showUnset || isSaveSet(sheet, key)).map((key) => {
            const proficient = sheet.savingThrowProficiencies.includes(key);
            const bonus = savingThrowBonus(sheet, key);
            const manual = sheet.savingThrowOverrides?.[key];
            return (
              <li key={key} className="check">
                <ProficiencyMark
                  level={proficient ? 1 : 0}
                  editable={edit}
                  manual={manual !== undefined}
                  label={`${ABILITY_NAMES[key]} saving throw proficiency`}
                  onChange={(level) =>
                    set({
                      savingThrowProficiencies: level
                        ? ABILITY_ORDER.filter((k) => k === key || sheet.savingThrowProficiencies.includes(k))
                        : sheet.savingThrowProficiencies.filter((k) => k !== key),
                    })
                  }
                />
                <span className="check__name">{ABILITY_NAMES[key]}</span>
                {edit && (
                  <span className="check__manual">
                    {manual !== undefined ? (
                      <button
                        type="button"
                        className="icon-button check__reset"
                        aria-label={`Use the automatic ${ABILITY_NAMES[key]} saving throw value`}
                        title="Use the automatic value"
                        onClick={() => set(withSaveOverride(sheet, key, undefined))}
                      >
                        <Icon name="close" size={12} />
                      </button>
                    ) : (
                      <span className="check__reset" aria-hidden="true" />
                    )}
                    <NumberField
                      label={`${ABILITY_NAMES[key]} saving throw manual proficiency value`}
                      value={savingThrowProficiency(sheet, key)}
                      blank={manual === undefined}
                      min={-20}
                      max={30}
                      editable
                      onChange={(value) => set(withSaveOverride(sheet, key, value))}
                    />
                  </span>
                )}
                <Rollable
                  dice={d20(bonus)}
                  label={`${who} · ${ABILITY_NAMES[key]} save`}
                  name={`${ABILITY_NAMES[key]} save`}
                >
                  {formatModifier(bonus)}
                </Rollable>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

/** The 18 skills with proficiency or expertise. */
function SkillsSection({ sheet, edit, who, showUnset, set }: SheetContext) {
  return (
    <>
      <Card title="Skills">
        {!showUnset && !SKILLS.some((skill) => isSkillSet(sheet, skill.id)) && (
          <p className="text-muted sheet__empty">None proficient</p>
        )}
        {edit && (
          <p className="text-muted sheet__hint">
            The number replaces the proficiency bonus for one skill, e.g. half proficiency. Leave it empty for the
            automatic value.
          </p>
        )}
        <ul className="checks">
          {SKILLS.filter((skill) => showUnset || isSkillSet(sheet, skill.id)).map((skill) => {
            const bonus = skillBonus(sheet, skill);
            const manual = sheet.skillOverrides?.[skill.id];
            return (
              <li key={skill.id} className="check">
                <ProficiencyMark
                  level={sheet.skills[skill.id] ?? 0}
                  editable={edit}
                  expertise
                  manual={manual !== undefined}
                  label={`${skill.name} proficiency`}
                  onChange={(level) => {
                    const skills = { ...sheet.skills };
                    if (level) skills[skill.id] = level;
                    else delete skills[skill.id];
                    set({ skills });
                  }}
                />
                <span className="check__name">
                  {skill.name} <span className="text-muted">({skill.ability.toUpperCase()})</span>
                </span>
                {edit && (
                  <span className="check__manual">
                    {/* The reset button sits left of the field, and its space is kept free when there is
                            no manual value, so the row never shifts. */}
                    {manual !== undefined ? (
                      <button
                        type="button"
                        className="icon-button check__reset"
                        aria-label={`Use the automatic ${skill.name} value`}
                        title="Use the automatic value"
                        onClick={() => set(withSkillOverride(sheet, skill.id, undefined))}
                      >
                        <Icon name="close" size={12} />
                      </button>
                    ) : (
                      <span className="check__reset" aria-hidden="true" />
                    )}
                    <NumberField
                      label={`${skill.name} manual proficiency value`}
                      value={skillProficiency(sheet, skill.id)}
                      blank={manual === undefined}
                      min={-20}
                      max={30}
                      editable
                      onChange={(value) => set(withSkillOverride(sheet, skill.id, value))}
                    />
                  </span>
                )}
                <Rollable dice={d20(bonus)} label={`${who} · ${skill.name}`} name={skill.name}>
                  {formatModifier(bonus)}
                </Rollable>
              </li>
            );
          })}
        </ul>
      </Card>
    </>
  );
}

/** Initiative: Dexterity modifier plus a bonus. */
function InitiativeSection({ sheet, edit, who, set }: SheetContext) {
  return (
    <>
      <Stat label="Initiative">
        <Rollable
          dice={d20(initiativeBonus(sheet))}
          label={`${who} · Initiative`}
          name="Initiative"
          className="roll--big"
        >
          {formatModifier(initiativeBonus(sheet))}
        </Rollable>
        {edit && (
          <span className="stat__extra">
            <span className="text-muted">Bonus</span>
            <NumberField
              label="Initiative bonus"
              value={sheet.initiativeBonus ?? 0}
              min={-20}
              max={20}
              editable
              onChange={(initiativeBonus) => set({ initiativeBonus })}
            />
          </span>
        )}
      </Stat>
    </>
  );
}

/** Proficiency bonus, derived from level or challenge rating unless set. */
function ProficiencyBonusSection({ sheet, edit, character, set }: SheetContext) {
  return (
    <>
      <Stat label="Proficiency">
        {edit ? (
          <>
            <NumberField
              label="Proficiency bonus"
              value={proficiencyOf(sheet)}
              blank={sheet.proficiencyBonus === undefined}
              min={0}
              max={20}
              editable
              onChange={(proficiencyBonus) => set({ proficiencyBonus })}
            />
            {sheet.proficiencyBonus === undefined ? (
              <span className="stat__extra text-muted" title="Derived from level or challenge rating">
                Auto {formatModifier(proficiencyOf(sheet))}
              </span>
            ) : (
              <button
                type="button"
                className="text-button stat__extra"
                title={
                  derivedProficiencyBonus(sheet) === null
                    ? 'Clear the value'
                    : `Use ${formatModifier(derivedProficiencyBonus(sheet)!)} from ${character ? 'level' : 'challenge rating'}`
                }
                onClick={() => set({ proficiencyBonus: undefined })}
              >
                Auto
              </button>
            )}
          </>
        ) : (
          <span className="num-value">{formatModifier(proficiencyOf(sheet))}</span>
        )}
      </Stat>
    </>
  );
}

/** Hit dice of a character. */
function HitDiceSection({ sheet, edit, live, who, set }: SheetContext) {
  return (
    <>
      <Stat label="Hit Dice" wide>
        <HitDiceRows sheet={sheet} who={who} edit={edit} live={live} set={set} />
      </Stat>
    </>
  );
}

/** Passive Perception. */
function PassivePerceptionSection({ sheet }: SheetContext) {
  return (
    <>
      <Stat label="Passive Perception">
        <span className="num-value">{passivePerception(sheet)}</span>
      </Stat>
    </>
  );
}

/** What the creature concentrates on. */
function ConcentrationSection({ sheet, live, set }: SheetContext) {
  return (
    <>
      <div className="sheet__status-item">
        <h3>Concentration</h3>
        {live ? (
          <span className="concentration">
            <input
              className="text-input"
              aria-label="Concentrating on"
              placeholder="Not concentrating"
              value={sheet.concentration ?? ''}
              onChange={(e) => set({ concentration: e.target.value || null })}
            />
            {sheet.concentration && (
              <button type="button" className="text-button" onClick={() => set({ concentration: null })}>
                End
              </button>
            )}
          </span>
        ) : (
          <span className={sheet.concentration ? '' : 'text-muted'}>{sheet.concentration ?? 'Not concentrating'}</span>
        )}
      </div>
    </>
  );
}

/** Death saves of a character. */
function DeathSavesSection({ sheet, live, set }: SheetContext) {
  return (
    <>
      <div className="sheet__status-item">
        <h3>Death saves</h3>
        <DeathSavesTrack
          saves={sheet.deathSaves ?? { successes: 0, failures: 0 }}
          editable={live}
          onChange={(deathSaves) => set({ deathSaves })}
        />
      </div>
    </>
  );
}

/** Heroic inspiration. */
function InspirationSection({ sheet, live, set }: SheetContext) {
  return (
    <>
      <div className="sheet__status-item">
        <h3>Inspiration</h3>
        <Inspiration value={!!sheet.inspiration} editable={live} onChange={(inspiration) => set({ inspiration })} />
      </div>
    </>
  );
}

/** Race, classes and levels, or challenge rating. */
function IdentitySection({ sheet, edit, set }: SheetContext) {
  return (
    <>
      <Identity sheet={sheet} edit={edit} set={set} />
    </>
  );
}

function Identity({ sheet, edit, set }: { sheet: StatSheet; edit: boolean; set: (patch: Partial<StatSheet>) => void }) {
  const classes = sheet.classes ?? [];
  if (!edit) {
    const parts = [
      sheet.race,
      classes.map((c) => `${c.name} ${c.level}`).join(' / '),
      sheet.kind === 'creature' && sheet.challengeRating ? `CR ${sheet.challengeRating}` : '',
    ].filter(Boolean);
    return (
      <p className="sheet__subtitle text-muted">
        {parts.join(' · ') || (sheet.kind === 'creature' ? 'Creature' : 'Character')}
      </p>
    );
  }
  return (
    <div className="sheet__identity-edit">
      <label className="sheet__inline">
        <span className="text-muted">Kind</span>
        <select
          className="text-input"
          value={sheet.kind}
          onChange={(e) => set({ kind: e.target.value as StatSheet['kind'] })}
        >
          <option value="character">Character</option>
          <option value="creature">Creature</option>
        </select>
      </label>
      <TextField
        label="Race"
        placeholder="Race or type"
        value={sheet.race ?? ''}
        editable
        onChange={(race) => set({ race: race || undefined })}
        className="sheet__short-input"
      />
      {sheet.kind === 'creature' ? (
        <TextField
          label="Challenge rating"
          placeholder="CR, e.g. 1/4"
          value={sheet.challengeRating ?? ''}
          editable
          onChange={(challengeRating) => set({ challengeRating: challengeRating || undefined })}
          className="sheet__short-input"
        />
      ) : (
        <span className="sheet__classes">
          {classes.map((c, i) => (
            <span key={i} className="sheet__class">
              <TextField
                label="Class"
                value={c.name}
                editable
                onChange={(name) => set({ classes: classes.map((x, j) => (j === i ? { ...x, name } : x)) })}
                className="sheet__short-input"
              />
              <NumberField
                label={`${c.name} level`}
                value={c.level}
                min={1}
                max={20}
                editable
                onChange={(level) => set({ classes: classes.map((x, j) => (j === i ? { ...x, level } : x)) })}
              />
              <RemoveButton
                label={`Remove ${c.name || 'class'}`}
                onClick={() => set({ classes: classes.filter((_, j) => j !== i) })}
              />
            </span>
          ))}
          <AddButton onClick={() => set({ classes: [...classes, { name: 'Class', level: 1 }] })}>Class</AddButton>
        </span>
      )}
    </div>
  );
}

/** Heroic inspiration: a star that is filled when the character has it. */
function Inspiration({
  value,
  editable,
  onChange,
}: {
  value: boolean;
  editable: boolean;
  onChange: (value: boolean) => void;
}) {
  const star = <Icon name="star" size={22} />;
  if (!editable)
    return (
      <span className={`inspiration${value ? ' inspiration--on' : ''}`} title={value ? 'Inspired' : 'No inspiration'}>
        {star}
        <span className="dice-roller__sr">{value ? 'Inspired' : 'No inspiration'}</span>
      </span>
    );
  return (
    <button
      type="button"
      className={`inspiration inspiration--button${value ? ' inspiration--on' : ''}`}
      aria-label="Inspiration"
      aria-pressed={value}
      title={value ? 'Inspired (click to use)' : 'No inspiration (click to gain)'}
      onClick={() => onChange(!value)}
    >
      {star}
    </button>
  );
}

const NO_SPELLS: Spell[] = [];

function SpellcastingCard({
  path,
  sheet,
  edit,
  live,
  set,
  who,
}: {
  path: string;
  sheet: StatSheet;
  edit: boolean;
  live: boolean;
  set: (patch: Partial<StatSheet>) => void;
  who: string;
}) {
  const focusNew = useFocusNew();
  // View mode: at most one spell open. Edit mode: each spell's details fold on their own (new spells start open).
  const folds = useFoldedRows();
  const rowEdit = useRowEdit();
  const sc = sheet.spellcasting;
  const spellCards = useSameNameCards(
    'spells',
    (sc?.spells ?? NO_SPELLS).filter((x) => !x.link).map((x) => x.name),
  );
  const moveSpell = (from: number, to: number) => {
    if (!sc) return;
    rowEdit.reset();
    folds.move(from, to);
    set({ spellcasting: { ...sc, spells: moveItems(sc.spells, from, to) } });
  };
  // Spells that link to a library spell or a spell of a spell list show the content of their source (see Spell Links).
  const lookup = useSpellLookup(sc?.spells ?? NO_SPELLS);
  const shown = useMemo(() => (sc?.spells ?? NO_SPELLS).map((s) => resolveSpell(s, lookup)), [sc?.spells, lookup]);
  const campaignSpellsLoaded = useSpellLibrary((s) => s.loaded);
  // A spell whose source is gone (deleted from the library or its spell list) keeps its content and loses the link.
  useDecoupleMissing(
    sc?.spells ?? NO_SPELLS,
    (link) => linkSource(link, lookup),
    campaignSpellsLoaded,
    live,
    (gone) =>
      sc &&
      set({
        spellcasting: {
          ...sc,
          spells: sc.spells.map((x, j) => {
            if (!gone.includes(j)) return x;
            const { link: _link, ...own } = x;
            void _link;
            return own;
          }),
        },
      }),
  );
  // View mode groups the spells by level, so a spell can only be dropped onto one of the same level there.
  const reorderSpell = (from: number, to: number) => {
    if (!edit && shown[from]?.level !== shown[to]?.level) return;
    moveSpell(from, to);
  };
  /** Ctrl / Cmd while dropping a spell on another one duplicates it there (as an own spell, unlinked). */
  const copySpell = (from: number, to: number) => {
    if (!sc) return;
    if (!edit && shown[from]?.level !== shown[to]?.level) return;
    folds.copied(from, to);
    set({ spellcasting: { ...sc, spells: copyItem(sc.spells, from, to) } });
  };
  const spellDrag = useRowReorder(sc?.spells.length ?? 0, reorderSpell, copySpell, {
    types: [SPELL_DRAG_TYPE],
    enabled: live && !!sc,
    take: (_type, text, at) => {
      const dragged = readSpellDrag(text);
      if (!dragged || !sc) return;
      const spell = dragged.file ? spellForSheet(dragged.spell, dragged.file) : withoutId(dragged.spell);
      set({ spellcasting: { ...sc, spells: insertLinked(sc.spells, spell, at, keepPrepared) } });
    },
  });
  /** Drag handle props of spell `i`: reorders, and dragged onto a spell list it is copied there and linked to it. */
  const spellHandle = (i: number) => {
    const handle = spellDrag.handleProps(i);
    return {
      ...handle,
      onDragStart: (e: DragEvent) => {
        handle.onDragStart(e);
        e.dataTransfer.setData(SHEET_SPELL_DRAG_TYPE, JSON.stringify({ file: path, index: i, spell: shown[i] }));
        e.dataTransfer.effectAllowed = 'copyMove';
      },
      onDragEnd: () => {
        handle.onDragEnd();
        const link = takeSheetSpellLink(path, i);
        if (link && sc)
          set({ spellcasting: { ...sc, spells: sc.spells.map((x, j) => (j === i ? { ...x, link } : x)) } });
      },
    };
  };
  /** A list spell dropped on the spells is added as a spell linked to it. */
  const [listDrop, setListDrop] = useState(false);
  if (!sc) {
    if (!edit) return null;
    return (
      <Card title="Spellcasting" accepts="spell">
        <AddButton onClick={() => set({ spellcasting: { ability: 'int', slots: [], spells: [] } })}>
          Add spellcasting
        </AddButton>
      </Card>
    );
  }
  const update = (patch: Partial<typeof sc>) => set({ spellcasting: { ...sc, ...patch } });
  const setSpell = (i: number, patch: Partial<Spell>) =>
    update({ spells: sc.spells.map((s, j) => (j === i ? { ...s, ...patch } : s)) });
  const removeSpell = (i: number) => {
    folds.remove(i);
    rowEdit.reset();
    update({ spells: sc.spells.filter((_, j) => j !== i) });
  };
  const attack = spellAttackBonus(sheet, sc.ability);
  /** The link options of spell `i` for `layoutLinkMenu` (see Library Links#Right-click menu). */
  const spellLinkParts = (own: Spell, i: number) => {
    const apply = (next: Spell) => setSpell(i, next);
    return {
      ...linkMenuParts(spellLinkItems(own, lookup, apply), !!own.link),
      fileLinks: spellCardEntries(own, spellCards[own.name.trim().toLocaleLowerCase()], apply),
    };
  };
  /** *Add player action* (submenu *Attack roll* / *Healing action*): an attack (or healing action) made from the spell's damage text, for spells that have one (see itemAttack.ts). */
  const spellAttackEntries = (spell: Spell): MenuEntry[] => {
    if (!live || !hasSpellAttackDamage(sheet, spell)) return [];
    const add = (healing: boolean) => () => {
      const made = spellAttack(sheet, spell);
      if (made)
        set({ attacks: insertAttack(sheet.attacks, sheet.attacks.length, healing ? asHealingAction(made) : made) });
    };
    return [
      {
        label: 'Player action from spell',
        icon: 'plus',
        submenu: [
          { label: 'Attack roll', icon: 'sword', onSelect: add(false) },
          { label: 'Healing action', icon: 'heal', onSelect: add(true) },
        ],
      },
    ];
  };
  const levels = [...new Set(shown.map((s) => s.level))].sort((a, b) => a - b);
  const slots = [...sc.slots].sort((a, b) => a.level - b.level);

  /** The edit form of spell `i` (all spells in edit mode, one spell while it is edited from its right-click menu). */
  const startSpellEdit = (i: number) => {
    folds.expand(i);
    rowEdit.start(i);
  };
  /** Right-click *Add spell* in view mode: a new level 1 spell opens in its edit form. */
  const addSpell = () => {
    const i = sc.spells.length;
    focusNew.request(`spell:${i}`);
    update({ spells: [...sc.spells, { name: '', level: 1 }] });
    startSpellEdit(i);
  };
  const editRow = (own: Spell, i: number) => {
    const spell = shown[i];
    const synced = isSynced(own);
    // A synced spell is edited at its source (see Spell Links); one whose source can't be found is read-only.
    const source = synced ? spellSourceOf(own, lookup) : undefined;
    const fields = !synced || !!source;
    const change = (patch: Partial<Spell>) => (source ? void writeSpellSource(source, patch) : setSpell(i, patch));
    const handle = spellHandle(i);
    return (
      <li
        key={i}
        className={`spell spell--edit${folds.isExpanded(i) ? ' spell--expanded' : ''}${spellDrag.rowClass(i)}`}
        data-row={`spell:${i}`}
        {...spellDrag.rowProps(i)}
      >
        <div className="spell__head">
          <FoldToggle
            expanded={folds.isExpanded(i)}
            name={plainName(spell.name) || 'spell'}
            onToggle={() => folds.toggle(i)}
          />
          {synced && (!source || !spellNameEditable(source)) ? (
            <span className="spell__name spell__name--linked">
              <LinkedName kind="spells" link={own.link}>
                {plainName(spell.name)}
              </LinkedName>
            </span>
          ) : (
            <InlineField
              path={path}
              label="Spell name"
              className="spell__name-input"
              value={spell.name}
              editable
              focusRef={focusNew.ref(`spell:${i}`)}
              onChange={(name) => change({ name })}
            />
          )}
          {own.link && <LinkIcon link={own.link} kind="spells" />}
          <span className="attack__field">
            <span className="text-muted">Level</span>
            <NumberField
              label={`${plainName(spell.name)} level`}
              value={spell.level}
              min={0}
              max={9}
              editable={fields}
              onChange={(level) => change({ level })}
            />
          </span>
          <RowMenu
            entry={spell}
            noun="spell"
            library={useSpellLibrary}
            index={i}
            count={sc.spells.length}
            onMove={moveSpell}
            handleProps={handle}
            extraItems={spellAttackEntries(spell)}
            link={spellLinkParts(own, i)}
            onSaved={(scope) =>
              !own.link &&
              setSpell(i, {
                link: scope === 'global' ? globalLink(spell.name.trim()) : libraryLink(spell.name.trim()),
              })
            }
            onRemove={() => removeSpell(i)}
          />
          {!edit && <DoneButton label="Done editing spell" onClick={rowEdit.stop} />}
        </div>
        {folds.isExpanded(i) && !fields && (
          <>
            {spellDetailRows(spell).length > 0 && (
              <dl className="spell__details">
                {spellDetailRows(spell).map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-muted">{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
            <MarkdownField
              path={path}
              label={`${plainName(spell.name)} description`}
              value={spell.description ?? ''}
              editable={false}
              empty="No description"
              compact
            />
            <p className="text-muted spell__linked-note">
              Updates from its source. Switch that off in the spell's menu to edit a copy.
            </p>
          </>
        )}
        {folds.isExpanded(i) && fields && (
          <>
            <div className="spell__details-edit">
              <TextField
                label={`${plainName(spell.name)} damage`}
                placeholder="Roll, e.g. 8d6"
                value={spell.damage ?? ''}
                invalid={!!spell.damage && !parseNotation(spell.damage).ok}
                editable
                onChange={(damage) => change({ damage: damage || undefined })}
                className="sheet__short-input"
              />
              {SPELL_DETAIL_KEYS.map((key) => (
                <TextField
                  key={key}
                  label={`${plainName(spell.name)} ${SPELL_DETAIL_LABELS[key].toLowerCase()}`}
                  placeholder={SPELL_DETAIL_LABELS[key]}
                  value={spell[key] ?? ''}
                  editable
                  onChange={(value) => change({ [key]: value || undefined })}
                />
              ))}
              <label className="sheet__inline">
                <input
                  type="checkbox"
                  checked={!!spell.concentration}
                  onChange={(e) => change({ concentration: e.target.checked || undefined })}
                />
                Concentration
              </label>
            </div>
            <MarkdownField
              path={path}
              label={`${plainName(spell.name)} description`}
              placeholder="Description (markdown)"
              value={spell.description ?? ''}
              editable
              compact
              onChange={(description) => change({ description: description || undefined })}
            />
          </>
        )}
      </li>
    );
  };

  return (
    <Card
      title="Spellcasting"
      accepts="spell"
      onAdd={live && !edit ? [{ label: 'New spell', onSelect: addSpell }] : undefined}
    >
      <div className="spell-stats">
        <span className="stat__inline">
          <span className="text-muted">Ability</span>
          {edit ? (
            <select
              className="text-input"
              aria-label="Spellcasting ability"
              value={sc.ability}
              onChange={(e) => update({ ability: e.target.value as AbilityKey })}
            >
              {ABILITY_ORDER.map((k) => (
                <option key={k} value={k}>
                  {ABILITY_NAMES[k]}
                </option>
              ))}
            </select>
          ) : (
            <strong>{ABILITY_NAMES[sc.ability]}</strong>
          )}
        </span>
        <span className="stat__inline">
          <span className="text-muted">Save DC</span>
          <strong>{spellSaveDc(sheet, sc.ability)}</strong>
        </span>
        <span className="stat__inline">
          <span className="text-muted">Attack</span>
          <Rollable dice={d20(attack)} label={`${who} · Spell attack`} name="Spell attack">
            {formatModifier(attack)}
          </Rollable>
        </span>
        {edit && <RemoveButton label="Remove spellcasting" onClick={() => set({ spellcasting: undefined })} />}
      </div>

      {(slots.length > 0 || edit) && (
        <div className="slots">
          <h4 className="sheet__subhead">Spell slots</h4>
          <ul className="slots__list">
            {slots.map((slot) => {
              const setSlot = (patch: Partial<typeof slot>) =>
                update({ slots: sc.slots.map((s) => (s.level === slot.level ? { ...s, ...patch } : s)) });
              return (
                <li key={slot.level} className="slot">
                  <span className="slot__head">
                    {edit ? (
                      <select
                        className="text-input slot__level"
                        aria-label={`Level of the level ${slot.level} slots`}
                        value={slot.level}
                        onChange={(e) => setSlot({ level: Number(e.target.value) })}
                      >
                        {SLOT_LEVELS.filter((l) => l === slot.level || !sc.slots.some((s) => s.level === l)).map(
                          (l) => (
                            <option key={l} value={l}>
                              Level {l}
                            </option>
                          ),
                        )}
                      </select>
                    ) : (
                      <span className="slot__level">
                        Level {slot.level}
                        {slot.recharge === 'short' && (
                          <span className="text-muted slot__recharge" title="Comes back on a short rest">
                            {' '}
                            · Short rest
                          </span>
                        )}
                      </span>
                    )}
                    {edit && (
                      <>
                        <NumberField
                          label={`Level ${slot.level} slots`}
                          value={slot.max}
                          min={0}
                          max={9}
                          editable
                          onChange={(max) => setSlot({ max, used: Math.min(slot.used, max) })}
                        />
                        <select
                          className="text-input slot__recharge-select"
                          aria-label={`Level ${slot.level} slots recharge`}
                          value={slot.recharge ?? 'long'}
                          onChange={(e) => setSlot({ recharge: e.target.value === 'short' ? 'short' : undefined })}
                        >
                          <option value="long">Long rest</option>
                          <option value="short">Short rest</option>
                        </select>
                        <RemoveButton
                          label={`Remove level ${slot.level} slots`}
                          onClick={() => update({ slots: sc.slots.filter((s) => s.level !== slot.level) })}
                        />
                      </>
                    )}
                  </span>
                  <Pips
                    max={slot.max}
                    used={slot.used}
                    editable={live}
                    name={`a level ${slot.level} slot`}
                    label={`Level ${slot.level} slots: ${slot.max - slot.used} of ${slot.max} left`}
                    onChange={(used) => setSlot({ used })}
                  />
                </li>
              );
            })}
          </ul>
          {edit && slots.length < 9 && (
            <AddButton
              onClick={() => {
                const level = SLOT_LEVELS.find((l) => !sc.slots.some((s) => s.level === l))!;
                update({ slots: [...sc.slots, { level, max: 2, used: 0 }] });
              }}
            >
              Add slot level
            </AddButton>
          )}
        </div>
      )}

      <div
        className={`spells${listDrop ? ' spells--drop' : ''}`}
        onDragOver={(e) => {
          if (!live || !e.dataTransfer.types.includes(SPELL_DRAG_TYPE)) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = 'copy';
          setListDrop(true);
        }}
        onDragLeave={(e) => !e.currentTarget.contains(e.relatedTarget as Node | null) && setListDrop(false)}
        onDrop={(e: DragEvent) => {
          setListDrop(false);
          if (!live || !e.dataTransfer.types.includes(SPELL_DRAG_TYPE)) return;
          e.preventDefault();
          const dragged = readSpellDrag(e.dataTransfer.getData(SPELL_DRAG_TYPE));
          if (dragged)
            update({
              // From the library (no file) the spell keeps its library link (or is a plain copy when it has none).
              // One named exactly like an own spell links that spell instead of being added.
              spells: mergeLinked(
                sc.spells,
                [dragged.file ? spellForSheet(dragged.spell, dragged.file) : withoutId(dragged.spell)],
                keepPrepared,
              ),
            });
        }}
      >
        {edit ? (
          <ul className="spells__list">{sc.spells.map((own, i) => editRow(own, i))}</ul>
        ) : (
          levels.map((level) => (
            <div key={level} className="spells__level">
              <h4 className="sheet__subhead">{SPELL_LEVEL_NAMES[level]}</h4>
              <ul className="spells__list">
                {shown
                  .map((spell, i) => ({ spell, i }))
                  .filter(({ spell }) => spell.level === level)
                  .map(({ spell, i }) =>
                    rowEdit.is(i) ? (
                      editRow(sc.spells[i], i)
                    ) : (
                      <li
                        key={i}
                        className={`spell${spellDrag.rowClass(i)}`}
                        data-row={`spell:${i}`}
                        title={live ? 'Drag to reorder within the level, or onto a spell list' : undefined}
                        {...(live ? { ...spellDrag.rowProps(i), ...spellHandle(i) } : {})}
                        onContextMenu={(e) => {
                          if (!live) return;
                          e.preventDefault();
                          // Up and down move past the neighbouring spell of the same level (the level is the group).
                          const same = shown.flatMap((x, j) => (x.level === spell.level ? [j] : []));
                          const at = same.indexOf(i);
                          openMenu(
                            { x: e.clientX, y: e.clientY },
                            [
                              { label: 'Edit spell', icon: 'pencil', onSelect: () => startSpellEdit(i) },
                              ...layoutLinkMenu({
                                ...spellLinkParts(sc.spells[i], i),
                                saves: saveToLibraryEntries(
                                  sc.spells[i],
                                  useSpellLibrary,
                                  (scope) =>
                                    !sc.spells[i].link &&
                                    setSpell(i, {
                                      link:
                                        scope === 'global'
                                          ? globalLink(spell.name.trim())
                                          : libraryLink(spell.name.trim()),
                                    }),
                                ),
                              }),
                              ...spellAttackEntries(spell),
                              'separator',
                              { label: 'New spell', icon: 'plus', onSelect: addSpell },
                              'separator',
                              {
                                label: 'Move up',
                                icon: 'chevron-up',
                                disabled: at <= 0,
                                onSelect: () => moveSpell(i, same[at - 1]),
                              },
                              {
                                label: 'Move down',
                                icon: 'chevron-down',
                                disabled: at >= same.length - 1,
                                onSelect: () => moveSpell(i, same[at + 1]),
                              },
                              'separator',
                              { label: 'Remove spell', icon: 'trash', danger: true, onSelect: () => removeSpell(i) },
                            ],
                            `${plainName(spell.name)} options`,
                          );
                        }}
                      >
                        <details open={folds.open === i}>
                          <summary
                            onClick={(e) => {
                              // Controlled: opening one spell closes the others.
                              e.preventDefault();
                              folds.toggleOpen(i);
                            }}
                          >
                            <Icon name="chevron-right" size={12} className="icon spell__chevron" />
                            <span className="spell__name">
                              {sc.spells[i].link ? (
                                <LinkedName kind="spells" link={sc.spells[i].link}>
                                  {plainName(spell.name)}
                                </LinkedName>
                              ) : (
                                <InlineMarkdown path={path} text={spell.name} />
                              )}
                            </span>
                            {sc.spells[i].link && <LinkIcon link={sc.spells[i].link} kind="spells" />}
                          </summary>
                          {spellDetailRows(spell).length > 0 && (
                            <dl className="spell__details">
                              {spellDetailRows(spell).map(([label, value]) => (
                                <div key={label}>
                                  <dt className="text-muted">{label}</dt>
                                  <dd>{value}</dd>
                                </div>
                              ))}
                            </dl>
                          )}
                          <MarkdownField
                            path={path}
                            label={`${plainName(spell.name)} description`}
                            value={spell.description ?? ''}
                            editable={false}
                            empty="No description"
                            compact
                          />
                        </details>
                        {/* The roll comes first, left of the Concentrate button. */}
                        {spell.damage && (
                          <RollableNotation
                            notation={spell.damage}
                            label={`${who} · ${plainName(spell.name)}`}
                            name={spell.name}
                          />
                        )}
                        {spell.concentration && (
                          <ConcentrationMark
                            spell={plainName(spell.name)}
                            active={sheet.concentration === plainName(spell.name)}
                            editable={live}
                            onChange={(concentration) => set({ concentration })}
                          />
                        )}
                      </li>
                    ),
                  )}
              </ul>
            </div>
          ))
        )}
        {!edit && sc.spells.length === 0 && <p className="text-muted sheet__empty">No spells</p>}
        {edit && (
          <div className="sheet__add-row">
            <AddButton
              onClick={() => {
                focusNew.request(`spell:${sc.spells.length}`);
                folds.expand(sc.spells.length);
                update({ spells: [...sc.spells, { name: '', level: 1 }] });
              }}
            >
              Add spell
            </AddButton>
            <button
              type="button"
              className="text-button sheet__add"
              onClick={() => openSpellLibrary((spell) => update({ spells: [...sc.spells, spell] }))}
            >
              <Icon name="book" size={14} />
              Add spell from library
            </button>
          </div>
        )}
      </div>
    </Card>
  );
}

/**
 * The sheet sections of the D&D 5e extension, placed by the D&D layout (see `dnd5eSystem.layout`).
 * See docs/concepts/Game Systems.md#D&D 5e
 */
export const DND5E_SECTIONS: Record<string, SheetSection> = {
  'dnd5e.identity': { Component: IdentitySection },
  'dnd5e.initiative': { Component: InitiativeSection },
  /** Creatures show it only in edit mode (their bonus follows the challenge rating). */
  'dnd5e.proficiency': { Component: ProficiencyBonusSection, visible: ({ edit, character }) => edit || character },
  /** Creatures have no hit dice of their own to track. */
  'dnd5e.hitDice': { Component: HitDiceSection, visible: ({ character }) => character },
  'dnd5e.passivePerception': { Component: PassivePerceptionSection },
  'dnd5e.concentration': { Component: ConcentrationSection },
  'dnd5e.deathSaves': {
    Component: DeathSavesSection,
    visible: ({ character, sheet }) => character || !!sheet.deathSaves,
  },
  'dnd5e.inspiration': {
    Component: InspirationSection,
    visible: ({ character, sheet }) => character || !!sheet.inspiration,
  },
  'dnd5e.unsetProficiencies': { Component: UnsetProficienciesSection, visible: ({ edit }) => edit },
  'dnd5e.savingThrows': { Component: SavingThrowsSection },
  'dnd5e.skills': { Component: SkillsSection },
  'dnd5e.spellcasting': { Component: SpellcastingCard },
};
