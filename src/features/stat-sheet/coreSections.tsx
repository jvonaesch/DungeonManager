import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { LinkIcon } from '../library/LinkIcon';
import { choose } from '../../app/dialogs/confirmStore';
import { Icon } from '../../icons/Icon';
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
import { asHealingAction, hasAttackDamage, itemAttack } from './itemAttack';
import { useRowReorder } from './useRowReorder';
import {
  COIN_KEYS,
  type Attack,
  type Currency,
  type EquipmentItem,
  type Feature,
  type Resource,
  type StatSheet,
} from '../../types/statSheet';
import { d20 } from '../dice/dice';
import { parseNotation } from '../dice/notation';
import { formatModifier, withHitPoints } from './abilities';
import {
  AddButton,
  DoneButton,
  NumberField,
  Pips,
  RemoveButton,
  Rollable,
  RollableNotation,
  TagList,
  TextField,
} from './fields';
import { MarkdownField } from '../text/MarkdownField';
import { useFocusNew } from './useFocusNew';
import { useRowEdit } from './useRowEdit';
import { useDocuments } from '../documents/documentStore';
import { DRAG_TYPE, draggedPaths } from '../campaign/actions';
import type { ItemFile } from '../../types/item';
import { useSettings } from '../settings/settingsStore';
import { openFeatureLibrary, openItemLibrary } from '../library/libraryPicker';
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
import { featureCardEntries, useSameNameCards } from '../library/cardFileLinks';
import { LinkedName } from '../library/LinkedName';
import { CollapsibleMarkdown } from '../text/CollapsibleMarkdown';
import { useDecoupleMissing } from '../library/useDecoupleMissing';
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
import { insertLinked, keepQuantity, mergeLinked } from './sheetDrop';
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
import { Card, Stat, openMoveMenu } from './sheetParts';
import type { GameSystem, SheetContext, SheetSection } from '../../systems/types';

const MAX_RESOURCE = 30;

