import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { LinkIcon } from '../library/LinkIcon';
import { choose } from '../../app/dialogs/confirmStore';
import { Icon } from '../../icons/Icon';
import { ConcentrationMark } from './ConcentrationMark';
import { FoldToggle } from './FoldToggle';
import { ITEM_FIELDS } from '../items/itemFields';
import { copyItem, moveItems, useFoldedRows } from './foldRows';
import {
  ATTACK_DRAG_TYPE,
  HEALING_DRAG_TYPE,
  endAttackDrag,
  insertAttack,
  isOwnAttackDrag,
  markAttackTaken,
  startAttackDrag,
  readAttackDrag,
  withoutAttack,
} from './attackDrag';
import { moveOrCopy } from '../workspace/dragCopy';
import { RowMenu } from './RowMenu';
import { asHealingAction, hasAttackDamage, hasSpellAttackDamage, itemAttack, spellAttack } from './itemAttack';
import {
  nameEditable as spellNameEditable,
  sourceOf as spellSourceOf,
  writeSource as writeSpellSource,
} from '../spell-list/spellSource';
import { useRowReorder } from './useRowReorder';
import {
  COIN_KEYS,
  type AbilityKey,
  type Attack,
  type Currency,
  type EquipmentItem,
  type Feature,
  type Resource,
  type Spell,
  type StatSheet,
} from '../../types/statSheet';
import { d20 } from '../dice/dice';
import { parseNotation } from '../dice/notation';
import {
  ABILITY_NAMES,
  ABILITY_ORDER,
  derivedProficiencyBonus,
  formatModifier,
  initiativeBonus,
  isSkillSet,
  modifierOf,
  passivePerception,
  proficiencyOf,
  isSaveSet,
  savingThrowBonus,
  savingThrowProficiency,
  withSaveOverride,
  showsUnsetProficiencies,
  skillBonus,
  skillProficiency,
  SKILLS,
  spellAttackBonus,
  spellSaveDc,
  withHitPoints,
  withSkillOverride,
} from './abilities';
import {
  AddButton,
  DeathSavesTrack,
  DoneButton,
  NumberField,
  Pips,
  RemoveButton,
  Rollable,
  RollableNotation,
  TagList,
  TextField,
} from './fields';
import { NotesPanel } from './MarkdownNotes';
import { MarkdownField } from '../text/MarkdownField';
import { useFocusNew } from './useFocusNew';
import { useRowEdit } from './useRowEdit';
import { UseContext, type UseApi } from '../uses/useContext';
import { spendOnSheet, spentOnSheet } from '../uses/useCode';
import { useDocuments } from '../documents/documentStore';
import { PortraitField } from './PortraitField';
import { DRAG_TYPE, draggedPaths } from '../campaign/actions';
import { useSheetBodyDrop } from './useSheetBodyDrop';
import type { ItemFile } from '../../types/item';
import { useNameField } from '../documents/namedFiles';
import { TitleField } from '../documents/TitleField';
import { usePortraitBanner } from './portraitBanner';
import { useUi } from '../../app/uiStore';
import { restMessage, restSheet, type RestKind } from './rest';
import { ShortRestDialog } from './ShortRestDialog';
import { canSpendHitDice, type HitDiceSpent } from './hitDice';
import { HitDiceRows } from './HitDiceRows';
import { RestButtons } from './RestButtons';
import { useTimedNote } from './useTimedNote';
import { useSettings, type SheetMode } from '../settings/settingsStore';
import { openFeatureLibrary, openItemLibrary, openSpellLibrary } from '../library/libraryPicker';
import { useFeatureLibrary } from '../library/featureLibrary';
import { useFeatureLookup } from '../features/useFeatureLookup';
import { featureNameEditable, featureSourceOf, writeFeatureSource } from '../features/featureSource';
import { itemLinkWhere } from '../items/itemLinks';
import { itemNameEditable, itemSourceOf, writeItemSource } from '../items/itemSource';
import {
  featureLinkSource,
  globalFeatureLink,
  isFeatureSynced,
  libraryFeatureLink,
  linkedSheetFeature,
  resolveFeature,
} from '../features/featureLinks';
import { featureLinkEntries } from '../features/featureLinkMenu';
import { layoutLinkMenu, linkMenuParts } from '../library/linkMenuLayout';
import { featureCardEntries, spellCardEntries, useSameNameCards } from '../library/cardFileLinks';
import { LinkedName } from '../library/LinkedName';
import { CollapsibleMarkdown } from '../text/CollapsibleMarkdown';
import { useDecoupleMissing } from '../library/useDecoupleMissing';
import {
  SPELL_DETAIL_KEYS,
  SPELL_DETAIL_LABELS,
  SPELL_LEVEL_NAMES,
  spellDetailRows,
  useSpellLibrary,
} from '../library/spellLibrary';
import { useSheetLibrary } from '../library/sheetLibrary';
import { useSpellLookup } from '../spell-list/useSpellLookup';
import { globalLink, isSynced, libraryLink, linkSource, resolveSpell } from '../spell-list/spellLinks';
import { spellLinkItems } from '../spell-list/spellLinkMenu';
import {
  SHEET_SPELL_DRAG_TYPE,
  SPELL_DRAG_TYPE,
  readSpellDrag,
  spellForSheet,
  takeSheetSpellLink,
} from '../spell-list/spellListEdits';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE, readFeatureDrag, readItemDrag, sheetItem } from '../cards/cardEdits';
import {
  cardLink,
  globalItemLink,
  isItemSynced,
  itemFileLink,
  libraryItemLink,
  itemLinkSource,
  linkedSheetItem,
  resolveItem,
  syncedLibraryOf,
  takeSheetItemLink,
} from '../items/itemLinks';
import { toLibraryItem, useItemLibrary } from '../library/itemLibrary';
import { itemToFile } from '../items/itemToFile';
import { toLibraryFeature } from '../library/featureLibrary';
import { saveToLibraryEntries } from '../library/useSaveToLibrary';
import { ItemStatPills } from '../items/ItemFieldBar';
import { itemFileEntries, itemLinkEntries } from '../items/itemLinkMenu';
import { useItemFileMatches, useItemLookup } from '../items/useItemLookup';
import { insertLinked, keepPrepared, keepQuantity, mergeLinked } from './sheetDrop';
import { combineDrops, useCopyDrop } from '../cards/useCopyDrop';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { findPack } from '../srd/srdApi';
import { useSrdPrefs } from '../srd/srdPrefs';
import { sourceEdition } from '../srd/srdSources';
import { isPack, plainName, unpackItem } from './equipment';
import { InlineMarkdown } from '../text/TextView';
import { InlineField } from '../text/InlineField';
import { EffectRoundsField } from './EffectRoundsField';
import { effectRoundsAfter, isExpired, roundsLeft, withRoundsLeft } from './effectRounds';
import '../../styles/stat-sheet.css';

const SLOT_LEVELS = [1, 2, 3, 4, 5, 6, 7, 8, 9];
/** Most uses a custom resource can have (e.g. 20 ki points at level 20, sorcery points). */
const MAX_RESOURCE = 30;

/**
 * Stat Sheet view: portrait and ability scores on top, the rest of the sheet below.
 * Edit mode unlocks everything; view mode only the live play values. See docs/ui/Stat Sheet View.md
 */
export interface StatSheetViewProps {
  path: string;
  sheet: StatSheet;
  mode: SheetMode;
  /** False for read-only campaigns: nothing can be changed. */
  writable: boolean;
  onChange: (next: StatSheet) => void;
}

/** A listed spell as a spell of a sheet, without its list id; only a link to a library stays (a dragged library entry). */
function withoutId(spell: Parameters<typeof spellForSheet>[0]) {
  const { id: _id, prepared: _prepared, link, ...rest } = spell;
  void _id;
  void _prepared;
  return link?.library || link?.global ? { ...rest, link } : rest;
}

/**
 * A stat sheet. Spending codes in its texts (`` `bonus action` ``, `` `resource: Rage` ``, `` `spell: 3` ``) are buttons
 * that spend them for this character: resources and spell slots on the sheet (the actions of a turn live in an
 * initiative, so their buttons are disabled here). See docs/ui/Markdown Fields.md#Spending buttons
 */
export function StatSheetView(props: StatSheetViewProps) {
  const { sheet, writable, onChange } = props;
  const sheetRef = useRef(sheet);
  useEffect(() => {
    sheetRef.current = sheet;
  });
  // The actions of a turn (action, bonus action, reaction, interaction) exist only in an initiative: their buttons are
  // disabled here. Resources and spell slots are on the sheet and are spent from its buttons.
  const api = useMemo<UseApi | null>(() => {
    if (!writable) return null;
    return {
      spend: (use) => {
        if (use.kind === 'turn') return 'Actions of a turn are spent in an initiative';
        const result = spendOnSheet(sheetRef.current, use);
        if ('error' in result) return result.error;
        onChange(result.sheet);
        return undefined;
      },
      spent: (use) => use.kind !== 'turn' && spentOnSheet(sheetRef.current, use),
      unavailable: (use) => (use.kind === 'turn' ? 'Actions of a turn are spent in an initiative' : undefined),
    };
  }, [writable, onChange]);
  return (
    <UseContext.Provider value={api}>
      <StatSheetBody {...props} />
    </UseContext.Provider>
  );
}