/** Attacks and healing actions: rolls, drag and drop, items dropped on it become attacks. */
function AttacksSection({ path, sheet, edit, live, who, set }: SheetContext) {
  const setAttack = (i: number, patch: Partial<Attack>) =>
    set({ attacks: sheet.attacks.map((a, j) => (j === i ? { ...a, ...patch } : a)) });
  const focusNew = useFocusNew();
  /** Attack details (damage type, notes) fold out on their own in edit mode; new attacks start folded out. */
  const attackFolds = useFoldedRows();
  const attackEdit = useRowEdit();
  const startAttackEdit = (i: number) => {
    attackFolds.expand(i);
    attackEdit.start(i);
  };
  const addAttack = () => {
    const i = sheet.attacks.length;
    focusNew.request(`attack:${i}`);
    set({ attacks: [...sheet.attacks, { name: '', damage: '' }] });
    startAttackEdit(i);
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
  return (
    <>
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
    </>
  );
}

/** Features and traits, linked to the library or feature cards. */
function FeaturesSection({ path, sheet, system, edit, live, set }: SheetContext) {
  const setFeature = (i: number, patch: Partial<Feature>) =>
    set({ features: sheet.features.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  const focusNew = useFocusNew();
  const featureEdit = useRowEdit();
  const startFeatureEdit = (i: number) => {
    featureFolds.expand(i);
    featureEdit.start(i);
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
  return (
    <>
      <Card
        title={system.terms.features}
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
    </>
  );
}

/** Free tags: armor, weapons, tools, languages (the title follows the system: *Languages & Perks* in Draw Steel). */
function ProficienciesSection({ path, sheet, system, edit, live, set }: SheetContext) {
  return (
    <Card title={system.terms.proficiencies} accepts="tag">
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
  );
}

function ArmorClassSection({ sheet, edit, set }: SheetContext) {
  return (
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
  );
}

/** Speed, with the system's unit (feet in D&D, squares in Draw Steel). */
function SpeedSection({ sheet, system, edit, set }: SheetContext) {
  return (
    <Stat label="Speed">
      <NumberField
        label="Speed"
        value={sheet.speed}
        min={0}
        max={999}
        editable={edit}
        onChange={(speed) => set({ speed })}
      />
      {system.terms.speedUnit && <span className="text-muted">{system.terms.speedUnit}</span>}
    </Stat>
  );
}

/** Hit points (current, maximum, temporary), named by the system (*Stamina* in Draw Steel), with its state (*Winded*). */
function HitPointsSection({ sheet, system, edit, live, set }: SheetContext) {
  const setHitPoints = (hitPoints: StatSheet['hitPoints']) => set(withHitPoints(sheet, hitPoints));
  const state = system.hitPointsState?.(sheet);
  return (
    <Stat label={system.terms.hitPoints} wide>
      <span className="hp">
        <NumberField
          label={`Current ${system.terms.hitPoints.toLowerCase()}`}
          value={sheet.hitPoints.current}
          min={-999}
          max={9999}
          editable={live}
          className="hp__current"
          onChange={(current) => setHitPoints({ ...sheet.hitPoints, current })}
        />
        <span className="text-muted">/</span>
        <NumberField
          label={`Maximum ${system.terms.hitPoints.toLowerCase()}`}
          value={sheet.hitPoints.max}
          min={0}
          editable={edit}
          onChange={(max) => setHitPoints({ ...sheet.hitPoints, max })}
        />
        <span className="hp__temp">
          <span className="text-muted">Temp</span>
          <NumberField
            label={`Temporary ${system.terms.hitPoints.toLowerCase()}`}
            value={sheet.hitPoints.temp}
            min={0}
            editable={live}
            onChange={(temp) => setHitPoints({ ...sheet.hitPoints, temp })}
          />
        </span>
        {state && <span className="hp__state">{state}</span>}
      </span>
    </Stat>
  );
}

function XpSection({ sheet, live, set }: SheetContext) {
  return (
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
  );
}

/** Status effects with durations; the system's conditions are offered while typing. */
function StatusEffectsSection({ sheet, system, live, set }: SheetContext) {
  return (
    <div className="sheet__status-item">
      <h3>Status effects</h3>
      <TagList
        label="Status effects"
        items={sheet.statusEffects}
        editable={live}
        placeholder="Add a status effect…"
        suggestions={system.conditions}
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
  );
}

/**
 * The system's attributes next to the portrait: D&D ability scores (the modifier rolls a check, the score is below it)
 * or Draw Steel characteristics (the value is the bonus and rolls a test).
 */
function AttributesSection({ sheet, system, edit, who, set }: SheetContext) {
  return (
    <ul className="sheet__abilities" aria-label={system.terms.attributes}>
      {system.attributes.map((attribute) => {
        const bonus = system.attributeBonus(sheet, attribute.id);
        const check = `${attribute.name} ${system.terms.check}`;
        return (
          <li key={attribute.id} className="ability">
            <span className="ability__name" title={attribute.name}>
              {attribute.abbr}
            </span>
            {system.attributeScores || !edit ? (
              <Rollable
                dice={system.checkDice(bonus)}
                label={`${who} · ${check}`}
                name={check}
                className="ability__mod"
              >
                {formatModifier(bonus)}
              </Rollable>
            ) : null}
            {(system.attributeScores || edit) && (
              <NumberField
                label={`${attribute.name} ${system.attributeScores ? 'score' : 'value'}`}
                value={system.attributeValue(sheet, attribute.id)}
                min={attribute.min}
                max={attribute.max}
                editable={edit}
                className={system.attributeScores ? 'ability__score' : 'ability__mod'}
                onChange={(v) => set(system.withAttribute(sheet, attribute.id, v))}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

/** Who the sheet is when the system has nothing of its own: character or creature, and a free type. */
function IdentitySection({ sheet, edit, set }: SheetContext) {
  if (!edit)
    return (
      <p className="sheet__subtitle text-muted">
        {[sheet.race, sheet.kind === 'creature' ? 'Creature' : 'Character'].filter(Boolean).join(' · ')}
      </p>
    );
  return (
    <div className="sheet__identity-edit">
      <KindSelect sheet={sheet} set={set} />
      <TextField
        label="Type"
        placeholder="Type, e.g. Human"
        value={sheet.race ?? ''}
        editable
        onChange={(race) => set({ race: race || undefined })}
        className="sheet__short-input"
      />
    </div>
  );
}

/** Edit mode: whether the sheet is a character or a creature. For extensions' identity sections too. */
export function KindSelect({ sheet, set }: Pick<SheetContext, 'sheet' | 'set'>) {
  return (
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
  );
}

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

const COIN_NAMES: Record<keyof Currency, string> = {
  cp: 'Copper',
  sp: 'Silver',
  ep: 'Electrum',
  gp: 'Gold',
  pp: 'Platinum',
};

/**
 * Coins and the item list. Quantities, adding (by name or from the SRD), removing and unpacking items stay
 * live in view mode, since they change during play; names and notes are edited in edit mode.
 * See docs/ui/Stat Sheet View.md#Equipment
 */
function EquipmentCard({
  path,
  sheet,
  system,
  edit,
  live,
  set,
}: {
  path: string;
  sheet: StatSheet;
  system: GameSystem;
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
      {/* Coins only in systems with D&D's currency (Draw Steel has none). */}
      {system.mechanics.currency && (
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
      )}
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

/**
 * The core sections of the stat sheet; a system's layout picks and orders them by id (see `SheetLayout`).
 * See docs/ui/Stat Sheet View.md#Sections
 */
export const CORE_SECTIONS: Record<string, SheetSection> = {
  identity: { Component: IdentitySection },
  attributes: { Component: AttributesSection, visible: ({ system }) => system.attributes.length > 0 },
  armorClass: { Component: ArmorClassSection },
  speed: { Component: SpeedSection },
  hitPoints: { Component: HitPointsSection },
  /** Creatures have no XP of their own to track (the CR or level stands for it). */
  xp: { Component: XpSection, visible: ({ character }) => character },
  statusEffects: { Component: StatusEffectsSection },
  attacks: { Component: AttacksSection },
  features: { Component: FeaturesSection },
  proficiencies: { Component: ProficienciesSection },
  equipment: {
    Component: EquipmentCard,
    visible: ({ edit, character, sheet }) => !!(edit || character || sheet.equipment?.length || sheet.currency),
  },
  resources: { Component: ResourcesCard, visible: ({ edit, sheet }) => edit || !!sheet.resources?.length },
};