function StatSheetBody({ path, sheet, mode, writable, onChange }: StatSheetViewProps) {
  const edit = writable && mode === 'edit';
  /** Live play values (HP, XP, status effects, concentration, spell slots) stay editable in view mode. */
  const live = writable;
  const set = (patch: Partial<StatSheet>) => onChange({ ...sheet, ...patch });
  const who = sheet.name || 'Unnamed';
  const character = sheet.kind === 'character';
  const showUnsetDefault = useSettings((s) => (character ? s.showUnsetForCharacters : s.showUnsetForCreatures));
  const showUnset = showsUnsetProficiencies(sheet, showUnsetDefault) || edit;
  const setHitPoints = (hitPoints: StatSheet['hitPoints']) => set(withHitPoints(sheet, hitPoints));
  const [restNote, setRestNote] = useTimedNote();
  const [choosingHitDice, setChoosingHitDice] = useState(false);
  /** Takes the rest; on a short rest `spent` holds the hit dice rolled in the short rest popup (already healed). */
  const takeRest = (kind: RestKind, spent?: HitDiceSpent) => {
    const result = restSheet(spent?.sheet ?? sheet, kind);
    if (result.sheet !== sheet) onChange(result.sheet);
    const hitDiceNote = spent?.rolls.length
      ? `Spent ${spent.rolls.length} hit ${spent.rolls.length === 1 ? 'die' : 'dice'} (${spent.rolls
          .map((r) => `d${r.sides}: ${r.value}`)
          .join(', ')}), healed ${spent.healed} HP. `
      : '';
    setRestNote(hitDiceNote + restMessage(kind, result.restored));
  };
  const rest = (kind: RestKind) => {
    // A short rest of a character with hit dice left and hit points missing offers to spend them.
    if (kind === 'short' && canSpendHitDice(sheet)) setChoosingHitDice(true);
    else takeRest(kind);
  };

  const setAttack = (i: number, patch: Partial<Attack>) =>
    set({ attacks: sheet.attacks.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const setFeature = (i: number, patch: Partial<Feature>) =>
    set({ features: sheet.features.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const focusNew = useFocusNew();
  /** Attack details (damage type, notes) fold out on their own in edit mode; new attacks start folded out. */
  const attackFolds = useFoldedRows();
  const attackEdit = useRowEdit();
  const featureEdit = useRowEdit();
  /** Right-click *Edit …* / *Add …* in view mode: the row shows its edit form until it is done. */
  const startAttackEdit = (i: number) => {
    attackFolds.expand(i);
    attackEdit.start(i);
  };
  const startFeatureEdit = (i: number) => {
    featureFolds.expand(i);
    featureEdit.start(i);
  };
  const addAttack = () => {
    const i = sheet.attacks.length;
    focusNew.request(`attack:${i}`);
    set({ attacks: [...sheet.attacks, { name: '', damage: '' }] });
    startAttackEdit(i);
  };
  const addFeature = () => {
    const i = sheet.features.length;
    focusNew.request(`feature:${i}`);
    set({ features: [...sheet.features, { name: '', description: '' }] });
    startFeatureEdit(i);
  };
  /** Features start collapsed: one open at a time in view mode, each on its own in edit mode. */
  const featureFolds = useFoldedRows();
  const moveFeature = (from: number, to: number) => {
    featureFolds.move(from, to);
    set({ features: moveItems(sheet.features, from, to) });
  };
  /** Ctrl / Cmd while dropping a feature on another one duplicates it there. */
  const copyFeature = (from: number, to: number) => {
    featureFolds.copied(from, to);
    set({ features: copyItem(sheet.features, from, to) });
  };
  const moveAttack = (from: number, to: number) => {
    attackFolds.move(from, to);
    set({ attacks: moveItems(sheet.attacks, from, to) });
  };
  /** Ctrl / Cmd while dropping an attack on another one duplicates it there. */
  const copyAttack = (from: number, to: number) => {
    attackFolds.copied(from, to);
    set({ attacks: copyItem(sheet.attacks, from, to) });
  };
  const attackDrag = useRowReorder(sheet.attacks.length, moveAttack, copyAttack);
  const [attackOver, setAttackOver] = useState<false | true | 'heal'>(false);
  /** Attacks dragged from another sheet land before the row they are dropped on (or at the end); Ctrl / Cmd copies. */
  const takeAttack = (e: DragEvent, at: number) => {
    const dragged = readAttackDrag(e.dataTransfer.getData(ATTACK_DRAG_TYPE));
    if (dragged && dragged.file !== path) {
      set({ attacks: insertAttack(sheet.attacks, at, e.shiftKey ? asHealingAction(dragged.attack) : dragged.attack) });
      markAttackTaken();
    }
  };
  const foreignAttack = (e: DragEvent) => live && !isOwnAttackDrag() && e.dataTransfer.types.includes(ATTACK_DRAG_TYPE);
  /** Items (from this or another sheet, a card, the library or the SRD) dropped on the attacks make an attack, see itemAttack.ts. */
  const itemForAttack = (e: DragEvent) => live && e.dataTransfer.types.includes(ITEM_DRAG_TYPE);
  const attackDrop = (at: number) => ({
    onDragOver: (e: DragEvent) => {
      const item = itemForAttack(e);
      if (!item && !foreignAttack(e)) return;
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = item ? 'copy' : moveOrCopy(e);
      setAttackOver(e.shiftKey || e.dataTransfer.types.includes(HEALING_DRAG_TYPE) ? 'heal' : true);
    },
    onDrop: (e: DragEvent) => {
      setAttackOver(false);
      if (itemForAttack(e)) {
        e.preventDefault();
        e.stopPropagation();
        const dragged = readItemDrag(e.dataTransfer.getData(ITEM_DRAG_TYPE));
        if (dragged && hasAttackDamage(dragged.item)) void addAttackFromItem(sheet, set, dragged.item, at, e.shiftKey);
        return;
      }
      if (!foreignAttack(e)) return;
      e.preventDefault();
      e.stopPropagation();
      takeAttack(e, at);
    },
  });
  /** What a drag of attack `i` carries, and how it ends: moved to another sheet (no Ctrl / Cmd), it leaves this one. */
  const attackData = (i: number) => ({
    draggable: live,
    onDragStart: (e: DragEvent) => {
      startAttackDrag();
      attackDrag.handleProps(i).onDragStart(e);
      e.dataTransfer.setData(ATTACK_DRAG_TYPE, JSON.stringify({ file: path, index: i, attack: sheet.attacks[i] }));
      if (sheet.attacks[i].healing) e.dataTransfer.setData(HEALING_DRAG_TYPE, '1');
      e.dataTransfer.effectAllowed = 'copyMove';
    },
    onDragEnd: (e: DragEvent) => {
      attackDrag.handleProps(i).onDragEnd();
      const taken = endAttackDrag();
      if (!taken || e.dataTransfer.dropEffect !== 'move') return;
      const rest = withoutAttack(sheet.attacks, i, sheet.attacks[i]);
      if (rest) {
        attackFolds.remove(i);
        set({ attacks: rest });
      }
    },
  });
  const featureDrag = useRowReorder(sheet.features.length, moveFeature, copyFeature, {
    types: [FEATURE_DRAG_TYPE],
    enabled: live,
    // Dropped between the features (a line shows where); one named like an own feature links that one instead.
    take: (_type, text, at) => {
      const dragged = readFeatureDrag(text);
      if (dragged && dragged.file !== path) set({ features: insertLinked(sheet.features, dragged.feature, at) });
    },
  });
  // Features that link to a library feature or a feature card show the content of their source (see Feature Links).
  const featureLookup = useFeatureLookup(sheet.features);
  const featureCards = useSameNameCards(
    'features',
    sheet.features.filter((f) => !f.link).map((f) => f.name),
  );
  /** The link options of feature `i` for `layoutLinkMenu` (see Library Links#Right-click menu). */
  const featureLinkParts = (own: Feature, i: number) => {
    const apply = (next: Feature) => set({ features: sheet.features.map((f, j) => (j === i ? next : f)) });
    return {
      ...linkMenuParts(featureLinkEntries(own, featureLookup, apply), !!own.link),
      fileLinks: featureCardEntries(own, featureCards[own.name.trim().toLocaleLowerCase()], apply),
    };
  };
  const shownFeatures = useMemo(
    () => sheet.features.map((f) => resolveFeature(f, featureLookup)),
    [sheet.features, featureLookup],
  );
  const campaignFeaturesLoaded = useFeatureLibrary((s) => s.loaded);
  // A feature whose source is gone (deleted from the library or its card index) keeps its content and loses the link.
  useDecoupleMissing(
    sheet.features,
    (link) => featureLinkSource(link, featureLookup),
    campaignFeaturesLoaded,
    live,
    (gone) =>
      set({
        features: sheet.features.map((f, j) => {
          if (!gone.includes(j)) return f;
          const { link: _link, ...own } = f;
          void _link;
          return own;
        }),
      }),
  );
  /** Features dragged from a card index (or another sheet) are copied to the end of the list. */
  const featureDrop = useCopyDrop(FEATURE_DRAG_TYPE, live, (text) => {
    const dragged = readFeatureDrag(text);
    if (dragged && dragged.file !== path) set({ features: mergeLinked(sheet.features, [dragged.feature]) });
  });
  /** What a drag of feature `i` carries so it can be dropped into a card index or another stat sheet (copied there). */
  const featureData = (i: number) => (e: DragEvent) => {
    featureDrop.markOwn();
    e.dataTransfer.setData(FEATURE_DRAG_TYPE, JSON.stringify({ file: path, feature: shownFeatures[i] }));
    e.dataTransfer.effectAllowed = 'copyMove';
  };
  /** Phones: the portrait is a banner the page sweeps over, in view and edit mode (phone.css). */
  const phone = useUi((s) => s.phone);
  const topRef = useRef<HTMLElement>(null);
  /** A sheet just created from the toolbar starts with its name selected; the file follows the name. */
  const nameField = useNameField(path);
  usePortraitBanner(topRef, phone);

  const body = useSheetBodyDrop(path, sheet, live, set);

  return (
    <div
      className={`sheet sheet--${edit ? 'edit' : 'view'}`}
      data-drag-kinds={body.kinds.length ? body.kinds.join(' ') : undefined}
      {...body.props}
    >
      <header className="sheet__top" ref={topRef}>
        <PortraitField
          path={path}
          name={sheet.name}
          image={sheet.portrait}
          editable={edit}
          onChange={(portrait) => set({ portrait })}
        />
        <div className="sheet__identity">
          <div className="sheet__name-row">
            {/* Click to rename; dragging the name drags the sheet, like its file in the sidebar (Stat Sheet View.md#Dragging the name). */}
            <TitleField
              label="Sheet name"
              value={sheet.name}
              fallback="Unnamed"
              editable={live}
              {...nameField}
              onChange={(name) => set({ name })}
              className="sheet__name sheet__name--drag"
              draggable
              title={
                live ? 'Click to rename, drag into an initiative or a party' : 'Drag into an initiative or a party'
              }
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, path);
                e.dataTransfer.effectAllowed = 'copy';
              }}
            />
            {/* Saves the whole sheet as a template; works in view mode and in read-only campaigns too. */}
            <SaveToLibraryButton entry={sheet} library={useSheetLibrary} noun="stat sheet" />
            {live && <RestButtons onRest={rest} />}
          </div>
          <Identity sheet={sheet} edit={edit} set={set} />
          {choosingHitDice && (
            <ShortRestDialog
              characters={[{ id: 'sheet', name: sheet.name.trim() || 'Unnamed', sheet }]}
              onClose={() => setChoosingHitDice(false)}
              onSpend={(_, spent) => onChange(spent)}
              onRest={(results) => {
                setChoosingHitDice(false);
                takeRest('short', results[0]?.spent);
              }}
            />
          )}
          {restNote && (
            <p className="sheet__rest-note text-muted" role="status">
              {restNote}
            </p>
          )}
        </div>
        <ul className="sheet__abilities" aria-label="Ability scores">
          {ABILITY_ORDER.map((key) => {
            const mod = modifierOf(sheet, key);
            return (
              <li key={key} className="ability">
                <span className="ability__name" title={ABILITY_NAMES[key]}>
                  {key.toUpperCase()}
                </span>
                <Rollable
                  dice={d20(mod)}
                  label={`${who} · ${ABILITY_NAMES[key]} check`}
                  name={`${ABILITY_NAMES[key]} check`}
                  className="ability__mod"
                >
                  {formatModifier(mod)}
                </Rollable>
                <NumberField
                  label={`${ABILITY_NAMES[key]} score`}
                  value={sheet.abilities[key]}
                  min={1}
                  max={30}
                  editable={edit}
                  className="ability__score"
                  onChange={(v) => set({ abilities: { ...sheet.abilities, [key]: v } })}
                />
              </li>
            );
          })}
        </ul>
      </header>

      <section className="sheet__vitals" aria-label="Combat">
        <Stat label="Armor Class">
          <NumberField
            label="Armor Class"
            value={sheet.armorClass}
            min={0}
            max={99}
            editable={edit}
            onChange={(armorClass) => set({ armorClass })}
          />
        </Stat>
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
        <Stat label="Speed">
          <NumberField
            label="Speed"
            value={sheet.speed}
            min={0}
            max={999}
            editable={edit}
            onChange={(speed) => set({ speed })}
          />
          <span className="text-muted"> ft</span>
        </Stat>
        {(edit || character) && (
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
        )}
        <Stat label="Hit Points" wide>
          <span className="hp">
            <NumberField
              label="Current hit points"
              value={sheet.hitPoints.current}
              min={-999}
              max={9999}
              editable={live}
              className="hp__current"
              onChange={(current) => setHitPoints({ ...sheet.hitPoints, current })}
            />
            <span className="text-muted">/</span>
            <NumberField
              label="Maximum hit points"
              value={sheet.hitPoints.max}
              min={0}
              editable={edit}
              onChange={(max) => setHitPoints({ ...sheet.hitPoints, max })}
            />
            <span className="hp__temp">
              <span className="text-muted">Temp</span>
              <NumberField
                label="Temporary hit points"
                value={sheet.hitPoints.temp}
                min={0}
                editable={live}
                onChange={(temp) => setHitPoints({ ...sheet.hitPoints, temp })}
              />
            </span>
          </span>
        </Stat>
        {/* Creatures have no hit dice or XP of their own to track (the CR stands for both). */}
        {character && (
          <>
            <Stat label="Hit Dice" wide>
              <HitDiceRows sheet={sheet} who={who} edit={edit} live={live} set={set} />
            </Stat>
            <Stat label="XP">
              <NumberField
                label="Experience points"
                value={sheet.xp}
                min={0}
                max={9999999}
                editable={live}
                onChange={(xp) => set({ xp })}
              />
            </Stat>
          </>
        )}
        <Stat label="Passive Perception">
          <span className="num-value">{passivePerception(sheet)}</span>
        </Stat>
      </section>

      <section className="sheet__status" aria-label="Conditions">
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
            <span className={sheet.concentration ? '' : 'text-muted'}>
              {sheet.concentration ?? 'Not concentrating'}
            </span>
          )}
        </div>
        <div className="sheet__status-item">
          <h3>Status effects</h3>
          <TagList
            label="Status effects"
            items={sheet.statusEffects}
            editable={live}
            placeholder="Add a status effect…"
            collapsed={{ icon: 'flask', title: 'Add a status effect' }}
            empty="None"
            onChange={(statusEffects) =>
              set({ statusEffects, effectRounds: effectRoundsAfter(sheet.effectRounds, { statusEffects }) })
            }
            renderExtra={(effect) => (
              <EffectRoundsField
                name={effect}
                left={roundsLeft(sheet.effectRounds, effect)}
                editable={live}
                onChange={(left) => set({ effectRounds: withRoundsLeft(sheet.effectRounds, effect, left) })}
              />
            )}
            itemClassName={(effect) => (isExpired(sheet.effectRounds, effect) ? 'tag--expired' : '')}
          />
        </div>
        {(character || sheet.deathSaves) && (
          <div className="sheet__status-item">
            <h3>Death saves</h3>
            <DeathSavesTrack
              saves={sheet.deathSaves ?? { successes: 0, failures: 0 }}
              editable={live}
              onChange={(deathSaves) => set({ deathSaves })}
            />
          </div>
        )}
        {(character || sheet.inspiration) && (
          <div className="sheet__status-item">
            <h3>Inspiration</h3>
            <Inspiration value={!!sheet.inspiration} editable={live} onChange={(inspiration) => set({ inspiration })} />
          </div>
        )}
      </section>

      <div className="sheet__body">
        <div className="sheet__column">
          {edit && (
            <label className="sheet__inline sheet__unset">
              <span className="text-muted">Un-set proficiencies in view mode</span>
              <select
                className="text-input"
                value={
                  sheet.showUnsetProficiencies === undefined
                    ? 'default'
                    : sheet.showUnsetProficiencies
                      ? 'show'
                      : 'hide'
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
        </div>

        <div className="sheet__column">
          <Card
            title="Attacks"
            accepts="attack item"
            onAdd={live && !edit ? [{ label: 'New player action', onSelect: addAttack }] : undefined}
            drop={{
              over: !!attackOver,
              heal: attackOver === 'heal',
              attack: attackOver === true,
              props: {
                ...attackDrop(sheet.attacks.length),
                onDragLeave: (e: DragEvent) => {
                  if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setAttackOver(false);
                },
              },
            }}
          >
            {sheet.attacks.length === 0 && !edit && <p className="text-muted sheet__empty">No attacks</p>}
            {sheet.attacks.length > 0 && (
              <ul className="attacks">
                {sheet.attacks.map((attack, i) =>
                  edit || attackEdit.is(i) ? (
                    <li key={i} className="attack attack--edit">
                      <div className="attack__head">
                        <FoldToggle
                          expanded={attackFolds.isExpanded(i)}
                          name={plainName(attack.name) || 'attack'}
                          onToggle={() => attackFolds.toggle(i)}
                        />
                        <InlineField
                          path={path}
                          label="Attack name"
                          className="attack__name-input"
                          value={attack.name}
                          editable
                          focusRef={focusNew.ref(`attack:${i}`)}
                          onChange={(name) => setAttack(i, { name })}
                        />
                        <span className="attack__controls">
                          <button
                            type="button"
                            className={`icon-button icon-button--small attack__heal-toggle${attack.healing ? ' attack__heal-toggle--on' : ''}`}
                            title={
                              attack.healing
                                ? 'Healing action (click to make it an attack)'
                                : 'Attack (click to make it a healing action)'
                            }
                            aria-pressed={!!attack.healing}
                            onClick={() =>
                              set({
                                attacks: sheet.attacks.map((a, j) =>
                                  j !== i ? a : a.healing ? { ...a, healing: undefined } : asHealingAction(a),
                                ),
                              })
                            }
                          >
                            <Icon
                              name={attack.healing ? 'heal' : 'sword'}
                              size={14}
                              label={`${plainName(attack.name) || 'Attack'} is a healing action`}
                            />
                          </button>
                          <RemoveButton
                            label={`Remove ${plainName(attack.name) || 'attack'}`}
                            onClick={() => {
                              attackFolds.remove(i);
                              attackEdit.reset();
                              set({ attacks: sheet.attacks.filter((_, j) => j !== i) });
                            }}
                          />
                          {!edit && <DoneButton label="Done editing attack" onClick={attackEdit.stop} />}
                        </span>
                      </div>
                      <div className="attack__roll-edit">
                        {!attack.healing && (
                          <span className="attack__field">
                            <span className="text-muted">To hit</span>
                            <NumberField
                              label={`${plainName(attack.name)} to hit`}
                              value={attack.toHit ?? 0}
                              blank={attack.toHit === undefined}
                              onClear={() => setAttack(i, { toHit: undefined })}
                              min={-20}
                              max={30}
                              editable
                              onChange={(toHit) => setAttack(i, { toHit })}
                            />
                          </span>
                        )}
                        <TextField
                          label={`${plainName(attack.name)} damage`}
                          placeholder={attack.healing ? 'Healing, e.g. 2d8+2' : 'Damage, e.g. 1d8+3'}
                          value={attack.damage}
                          invalid={!!attack.damage && !parseNotation(attack.damage).ok}
                          editable
                          onChange={(damage) => setAttack(i, { damage })}
                          className="attack__damage-input"
                        />
                      </div>
                      {attackFolds.isExpanded(i) && (
                        <div className="attack__details-edit">
                          {!attack.healing && (
                            <InlineField
                              path={path}
                              label={`${plainName(attack.name)} damage type`}
                              placeholder="Type"
                              value={attack.damageType ?? ''}
                              editable
                              onChange={(damageType) => setAttack(i, { damageType: damageType || undefined })}
                            />
                          )}
                          <InlineField
                            path={path}
                            label={`${plainName(attack.name)} notes`}
                            placeholder="Notes"
                            value={attack.notes ?? ''}
                            editable
                            onChange={(notes) => setAttack(i, { notes: notes || undefined })}
                          />
                        </div>
                      )}
                    </li>
                  ) : (
                    <li
                      key={i}
                      className={`attack${live ? attackDrag.rowClass(i) : ''}`}
                      {...(live
                        ? {
                            ...attackDrag.rowProps(i),
                            ...attackDrop(i),
                            ...attackData(i),
                            onDragOver: (e: DragEvent) => {
                              attackDrag.rowProps(i).onDragOver(e);
                              attackDrop(i).onDragOver(e);
                            },
                            onDrop: (e: DragEvent) => {
                              attackDrag.rowProps(i).onDrop(e);
                              attackDrop(i).onDrop(e);
                            },
                            title: 'Drag to reorder, or onto another stat sheet (Ctrl / Cmd copies)',
                            onContextMenu: (e: React.MouseEvent) =>
                              openMoveMenu(
                                e,
                                plainName(attack.name),
                                i,
                                sheet.attacks.length,
                                (from, to) => {
                                  attackEdit.reset();
                                  moveAttack(from, to);
                                },
                                {
                                  label: 'Remove attack',
                                  onSelect: () => {
                                    attackFolds.remove(i);
                                    set({ attacks: sheet.attacks.filter((_, j) => j !== i) });
                                  },
                                },
                                [
                                  { label: 'Edit attack', icon: 'pencil', onSelect: () => startAttackEdit(i) },
                                  { label: 'New player action', icon: 'plus', onSelect: addAttack },
                                ],
                              ),
                          }
                        : {})}
                    >
                      <span className="attack__name">
                        <InlineMarkdown path={path} text={attack.name} />
                      </span>
                      {attack.toHit !== undefined && !attack.healing ? (
                        <Rollable
                          dice={d20(attack.toHit)}
                          label={`${who} · ${plainName(attack.name)} attack`}
                          name={`${plainName(attack.name)} attack`}
                        >
                          {formatModifier(attack.toHit)}
                        </Rollable>
                      ) : (
                        // Keeps the damage in its column when there is no attack roll.
                        <span aria-hidden />
                      )}
                      <span className="attack__damage">
                        <RollableNotation
                          notation={attack.damage}
                          label={`${who} · ${plainName(attack.name)} damage`}
                          name={`${plainName(attack.name)} damage`}
                          healing={attack.healing}
                        />
                        {attack.damageType && (
                          <span className="attack__damage-type text-muted">
                            {' '}
                            <InlineMarkdown path={path} text={attack.damageType} />
                          </span>
                        )}
                      </span>
                      {attack.notes && (
                        <span className="attack__notes text-muted">
                          <InlineMarkdown path={path} text={attack.notes} />
                        </span>
                      )}
                    </li>
                  ),
                )}
              </ul>
            )}
            {edit && (
              <AddButton
                onClick={() => {
                  focusNew.request(`attack:${sheet.attacks.length}`);
                  attackFolds.expand(sheet.attacks.length);
                  set({ attacks: [...sheet.attacks, { name: '', damage: '' }] });
                }}
              >
                Add attack/healing
              </AddButton>
            )}
          </Card>

          <SpellcastingCard path={path} sheet={sheet} edit={edit} live={live} set={set} who={who} />
          {(edit || !!sheet.resources?.length) && (
            <ResourcesCard path={path} sheet={sheet} edit={edit} live={live} set={set} />
          )}
        </div>

        <div className="sheet__column">
          <Card title="Proficiencies & Languages" accepts="tag">
            <TagList
              label="Proficiencies"
              dragFile={live ? path : undefined}
              items={sheet.proficiencies}
              editable={edit}
              contextRemove={live && !edit}
              inlineAdd={live || edit}
              placeholder="Add armor, weapon, tool or language…"
              empty="None"
              onChange={(proficiencies) => set({ proficiencies })}
            />
          </Card>
          {(edit || character || sheet.equipment?.length || sheet.currency) && (
            <EquipmentCard path={path} sheet={sheet} edit={edit} live={live} set={set} />
          )}
          <Card
            title="Features & Traits"
            accepts="feature"
            drop={featureDrop}
            onAdd={live && !edit ? [{ label: 'New feature', onSelect: addFeature }] : undefined}
          >
            {sheet.features.length === 0 && !edit && <p className="text-muted sheet__empty">No features</p>}
            <ul className="features">
              {shownFeatures.map((feature, i) => {
                const own = sheet.features[i];
                const synced = isFeatureSynced(own);
                // A synced feature is edited at its source (see Feature Links); one whose source can't be found is read-only.
                const fsource = synced ? featureSourceOf(own, featureLookup) : undefined;
                const fields = !synced || !!fsource;
                const changeFeature = (patch: Partial<Feature>) =>
                  fsource ? void writeFeatureSource(fsource, patch) : setFeature(i, patch);
                const editing = edit || featureEdit.is(i);
                return (
                  <li
                    key={i}
                    className={`feature${editing && featureFolds.isExpanded(i) ? ' feature--expanded' : ''}${live ? featureDrag.rowClass(i) : ''}`}
                    data-row={`feature:${i}`}
                    {...(live ? featureDrag.rowProps(i) : {})}
                    {...(live && !editing
                      ? {
                          title: 'Drag to reorder, or into a card index or onto a stat sheet',
                          onContextMenu: (e: React.MouseEvent) =>
                            openMoveMenu(
                              e,
                              plainName(feature.name),
                              i,
                              sheet.features.length,
                              (from, to) => {
                                featureEdit.reset();
                                moveFeature(from, to);
                              },
                              {
                                label: 'Remove feature',
                                onSelect: () => {
                                  featureFolds.remove(i);
                                  set({ features: sheet.features.filter((_, j) => j !== i) });
                                },
                              },
                              [
                                { label: 'Edit feature', icon: 'pencil', onSelect: () => startFeatureEdit(i) },
                                ...layoutLinkMenu({
                                  ...featureLinkParts(own, i),
                                  saves: saveToLibraryEntries(
                                    toLibraryFeature(feature),
                                    useFeatureLibrary,
                                    (scope) =>
                                      !own.link &&
                                      setFeature(i, {
                                        link:
                                          scope === 'global'
                                            ? globalFeatureLink(feature.name.trim())
                                            : libraryFeatureLink(feature.name.trim()),
                                      }),
                                  ),
                                }),
                                'separator',
                                { label: 'New feature', icon: 'plus', onSelect: addFeature },
                              ],
                            ),
                        }
                      : {})}
                  >
                    {editing ? (
                      <>
                        <div className="feature__head">
                          <div className="feature__row">
                            <FoldToggle
                              expanded={featureFolds.isExpanded(i)}
                              name={plainName(feature.name) || 'feature'}
                              onToggle={() => featureFolds.toggle(i)}
                            />

                            {synced && (!fsource || !featureNameEditable(fsource)) ? (
                              <span className="feature__name feature__name--linked">
                                <LinkedName kind="features" link={own.link}>
                                  {plainName(feature.name)}
                                </LinkedName>
                              </span>
                            ) : (
                              <>
                                <InlineField
                                  path={path}
                                  label="Feature name"
                                  className="feature__name-input"
                                  value={feature.name}
                                  editable
                                  focusRef={focusNew.ref(`feature:${i}`)}
                                  onChange={(name) => changeFeature({ name })}
                                />
                              </>
                            )}

                            {own.link && <LinkIcon link={own.link} kind="features" />}
                            <RowMenu
                              entry={feature}
                              link={featureLinkParts(own, i)}
                              onSaved={(scope) =>
                                !own.link &&
                                setFeature(i, {
                                  link:
                                    scope === 'global'
                                      ? globalFeatureLink(feature.name.trim())
                                      : libraryFeatureLink(feature.name.trim()),
                                })
                              }
                              noun="feature"
                              library={useFeatureLibrary}
                              index={i}
                              count={sheet.features.length}
                              onMove={moveFeature}
                              handleProps={{
                                ...featureDrag.handleProps(i),
                                onDragStart: (e) => {
                                  featureDrag.handleProps(i).onDragStart(e);
                                  featureData(i)(e);
                                },
                              }}
                              onRemove={() => {
                                featureFolds.remove(i);
                                featureEdit.reset();
                                set({ features: sheet.features.filter((_, j) => j !== i) });
                              }}
                            />
                            {!edit && <DoneButton label="Done editing feature" onClick={featureEdit.stop} />}
                          </div>
                          {fields ? (
                            <InlineField
                              path={path}
                              label="Feature source"
                              placeholder="Source"
                              value={feature.source ?? ''}
                              editable
                              onChange={(source) => changeFeature({ source: source || undefined })}
                              className="feature__source-input"
                            />
                          ) : (
                            feature.source && (
                              <span className="text-muted feature__source" title={feature.source}>
                                <InlineMarkdown path={path} text={feature.source} />
                              </span>
                            )
                          )}
                        </div>
                        {featureFolds.isExpanded(i) && (
                          <div className="feature__body">
                            <MarkdownField
                              path={path}
                              label={`${plainName(feature.name)} description`}
                              placeholder="Description (markdown)"
                              value={feature.description}
                              editable={fields}
                              compact
                              onChange={(description) => changeFeature({ description })}
                            />
                            {synced && (
                              <p className="text-muted spell__linked-note">
                                {fsource
                                  ? `This feature is linked: edits are saved to the original.`
                                  : 'Updates from source.'}
                              </p>
                            )}
                          </div>
                        )}
                      </>
                    ) : (
                      <details open={featureFolds.open === i}>
                        <summary
                          {...(live
                            ? {
                                draggable: true,
                                onDragStart: (e: DragEvent) => {
                                  featureDrag.handleProps(i).onDragStart(e);
                                  featureData(i)(e);
                                },
                                onDragEnd: featureDrag.handleProps(i).onDragEnd,
                              }
                            : {})}
                          onClick={(e) => {
                            // Controlled: opening one feature closes the others.
                            e.preventDefault();
                            featureFolds.toggleOpen(i);
                          }}
                        >
                          <Icon name="chevron-right" size={12} className="icon spell__chevron" />
                          <span className="feature__name">
                            <strong>
                              {own.link ? (
                                <LinkedName kind="features" link={own.link}>
                                  {plainName(feature.name) || 'Unnamed feature'}
                                </LinkedName>
                              ) : feature.name ? (
                                <InlineMarkdown path={path} text={feature.name} />
                              ) : (
                                'Unnamed feature'
                              )}
                            </strong>
                            {feature.source && (
                              <span className="text-muted feature__source" title={feature.source}>
                                {' · '}
                                <InlineMarkdown path={path} text={feature.source} />
                              </span>
                            )}
                            {own.link && <LinkIcon link={own.link} kind="features" />}
                          </span>
                        </summary>
                        <MarkdownField
                          path={path}
                          label={`${plainName(feature.name)} description`}
                          value={feature.description}
                          editable={false}
                          empty="No description"
                          compact
                        />
                      </details>
                    )}
                  </li>
                );
              })}
            </ul>
            {edit && (
              <div className="sheet__add-row">
                <AddButton
                  onClick={() => {
                    focusNew.request(`feature:${sheet.features.length}`);
                    featureFolds.expand(sheet.features.length);
                    set({ features: [...sheet.features, { name: '', description: '' }] });
                  }}
                >
                  Add feature
                </AddButton>
                <button
                  type="button"
                  className="text-button sheet__add"
                  onClick={() =>
                    openFeatureLibrary((feature, scope) =>
                      set({
                        features: [
                          ...sheet.features,
                          linkedSheetFeature(
                            feature,
                            scope === 'global' ? globalFeatureLink(feature.name) : libraryFeatureLink(feature.name),
                          ),
                        ],
                      }),
                    )
                  }
                >
                  <Icon name="book" size={14} />
                  Add from library
                </button>
              </div>
            )}
          </Card>
        </div>
      </div>
      <NotesPanel path={path} value={sheet.notes} writable={live} onChange={(notes) => set({ notes })} />
    </div>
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

const COIN_NAMES: Record<keyof Currency, string> = {
  cp: 'Copper',
  sp: 'Silver',
  ep: 'Electrum',
  gp: 'Gold',
  pp: 'Platinum',
};

/** Adds an attack for a weapon item at `at`; asks about proficiency when Settings say so (see itemAttack.ts). */
async function addAttackFromItem(
  sheet: StatSheet,
  set: (patch: Partial<StatSheet>) => void,
  item: EquipmentItem,
  at = sheet.attacks.length,
  healing = false,
) {
  const made = itemAttack(sheet, item);
  if (!made) return;
  const ask = useSettings.getState().attackProficiencyPrompt;
  let attack = made.attack;
  if (ask === 'always' || (ask === 'unsure' && !made.proficient)) {
    const proficient = await choose({
      title: 'Proficient?',
      message: `Is ${plainName(sheet.name) || 'the character'} proficient with ${plainName(item.name)}? ${made.matched ? `Matching proficiency found: “${made.matched}”.` : 'No matching proficiencies found.'}`,
      confirmLabel: 'Proficient',
      cancelLabel: 'Not proficient',
      dismissLabel: 'Cancel',
      // The preselected answer is the program's guess.
      defaultCancel: !made.proficient,
    });
    if (proficient === null) return;
    attack = itemAttack(sheet, item, proficient)!.attack;
  }
  set({ attacks: insertAttack(sheet.attacks, at, healing ? asHealingAction(attack) : attack) });
}

/**
 * Coins and the item list. Quantities, adding (by name or from the SRD), removing and unpacking items stay
 * live in view mode, since they change during play; names and notes are edited in edit mode.
 * See docs/ui/Stat Sheet View.md#Equipment
 */
function EquipmentCard({
  path,
  sheet,
  edit,
  live,
  set,
}: {
  path: string;
  sheet: StatSheet;
  edit: boolean;
  live: boolean;
  set: (patch: Partial<StatSheet>) => void;
}) {
  const items = useMemo(() => sheet.equipment ?? [], [sheet.equipment]);
  const latestItems = useRef(items);
  useEffect(() => {
    latestItems.current = items;
  });
  // Items that link to a library item or an item card show the content of their source (see Item Links).
  const itemLookup = useItemLookup(items);
  const fileMatches = useItemFileMatches(items);
  const shown = useMemo(() => items.map((i) => resolveItem(i, itemLookup)), [items, itemLookup]);
  const campaignItemsLoaded = useItemLibrary((s) => s.loaded);
  // An item whose source is gone (deleted from the library or its card index) keeps its content and loses the link.
  useDecoupleMissing(
    items,
    (link) => itemLinkSource(link, itemLookup),
    campaignItemsLoaded,
    live,
    (gone) =>
      set({
        equipment: items.map((x, j) => {
          if (!gone.includes(j)) return x;
          const { link: _link, ...own } = x;
          void _link;
          return own;
        }),
      }),
  );
  const currency: Currency = sheet.currency ?? { cp: 0, sp: 0, ep: 0, gp: 0, pp: 0 };
  const setItem = (i: number, patch: Partial<EquipmentItem>) =>
    set({ equipment: items.map((item, j) => (j === i ? { ...item, ...patch } : item)) });
  const [unpacking, setUnpacking] = useState<string | null>(null);
  /** Items are reordered by pulling the `...` button onto another item, or with Move up / down (Ctrl / Cmd copies). */
  /** In edit mode an item is one row; its notes fold out with the chevron (new items start folded out). */
  const itemFolds = useFoldedRows();
  /** Whether a row has anything to unfold: stat fields, tags, notes or pack contents. */
  const hasDetails = (item: EquipmentItem) =>
    !!(item.notes || item.contents?.length || item.tags?.length || ITEM_FIELDS.some((f) => item[f.key]?.trim()));
  const moveItem = (from: number, to: number) => {
    itemFolds.move(from, to);
    set({ equipment: moveItems(items, from, to) });
  };
  /** What a dragged item (an item card, or an item of another sheet) becomes on this sheet; none for an own drag. */
  const droppedItem = (text: string): EquipmentItem | undefined => {
    const dragged = readItemDrag(text);
    if (!dragged || dragged.file === path) return undefined;
    // An item card is followed by the new item; an item of another sheet is copied with what it links to.
    return dragged.id
      ? linkedSheetItem(
          dragged.item,
          cardLink(dragged.file, dragged.id, true, dragged.item.link),
          dragged.item.quantity ?? 1,
        )
      : sheetItem(dragged.item);
  };
  const itemDrag = useRowReorder(
    items.length,
    moveItem,
    (from, to) => {
      itemFolds.copied(from, to);
      set({ equipment: copyItem(items, from, to) });
    },
    {
      types: [ITEM_DRAG_TYPE],
      enabled: live,
      take: (_type, text, at) => {
        const added = droppedItem(text);
        if (added) set({ equipment: insertLinked(items, added, at, keepQuantity) });
      },
    },
  );
  const [newItem, setNewItem] = useState('');
  /** Items dragged from a card index (or another sheet) are copied to the end of the list. */
  const itemDrop = useCopyDrop(ITEM_DRAG_TYPE, live, (text) => {
    const added = droppedItem(text);
    if (added) set({ equipment: mergeLinked(items, [added], keepQuantity) });
  });
  /** Item files dragged from the sidebar are added as items that follow the file (see Item Links). */
  const fileDrop = useCopyDrop(DRAG_TYPE, live, (_text, data) => {
    const paths = draggedPaths(data);
    void (async () => {
      const added: EquipmentItem[] = [];
      for (const p of paths) {
        await useDocuments.getState().load(p);
        const doc = useDocuments.getState().docs[p];
        if (doc?.parsed.status === 'valid' && doc.parsed.type === 'item')
          added.push(
            linkedSheetItem(doc.parsed.data as ItemFile, itemFileLink(p, true, (doc.parsed.data as ItemFile).link)),
          );
      }
      if (added.length) set({ equipment: mergeLinked(latestItems.current, added, keepQuantity) });
    })();
  });
  const equipmentDrop = combineDrops(itemDrop, fileDrop);
  /** What a drag of item `i` carries, to drop it into a card index or another stat sheet (copied there). */
  const itemData = (i: number) => (e: DragEvent) => {
    itemDrop.markOwn();
    e.dataTransfer.setData(ITEM_DRAG_TYPE, JSON.stringify({ file: path, index: i, item: shown[i] }));
    // Move too: the same drag reorders the list, and a drop with an effect the drag does not allow never fires.
    e.dataTransfer.effectAllowed = 'copyMove';
  };
  /** The drag of item `i`: it reorders the list (see `useRowReorder`) and can be dropped into a card index or sheet. */
  const startItemDrag = (i: number) => (e: DragEvent) => {
    itemDrag.handleProps(i).onDragStart(e);
    itemData(i)(e);
  };
  const endItemDrag = (i: number) => () => {
    itemDrag.handleProps(i).onDragEnd();
    itemDragEnd(i)();
  };
  /** Dropped into a card index, the item was copied there: it now links to that new card. */
  const itemDragEnd = (i: number) => () => {
    const link = takeSheetItemLink(path, i);
    if (link) set({ equipment: latestItems.current.map((x, j) => (j === i ? { ...x, link } : x)) });
  };
  /** Adds the typed name (inline markdown) as a new item; Enter in the field or the + button. */
  const addTyped = (text: string) => {
    const name = text.trim();
    if (!name) return;
    set({ equipment: [...items, { name, quantity: 1 }] });
    setNewItem('');
  };
  const focusNew = useFocusNew();
  const removeItem = (i: number) => {
    itemFolds.remove(i);
    set({ equipment: items.filter((_, j) => j !== i) });
  };
  // The library popup also searches the SRD (*Search the SRD*); an SRD item arrives without a scope and stays unlinked.
  const addFromLibrary = () =>
    openItemLibrary((item, scope) =>
      set({
        equipment: [
          ...latestItems.current,
          {
            ...item,
            quantity: 1,
            ...(scope ? { link: scope === 'global' ? globalItemLink(item.name) : libraryItemLink(item.name) } : {}),
          },
        ],
      }),
    );
  // Unpack (packs only) and Remove sit in a small menu, so the list stays calm and nothing is removed by a stray click.
  const [renaming, setRenaming] = useState<number | null>(null);
  // Enter, Escape and leaving the field each end a rename once, whatever fires first.
  const renamed = useRef(false);
  const addItemAttack = (item: EquipmentItem) => addAttackFromItem(sheet, set, item);
  /**
   * The link options of an item: the most important one right under *Edit* (link to the item file with its name, else
   * to the library entry with its name, else make an item file; a linked item's own *Linked to …* submenu), the rest in
   * a *File* and a *Library* submenu. See docs/ui/Item Links.md#Link options
   */
  const itemLinkMenu = (item: EquipmentItem, i: number): MenuEntry[] => {
    const apply = (next: EquipmentItem) => set({ equipment: items.map((x, j) => (j === i ? next : x)) });
    const linked = !!items[i]?.link;
    const fileLinks = itemFileEntries(items[i], fileMatches[items[i].name.trim().toLocaleLowerCase()], apply);
    const libraryLinks = itemLinkEntries(items[i], itemLookup, apply);
    const makeFile: MenuEntry[] = live
      ? [
          {
            label: 'Make item file',
            icon: 'chest' as const,
            disabled: !!items[i]?.link?.file,
            onSelect: () =>
              void itemToFile(path, item).then((link) => {
                if (link) set({ equipment: latestItems.current.map((x, j) => (j === i ? { ...x, link } : x)) });
              }),
          },
        ]
      : [];
    const saves = saveToLibraryEntries(
      toLibraryItem(item),
      useItemLibrary,
      (scope) => {
        if (items[i]?.link) return;
        const link = scope === 'global' ? globalItemLink(item.name.trim()) : libraryItemLink(item.name.trim());
        set({ equipment: latestItems.current.map((x, j) => (j === i ? { ...x, link } : x)) });
      },
      syncedLibraryOf(items[i]!),
    );
    return layoutLinkMenu({ ...linkMenuParts(libraryLinks, linked), fileLinks, makeFile, saves });
  };
  const itemMenuEntries = (item: EquipmentItem, i: number): MenuEntry[] => {
    const synced = isItemSynced(items[i]);
    return [
      ...(isPack(item)
        ? [
            {
              label: 'Unpack',
              icon: 'unpack' as const,
              disabled: unpacking !== null,
              onSelect: () => void unpack(i),
            },
          ]
        : []),
      ...(edit || synced
        ? []
        : [
            {
              label: 'Edit',
              icon: 'pencil' as const,
              onSelect: () => {
                renamed.current = false;
                setRenaming(i);
              },
            },
          ]),
      ...itemLinkMenu(item, i),
      ...(live && hasAttackDamage(item)
        ? [
            {
              label: 'Add attack roll',
              icon: 'sword' as const,
              onSelect: () => void addItemAttack(item),
            },
          ]
        : []),
      'separator' as const,
      { label: 'Move up', icon: 'chevron-up' as const, disabled: i === 0, onSelect: () => moveItem(i, i - 1) },
      {
        label: 'Move down',
        icon: 'chevron-down' as const,
        disabled: i === items.length - 1,
        onSelect: () => moveItem(i, i + 1),
      },
      'separator' as const,
      { label: 'Remove', icon: 'trash' as const, danger: true, onSelect: () => removeItem(i) },
    ];
  };
  const itemActions = (item: EquipmentItem, i: number) => {
    const name = plainName(item.name) || 'item';
    return (
      <button
        type="button"
        className="icon-button icon-button--small row-menu"
        title={`${name} actions (drag to reorder)`}
        aria-haspopup="menu"
        {...(live
          ? {
              draggable: items.length > 1,
              onDragStart: startItemDrag(i),
              onDragEnd: endItemDrag(i),
            }
          : {})}
        onClick={(e) => openMenu(e.currentTarget, itemMenuEntries(item, i), `${name} actions`)}
      >
        <Icon name="more" size={14} label={`${name} actions`} />
      </button>
    );
  };
  const [unpackError, setUnpackError] = useState<string | null>(null);
  // The SRD lookup is asynchronous: its result is applied to the sheet as it is by then.
  const latest = useRef({ items, set });
  useEffect(() => {
    latest.current = { items, set };
  });

  async function unpack(i: number) {
    const pack = shown[i];
    if (!pack) return;
    setUnpackError(null);
    if (pack.contents?.length) {
      set({ equipment: unpackItem(items, i, pack.contents) });
      return;
    }
    setUnpacking(plainName(pack.name));
    try {
      const found = await findPack(plainName(pack.name), sourceEdition(useSrdPrefs.getState().source) ?? 'all');
      if (!found) {
        setUnpackError(`The SRD has no pack called “${plainName(pack.name)}”. List its items by hand.`);
        return;
      }
      const now = latest.current;
      const index = now.items[i] === pack ? i : now.items.findIndex((item) => item.name === pack.name);
      if (index >= 0) now.set({ equipment: unpackItem(now.items, index, found.contents) });
    } catch (e) {
      setUnpackError(`Could not reach the SRD API (${(e as Error).message}) to look up “${plainName(pack.name)}”.`);
    } finally {
      setUnpacking(null);
    }
  }

  return (
    <Card title="Equipment" accepts="item" drop={equipmentDrop}>
      <ul className="coins" aria-label="Currency">
        {COIN_KEYS.map((key) => (
          <li key={key} className="coin">
            <span className="coin__name text-muted" title={COIN_NAMES[key]}>
              {key.toUpperCase()}
            </span>
            <NumberField
              label={`${COIN_NAMES[key]} pieces`}
              value={currency[key]}
              min={0}
              max={9999999}
              editable={live}
              onChange={(value) => set({ currency: { ...currency, [key]: value } })}
            />
          </li>
        ))}
      </ul>
      {items.length === 0 && !edit && <p className="text-muted sheet__empty">No items</p>}
      {items.length > 0 && (
        <ul className="items">
          {shown.map((item, i) => {
            const linked = items[i]?.link;
            const synced = isItemSynced(items[i]);
            // A synced item is edited at its source (see Item Links); one whose source can't be found is read-only.
            const source = synced ? itemSourceOf(items[i]!, itemLookup) : undefined;
            const fields = !synced || !!source;
            const changeItem = (patch: Partial<EquipmentItem>) =>
              source ? void writeItemSource(source, patch) : setItem(i, patch);
            return edit ? (
              <li
                key={i}
                className={`item item--edit${itemFolds.isExpanded(i) ? ' feature--expanded' : ''}${itemDrag.rowClass(i)}`}
                data-row={`item:${i}`}
                {...itemDrag.rowProps(i)}
              >
                <FoldToggle
                  expanded={itemFolds.isExpanded(i)}
                  name={plainName(item.name) || 'item'}
                  onToggle={() => itemFolds.toggle(i)}
                />
                {synced && (!source || !itemNameEditable(source)) ? (
                  <span className="item__name">
                    <LinkedName kind="items" link={linked}>
                      {plainName(item.name)}
                    </LinkedName>
                  </span>
                ) : (
                  <InlineField
                    path={path}
                    label="Item name"
                    value={item.name}
                    editable
                    focusRef={focusNew.ref(`item:${i}`)}
                    onChange={(name) => changeItem({ name })}
                  />
                )}
                {linked && <LinkIcon link={linked} kind="items" />}
                <span className="attack__field">
                  <span className="text-muted">Qty</span>
                  <NumberField
                    label={`${plainName(item.name)} quantity`}
                    value={item.quantity ?? 1}
                    min={0}
                    max={99999}
                    editable
                    onChange={(quantity) => setItem(i, { quantity })}
                  />
                </span>
                {itemActions(item, i)}
                {itemFolds.isExpanded(i) && (
                  <div className="item__notes item__notes--edit">
                    <ItemStatPills item={item} />
                    {!fields ? (
                      <CollapsibleMarkdown
                        path={path}
                        label={`${plainName(item.name)} notes`}
                        value={item.notes ?? ''}
                        startOpen
                      />
                    ) : (
                      <MarkdownField
                        path={path}
                        label={`${plainName(item.name)} notes`}
                        placeholder="Notes (markdown)"
                        value={item.notes ?? ''}
                        editable
                        compact
                        onChange={(notes) => changeItem({ notes: notes || undefined })}
                      />
                    )}
                    {synced && source && (
                      <p className="text-muted spell__linked-note">
                        {`This item is linked: edits are saved to the original in the ${itemLinkWhere(items[i]!.link!)}. To change only this sheet’s copy, switch off “Updates from…” in the item’s menu.`}
                      </p>
                    )}
                  </div>
                )}
              </li>
            ) : (
              <li
                key={i}
                className={`${live ? 'item item--live' : 'item'}${itemFolds.open === i ? ' feature--expanded' : ''}${itemDrag.rowClass(i)}`}
                data-row={`item:${i}`}
                {...(live ? itemDrag.rowProps(i) : {})}
                {...(live
                  ? {
                      onContextMenu: (e: React.MouseEvent) => {
                        e.preventDefault();
                        openMenu(
                          { x: e.clientX, y: e.clientY },
                          itemMenuEntries(item, i),
                          `${plainName(item.name) || 'item'} actions`,
                        );
                      },
                    }
                  : {})}
              >
                {hasDetails(item) ? (
                  <FoldToggle
                    expanded={itemFolds.open === i}
                    name={plainName(item.name) || 'item'}
                    onToggle={() => itemFolds.toggleOpen(i)}
                  />
                ) : (
                  <span className="fold-toggle fold-toggle--empty" aria-hidden="true" />
                )}
                {renaming === i ? (
                  <InlineField
                    path={path}
                    label="Item name"
                    className="item__rename"
                    value={item.name}
                    editable
                    focusRef={(h) => h?.focus()}
                    onCommit={(name) => {
                      if (renamed.current) return;
                      renamed.current = true;
                      setRenaming(null);
                      if (name.trim() && name !== item.name) setItem(i, { name });
                    }}
                    onEscape={() => {
                      renamed.current = true;
                      setRenaming(null);
                    }}
                  />
                ) : (
                  <span
                    className="item__name"
                    title={live ? 'Drag into a card index or another stat sheet to copy and link it' : undefined}
                    {...(live ? { draggable: true, onDragStart: startItemDrag(i), onDragEnd: endItemDrag(i) } : {})}
                  >
                    {linked ? (
                      <LinkedName kind="items" link={linked}>
                        {plainName(item.name)}
                      </LinkedName>
                    ) : (
                      <InlineMarkdown path={path} text={item.name} />
                    )}
                    {linked && <LinkIcon link={items[i]?.link} kind="items" />}
                  </span>
                )}
                {item.quantity !== undefined && (
                  <span className="item__qty">
                    <NumberField
                      label={`${plainName(item.name)} quantity`}
                      value={item.quantity}
                      min={0}
                      max={99999}
                      editable={live}
                      onChange={(quantity) => setItem(i, { quantity })}
                    />
                  </span>
                )}
                {live && <span className="item__actions">{itemActions(item, i)}</span>}
                {itemFolds.open === i && (
                  <div className="item__notes item__details">
                    <ItemStatPills item={item} />
                    {item.contents?.length ? (
                      <p className="text-muted">
                        Contains: {item.contents.map((c) => `${c.quantity}× ${c.name}`).join(', ')}
                      </p>
                    ) : null}
                    {item.notes && (
                      <CollapsibleMarkdown
                        path={path}
                        label={`${plainName(item.name)} notes`}
                        value={item.notes}
                        startOpen
                      />
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {unpacking && (
        <p className="text-muted sheet__empty" role="status">
          Looking up {unpacking} in the SRD…
        </p>
      )}
      {unpackError && (
        <p className="sheet__error" role="alert">
          {unpackError}
        </p>
      )}
      {edit && (
        <div className="sheet__add-row">
          <AddButton
            onClick={() => {
              itemFolds.expand(items.length);
              focusNew.request(`item:${items.length}`);
              set({ equipment: [...items, { name: '', quantity: 1 }] });
            }}
          >
            Add item
          </AddButton>
          <button
            type="button"
            className="text-button sheet__add"
            aria-label="Add from library (items)"
            onClick={addFromLibrary}
          >
            <Icon name="book" size={14} />
            Add from library
          </button>
        </div>
      )}
      {!edit && live && (
        <form
          className="sheet__add-row item-add"
          onSubmit={(e) => {
            e.preventDefault();
            addTyped(newItem);
          }}
        >
          <InlineField
            path={path}
            className="item-add__name"
            label="New item name"
            placeholder="Add item…"
            editable
            value={newItem}
            onChange={setNewItem}
            onCommit={addTyped}
            commitOnBlur={false}
          />
          <button type="submit" className="icon-button icon-button--small" title="Add item" disabled={!newItem.trim()}>
            <Icon name="plus" size={14} label="Add item" />
          </button>
          <button
            type="button"
            className="text-button sheet__add"
            aria-label="Add from library (items)"
            onClick={addFromLibrary}
          >
            <Icon name="book" size={14} />
            Add from library
          </button>
        </form>
      )}
    </Card>
  );
}

/** Proficiency marker: empty, proficient (filled) or expertise (double ring). Cycles on click in edit mode. */
function ProficiencyMark({
  level,
  editable,
  expertise = false,
  manual = false,
  label,
  onChange,
}: {
  level: 0 | 1 | 2;
  editable: boolean;
  expertise?: boolean;
  /** A manual value replaces the proficiency bonus; the mark gets a dashed ring. */
  manual?: boolean;
  label: string;
  onChange: (level: 0 | 1 | 2) => void;
}) {
  const text =
    (level === 2 ? 'expertise' : level === 1 ? 'proficient' : 'not proficient') + (manual ? ', manual value' : '');
  const mark = <span className={`prof prof--${level}${manual ? ' prof--manual' : ''}`} aria-hidden="true" />;
  if (!editable)
    return (
      <span className="prof-wrap" title={text}>
        {mark}
        <span className="dice-roller__sr">{text}</span>
      </span>
    );
  const next = ((level + 1) % (expertise ? 3 : 2)) as 0 | 1 | 2;
  return (
    <button
      type="button"
      className="prof-wrap prof-wrap--button"
      aria-label={`${label}: ${text}`}
      title={`${text} (click to change)`}
      onClick={() => onChange(next)}
    >
      {mark}
    </button>
  );
}

const RECHARGE_LABELS = { turn: 'Per turn', short: 'Short rest', long: 'Long rest' } as const;

/** Custom resources such as ki points: name, pips like spell slots, and when they recharge. */
function ResourcesCard({
  path,
  sheet,
  edit,
  live,
  set,
}: {
  path: string;
  sheet: StatSheet;
  edit: boolean;
  live: boolean;
  set: (patch: Partial<StatSheet>) => void;
}) {
  const resources = sheet.resources ?? [];
  const setResource = (i: number, patch: Partial<Resource>) =>
    set({ resources: resources.map((r, j) => (j === i ? { ...r, ...patch } : r)) });

  return (
    <Card title="Resources">
      {resources.length === 0 && <p className="text-muted sheet__empty">No resources</p>}
      <ul className="slots__list resources">
        {resources.map((resource, i) => (
          <li key={i} className={edit ? 'resource resource--edit' : 'resource'}>
            {edit ? (
              <div className="resource__head">
                <InlineField
                  path={path}
                  label="Resource name"
                  placeholder="e.g. Ki points"
                  value={resource.name}
                  editable
                  onChange={(name) => setResource(i, { name })}
                />
                <NumberField
                  label={`${plainName(resource.name) || 'Resource'} maximum`}
                  value={resource.max}
                  min={0}
                  max={MAX_RESOURCE}
                  editable
                  onChange={(max) => setResource(i, { max, used: Math.min(resource.used, max) })}
                />
                <select
                  className="text-input"
                  aria-label={`${plainName(resource.name) || 'Resource'} recharge`}
                  value={resource.recharge ?? ''}
                  onChange={(e) => setResource(i, { recharge: (e.target.value || undefined) as Resource['recharge'] })}
                >
                  <option value="">No recharge</option>
                  <option value="turn">Per turn</option>
                  <option value="short">Short rest</option>
                  <option value="long">Long rest</option>
                </select>
                <RemoveButton
                  label={`Remove ${plainName(resource.name) || 'resource'}`}
                  onClick={() => set({ resources: resources.filter((_, j) => j !== i) })}
                />
              </div>
            ) : (
              <span className="resource__name">
                <InlineMarkdown path={path} text={resource.name} />
                {resource.recharge && <span className="text-muted"> · {RECHARGE_LABELS[resource.recharge]}</span>}
              </span>
            )}
            <span className="resource__track">
              <Pips
                max={resource.max}
                used={resource.used}
                editable={live}
                name={`one of ${plainName(resource.name) || 'the resource'}`}
                label={`${plainName(resource.name)}: ${resource.max - resource.used} of ${resource.max} left`}
                onChange={(used) => setResource(i, { used })}
              />
              <span className="text-muted resource__count">
                {resource.max - resource.used}/{resource.max}
              </span>
            </span>
          </li>
        ))}
      </ul>
      {edit && (
        <AddButton onClick={() => set({ resources: [...resources, { name: '', max: 2, used: 0 }] })}>
          Add resource
        </AddButton>
      )}
    </Card>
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

/** Right-click menu of a row in view mode: Move up / Move down, and Remove if given (used by features). */
function openMoveMenu(
  e: { clientX: number; clientY: number; preventDefault: () => void },
  name: string,
  index: number,
  count: number,
  onMove: (from: number, to: number) => void,
  remove?: { label: string; onSelect: () => void },
  /** Entries before Move up (Edit …, Add …). */
  first: MenuEntry[] = [],
) {
  e.preventDefault();
  openMenu(
    { x: e.clientX, y: e.clientY },
    [
      ...(first.length ? [...first, 'separator' as const] : []),
      { label: 'Move up', icon: 'chevron-up', disabled: index <= 0, onSelect: () => onMove(index, index - 1) },
      {
        label: 'Move down',
        icon: 'chevron-down',
        disabled: index >= count - 1,
        onSelect: () => onMove(index, index + 1),
      },
      ...(remove ? (['separator', { ...remove, icon: 'trash', danger: true }] as MenuEntry[]) : []),
    ],
    `${name} options`,
  );
}

function Card({
  title,
  children,
  drop,
  onAdd,
  accepts,
}: {
  title: string;
  /** The kinds of element this card takes (`data-accepts`): outlined when one is dragged over the sheet's body. */
  accepts?: string;
  children: ReactNode;
  /** Right-click on the card (not on a row) offers this entry, e.g. *Add attack* (view mode). */
  onAdd?: { label: string; onSelect: () => void }[];
  /** Makes the card a drop target (see `useCopyDrop`); it is outlined while something is dragged over it. */
  drop?: {
    over: boolean;
    /** A healing action is dragged over: the outline is green. */ heal?: boolean;
    /** An attack is dragged over: the outline is red (to tell it from healing). */
    attack?: boolean;
    props: Record<string, unknown>;
  };
}) {
  return (
    <section
      className={`card${drop?.over ? ' card--drop' : ''}${drop?.over && drop.heal ? ' card--drop-heal' : ''}${drop?.over && drop.attack ? ' card--drop-attack' : ''}`}
      aria-label={title}
      data-accepts={accepts}
      {...drop?.props}
      onContextMenu={
        onAdd
          ? (e) => {
              if (e.defaultPrevented) return;
              const target = e.target as HTMLElement;
              if (target.closest('input, textarea, [contenteditable=true], .cm-editor')) return;
              e.preventDefault();
              openMenu(
                { x: e.clientX, y: e.clientY },
                onAdd.map((a) => ({ label: a.label, icon: 'plus' as const, onSelect: a.onSelect })),
                `${title} options`,
              );
            }
          : undefined
      }
    >
      <h3 className="card__title">{title}</h3>
      {children}
    </section>
  );
}

function Stat({ label, children, wide }: { label: string; children: ReactNode; wide?: boolean }) {
  return (
    <div className={`stat${wide ? ' stat--wide' : ''}`}>
      <span className="stat__label">{label}</span>
      <span className="stat__value">{children}</span>
    </div>
  );
}
