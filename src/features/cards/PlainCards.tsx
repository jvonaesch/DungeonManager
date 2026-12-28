import { useEffect, useMemo, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { Reveal } from '../../app/dialogs/Reveal';
import { useSmoothHeight } from '../../app/dialogs/useSmoothHeight';
import { useTitleCentre } from './titleCentre';
import { CardEnlargeTool, CardLinkTool, CardOptionsTool } from './cardTools';
import type { CardToolsKind } from './cardToolsConfig';
import { restMessage, restSheet, type RestKind } from '../stat-sheet/rest';
import { useGameSystem } from '../../systems/campaignSystem';
import { useTimedNote } from '../stat-sheet/useTimedNote';
import { Icon } from '../../icons/Icon';
import { PortraitButton } from '../stat-sheet/PortraitButton';
import { PortraitLightbox } from '../stat-sheet/PortraitLightbox';
import { usePortraitUrl } from '../stat-sheet/portrait';
import { EntryBody } from '../library/LibraryEntryCard';
import { Popup } from '../../app/dialogs/Popup';
import type { FeatureCard, FileCard, ItemCard, PictureCard, StatCard } from '../../types/cardIndex';
import type { StatSheet } from '../../types/statSheet';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { useWorkspace, type TabOpen } from '../workspace/workspaceStore';
import { asksTab } from '../text/linkActions';
import { EmbedPreview } from '../text/EmbedPreview';
import { fileTypeIcon, useFileType } from '../campaign/fileType';
import { InlineField } from '../text/InlineField';
import type { FocusHandle } from '../text/InlineEditor';
import { InlineMarkdown } from '../text/TextView';
import { MarkdownField } from '../text/MarkdownField';
import { plainName } from '../stat-sheet/equipment';
import { serializeDataFile } from '../../types/dataFile';
import type { Participant } from '../../types/initiative';
import type { EquipmentItem, Feature, Spell } from '../../types/statSheet';
import { useResolvedItems } from '../items/useItemLookup';
import { useResolvedSpells } from '../spell-list/useSpellLookup';
import { CombatantBar } from '../initiative/CombatantBar';
import { Avatar, HitPointsBlock, SheetNameButton, SheetSourceIcon } from '../initiative/CombatantParts';
import { ResourcePanel } from '../initiative/ResourcePanel';
import { sheetWithResourceUsed } from '../initiative/resources';
import { writeLiveValues, type LiveValues } from '../initiative/linkedSheets';
import { sheetSummary } from '../library/sheetLibrary';
import { ConcentrationLine } from '../stat-sheet/ConcentrationLine';
import '../../styles/initiative.css';
import '../../styles/party.css';
import type { LibraryScope } from '../library/libraryStore';
import { useFeatureLibrary } from '../library/featureLibrary';
import { useFeatureLookup, useResolvedFeatures } from '../features/useFeatureLookup';
import {
  featureLinkSource,
  globalFeatureLink,
  isFeatureSynced,
  libraryFeatureLink,
  resolveFeature,
} from '../features/featureLinks';
import { featureLinkEntries } from '../features/featureLinkMenu';
import { featureNameEditable, featureSourceOf, writeFeatureSource } from '../features/featureSource';
import { LinkedName } from '../library/LinkedName';
import { useDecoupleMissing } from '../library/useDecoupleMissing';
import { useItemLibrary } from '../library/itemLibrary';
import {
  globalItemLink,
  isItemSynced,
  itemLinkSource,
  libraryItemLink,
  resolveItem,
  syncedLibraryOf,
} from '../items/itemLinks';
import { itemLinkEntries } from '../items/itemLinkMenu';
import { itemNameEditable, itemSourceOf, writeItemSource } from '../items/itemSource';
import { useItemLookup } from '../items/useItemLookup';
import { useItemFields } from '../items/ItemFieldBar';
import { rarityOf } from '../items/itemFields';
import { itemToFile } from '../items/itemToFile';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE, featureOfCard, itemOfCard } from './cardEdits';
import { editEntry, endEntries, libraryEntries, type PlainCardActions } from './cardMenu';

/**
 * The cards of a card index that the Random Tables and Spell List views do not draw: features, items and stat sheets.
 * They share one frame (`PlainCard`): a head with the title, the options menu and the drag handle, then the body.
 * See docs/ui/Card Index View.md
 */

interface FrameProps {
  /** Which card tools the head shows (see cardTools.tsx). */
  kind: CardToolsKind;
  /** The name shown in the head (a button or text) and used in labels. */
  name: string;
  live: boolean;
  /** Menu entries of the options button; a right click on the card opens them too. */
  menu: (MenuEntry | null)[];
  dragTitle: string;
  /** Extra drag data set when the head is dragged (besides the card itself, set by the index). */
  onDragStart?: (e: DragEvent) => void;
  /** The picture or the type's icon left of the title, centred with it. */
  lead?: ReactNode;
  /** Elements in the head between the title and the options button. */
  extras?: ReactNode;
  title: ReactNode;
  children: ReactNode;
  cardId: string;
  /** The card's body shown large in a popup; with it the head has an Enlarge button. */
  large?: ReactNode;
  /** An item's rarity: colours the picture frame. */
  rarity?: string;
  /** The card's edit toggle, repeated in the enlarged popup (absent when the whole file is in edit mode). */
  editToggle?: { editing: boolean; onToggle: () => void };
}

/** The Edit / Done editing toggle shown in the header of an enlarged card. */
export function PopupEditButton({ editing, onToggle }: { editing: boolean; onToggle: () => void }) {
  const label = editing ? 'Done editing' : 'Edit';
  return (
    <button type="button" className="icon-button" title={label} onClick={onToggle}>
      <Icon name={editing ? 'check' : 'pencil'} label={label} />
    </button>
  );
}

/** The frame of a feature, item or stat card. */
function PlainCard({
  kind,
  name,
  live,
  menu,
  dragTitle,
  onDragStart,
  lead,
  extras,
  title,
  children,
  cardId,
  large,
  editToggle,
  rarity,
}: FrameProps) {
  const [naming, setNaming] = useState(false);
  const headRef = useRef<HTMLElement>(null);
  useTitleCentre(headRef);
  // Going into edit mode (or anything else) that changes the height of the card animates it, like a popup.
  const cardRef = useRef<HTMLElement>(null);
  useSmoothHeight(cardRef);
  const [enlarged, setEnlarged] = useState(false);
  const entries = menu.filter((m): m is MenuEntry => m !== null);
  return (
    <div
      ref={cardRef as React.RefObject<HTMLDivElement>}
      className="card tables__card card-index__plain"
      aria-label={name}
      data-card-id={cardId}
      data-rarity={rarity}
      data-editing={editToggle?.editing || undefined}
      tabIndex={-1}
      onContextMenu={(e) => {
        if (!live || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        e.preventDefault();
        openMenu({ x: e.clientX, y: e.clientY }, entries, `${name} options`);
      }}
    >
      <header
        ref={headRef}
        className="tables__card-head card-index__head"
        draggable={live && !naming}
        onFocus={(e) =>
          (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) && setNaming(true)
        }
        onBlur={() => setNaming(false)}
        title={live ? dragTitle : undefined}
        onDragStart={(e) => {
          e.dataTransfer.effectAllowed = 'copyMove';
          onDragStart?.(e);
        }}
      >
        {lead}
        <div className="card__title tables__name card-index__title">{title}</div>
        {extras}
        {large && <CardEnlargeTool kind={kind} name={name} onEnlarge={() => setEnlarged(true)} />}
        <CardOptionsTool
          kind={kind}
          name={name}
          live={live}
          items={() => entries}
          onDone={editToggle?.editing ? editToggle.onToggle : undefined}
        />
      </header>
      {children}
      {large && (
        <Popup
          open={enlarged}
          // The layout of the library's card for the same kind of entry (features, items, spells): large.
          maximised={kind === 'feature' || kind === 'item'}
          titleIcon="cards"
          title={name}
          onClose={() => setEnlarged(false)}
          headerActions={editToggle && <PopupEditButton {...editToggle} />}
        >
          <div className="card-index__large">{large}</div>
        </Popup>
      )}
    </div>
  );
}

export function FeatureCardView({
  card: own,
  actions,
  onChange,
  focusRef,
}: {
  card: FeatureCard;
  actions: PlainCardActions;
  onChange: (patch: Partial<FeatureCard>) => void;
  focusRef: (handle: FocusHandle | null) => void;
}) {
  const { tabEdit, editing, live, path } = actions;
  const edit = tabEdit || (live && editing);
  // A linked feature shows the content of its source; editing a synced one writes the change to that source (see Feature Links).
  const lookup = useFeatureLookup([own]);
  const card = useMemo(() => resolveFeature(own, lookup), [own, lookup]);
  const synced = isFeatureSynced(own);
  const source = synced ? featureSourceOf(own, lookup) : undefined;
  const fields = edit && (!synced || !!source);
  const change = (patch: Partial<FeatureCard>) => (source ? void writeFeatureSource(source, patch) : onChange(patch));
  const name = plainName(card.name) || 'Unnamed feature';
  const campaignLoaded = useFeatureLibrary((s) => s.loaded);
  // A feature whose source is gone keeps its content and loses the link.
  useDecoupleMissing(
    [own],
    (link) => featureLinkSource(link, lookup),
    campaignLoaded,
    live,
    () => onChange({ link: undefined }),
  );
  // Saving to the library (the bookmark or the menu) links the card to the entry it saved.
  const linkSaved = (scope: LibraryScope) => {
    if (own.link) return;
    onChange({ link: scope === 'global' ? globalFeatureLink(card.name.trim()) : libraryFeatureLink(card.name.trim()) });
  };
  const library = useSaveToLibrary(featureOfCard(card), useFeatureLibrary, linkSaved);
  return (
    <PlainCard
      kind="feature"
      lead={<Icon name="bolt" size={16} className="card-index__lead" />}
      cardId={card.id}
      name={name}
      live={live}
      editToggle={live && !tabEdit ? { editing, onToggle: actions.onToggleEdit } : undefined}
      large={
        fields ? (
          <MarkdownField
            path={path}
            label={`${name} description`}
            placeholder="Description (markdown)"
            value={card.description}
            editable
            onChange={(description) => change({ description })}
          />
        ) : (
          <div className="library-card" data-kind="features">
            <EntryBody kind="features" entry={featureOfCard(card)} />
          </div>
        )
      }
      dragTitle="Drag to reorder, into another card index or onto a stat sheet"
      onDragStart={(e) =>
        e.dataTransfer.setData(FEATURE_DRAG_TYPE, JSON.stringify({ file: path, feature: featureOfCard(card) }))
      }
      menu={[
        editEntry(actions),
        ...(live ? featureLinkEntries(own, lookup, (next) => onChange({ ...next, link: next.link })) : []),
        ...endEntries(actions, 'feature'),
        ...libraryEntries(library.items),
      ]}
      title={
        fields && (!source || featureNameEditable(source)) ? (
          <InlineField
            path={path}
            label="Feature name"
            value={card.name}
            editable
            focusRef={focusRef}
            onChange={(next) => change({ name: next })}
          />
        ) : (
          <>
            {own.link ? (
              <LinkedName kind="features" link={own.link}>
                {name}
              </LinkedName>
            ) : (
              <InlineMarkdown path={path} text={card.name || 'Unnamed feature'} />
            )}
            {card.source && (
              <span className="text-muted card-index__source" title={card.source}>
                {' · '}
                <InlineMarkdown path={path} text={card.source} />
              </span>
            )}
            <CardLinkTool kind="feature" link={own.link} inline />
          </>
        )
      }
      extras={
        <>
          <Reveal show={!!fields}>
            <InlineField
              path={path}
              label="Feature source"
              placeholder="Source"
              value={card.source ?? ''}
              editable
              onChange={(next) => change({ source: next || undefined })}
              className="feature__source-input"
            />
          </Reveal>
          {fields && (!source || featureNameEditable(source)) && <CardLinkTool kind="feature" link={own.link} />}
        </>
      }
    >
      <MarkdownField
        path={path}
        label={`${name} description`}
        placeholder="Description (markdown)"
        value={card.description}
        editable={fields}
        empty="No description"
        compact
        onChange={(description) => change({ description })}
      />
    </PlainCard>
  );
}

export function ItemCardView({
  card: own,
  actions,
  onChange,
  focusRef,
}: {
  card: ItemCard;
  actions: PlainCardActions;
  onChange: (patch: Partial<ItemCard>) => void;
  focusRef: (handle: FocusHandle | null) => void;
}) {
  const { tabEdit, editing, live, path } = actions;
  const edit = tabEdit || (live && editing);
  // A linked item shows the content of its source; editing a synced one writes the change to that source (see Item Links).
  const lookup = useItemLookup([own]);
  const card = useMemo(() => resolveItem(own, lookup), [own, lookup]);
  const synced = isItemSynced(own);
  const source = synced ? itemSourceOf(own, lookup) : undefined;
  const fields = edit && (!synced || !!source);
  const change = (patch: Partial<ItemCard>) => (source ? void writeItemSource(source, patch) : onChange(patch));
  const name = plainName(card.name) || 'Unnamed item';
  const campaignItemsLoaded = useItemLibrary((s) => s.loaded);
  // An item whose source is gone keeps its content and loses the link.
  useDecoupleMissing(
    [own],
    (link) => itemLinkSource(link, lookup),
    campaignItemsLoaded,
    live,
    () => onChange({ link: undefined }),
  );
  const statFields = useItemFields({ item: card, edit: fields, onChange: (patch) => change(patch), fold: true });
  const linkSaved = (scope: LibraryScope) => {
    if (own.link) return;
    onChange({ link: scope === 'global' ? globalItemLink(card.name.trim()) : libraryItemLink(card.name.trim()) });
  };
  const library = useSaveToLibrary(itemOfCard(card), useItemLibrary, linkSaved, syncedLibraryOf(own));
  const contents = card.contents && card.contents.length > 0 && (
    <ul className="card-index__contents text-muted">
      {card.contents.map((c, i) => (
        <li key={i}>
          {c.quantity} × {c.name}
        </li>
      ))}
    </ul>
  );
  return (
    <PlainCard
      kind="item"
      lead={
        <PortraitButton
          name={name}
          portrait={(card as { picture?: string }).picture}
          noun="picture"
          className="card-index__thumb"
        />
      }
      cardId={card.id}
      name={name}
      live={live}
      rarity={rarityOf(card)}
      editToggle={live && !tabEdit ? { editing, onToggle: actions.onToggleEdit } : undefined}
      large={
        fields ? (
          <>
            <Reveal show={!!statFields.buttons} className="reveal--block">
              <div className="item-fields__buttons">{statFields.buttons}</div>
            </Reveal>
            {statFields.widgets}
            <MarkdownField
              path={path}
              label={`${name} notes`}
              placeholder="Notes (markdown)"
              value={card.notes ?? ''}
              editable
              onChange={(notes) => change({ notes: notes || undefined })}
            />
            {contents}
          </>
        ) : (
          <div className="library-card" data-kind="items">
            <EntryBody kind="items" entry={itemOfCard(card)} />
          </div>
        )
      }
      dragTitle="Drag to reorder, into another card index or onto a stat sheet"
      onDragStart={(e) =>
        e.dataTransfer.setData(ITEM_DRAG_TYPE, JSON.stringify({ file: path, id: card.id, item: itemOfCard(card) }))
      }
      menu={[
        editEntry(actions),
        ...(live ? itemLinkEntries(own, lookup, (next) => onChange({ ...next, link: next.link })) : []),
        ...(live
          ? [
              {
                label: 'Make item file',
                icon: 'chest' as const,
                disabled: !!own.link?.file,
                onSelect: () =>
                  void itemToFile(path, card).then((link) => {
                    if (link) onChange({ link });
                  }),
              },
            ]
          : []),
        ...endEntries(actions, 'item'),
        ...libraryEntries(library.items),
      ]}
      title={
        fields ? (
          !source || itemNameEditable(source) ? (
            <InlineField
              path={path}
              label="Item name"
              value={card.name}
              editable
              focusRef={focusRef}
              onChange={(next) => change({ name: next })}
            />
          ) : (
            <>
              <LinkedName kind="items" link={own.link}>
                {name}
              </LinkedName>
              <CardLinkTool kind="item" link={own.link} inline />
            </>
          )
        ) : own.link ? (
          <>
            <LinkedName kind="items" link={own.link}>
              {name}
            </LinkedName>
            <CardLinkTool kind="item" link={own.link} inline />
          </>
        ) : (
          <InlineMarkdown path={path} text={card.name || 'Unnamed item'} />
        )
      }
      extras={fields && (!source || itemNameEditable(source)) ? <CardLinkTool kind="item" link={own.link} /> : null}
    >
      <Reveal show={!!statFields.buttons} className="reveal--block">
        <div className="item-fields__buttons">{statFields.buttons}</div>
      </Reveal>
      {statFields.widgets}
      {fields ? (
        <MarkdownField
          path={path}
          label={`${name} notes`}
          placeholder="Notes (markdown)"
          value={card.notes ?? ''}
          editable
          compact
          onChange={(notes) => change({ notes: notes || undefined })}
        />
      ) : (
        card.notes && (
          <div className="card-index__description">
            <MarkdownField path={path} label={`${name} notes`} value={card.notes} editable={false} />
          </div>
        )
      )}
      {contents}
    </PlainCard>
  );
}

const NO_SPELLS: Spell[] = [];
const NO_FEATURES: Feature[] = [];
const NO_ITEMS: EquipmentItem[] = [];

/** A participant that stands for a sheet that is read from and written to directly (HP, conditions, resources). */
const sheetParticipant = (id: string, file: string, sheet: StatSheet): Participant => ({
  id,
  name: sheet.name,
  statSheet: file,
  sync: true,
  initiative: null,
  hp: sheet.hitPoints,
  statusEffects: sheet.statusEffects,
  concentration: sheet.concentration ?? null,
});

/**
 * The stat block of a stat sheet of the campaign, drawn like a member of a party (portrait, name, armor class,
 * summary, hit points and the button bar); the sheet is loaded as a document, so it follows edits and live values
 * are written back to it. See docs/ui/Card Index View.md
 */
export function StatCardView({ card, actions }: { card: StatCard; actions: PlainCardActions }) {
  const { live } = actions;
  const file = card.file;
  const doc = useDocuments((s) => (file ? s.docs[file] : undefined));
  useEffect(() => {
    if (file && !doc) void useDocuments.getState().load(file);
  }, [file, doc]);
  const sheet =
    doc?.parsed.status === 'valid' && doc.parsed.type === 'statSheet' ? (doc.parsed.data as StatSheet) : undefined;
  const spells = useResolvedSpells(sheet?.spellcasting?.spells ?? NO_SPELLS);
  // Linked features show the content of their library feature or feature card.
  const features = useResolvedFeatures(sheet?.features ?? NO_FEATURES);
  const items = useResolvedItems(sheet?.equipment ?? NO_ITEMS);
  const name = sheet?.name.trim() || card.name || (file ? displayName(file) : 'Stat sheet');
  const open = (e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }) =>
    file && useWorkspace.getState().openFile(file, { newTab: asksTab(e) });
  const onLive = (values: Partial<LiveValues>) => file && sheet && writeLiveValues(file, sheet, values);
  const [restNote, setRestNote] = useTimedNote();
  const system = useGameSystem();
  const rest = (kind: RestKind) => {
    if (!file || !sheet) return;
    const result = restSheet(sheet, kind, system);
    if (result.sheet !== sheet) useDocuments.getState().setText(file, serializeDataFile(result.sheet));
    setRestNote(restMessage(kind, result.restored, undefined, system));
  };
  return (
    <PlainCard
      kind="stat"
      cardId={card.id}
      name={name}
      live={live}
      dragTitle="Drag to reorder, into another card index, or into an initiative, party or table like its file"
      onDragStart={(e) => {
        if (!file) return;
        e.dataTransfer.setData('application/x-dungeon-manager-path', file);
      }}
      menu={[
        file
          ? { label: 'Open stat sheet', icon: 'user', onSelect: () => open({ ctrlKey: false, shiftKey: false }) }
          : null,
        file && sheet ? 'separator' : null,
        ...(file && sheet
          ? system.rests.kinds.map((kind) => ({
              label: system.rests.labels[kind],
              icon: kind === 'short' ? ('hourglass' as const) : ('moon' as const),
              onSelect: () => rest(kind),
            }))
          : []),
        ...endEntries(actions, 'stat card'),
      ]}
      title={
        <>
          {sheet && <Avatar name={name} sheet={sheet} />}
          <span className="card-index__namewrap">
            {file ? (
              <SheetNameButton
                path={file}
                onOpen={(e) => open(e)}
                className="card-index__link"
                title="Open the stat sheet"
              >
                {name}
              </SheetNameButton>
            ) : (
              name
            )}
            {file && sheet && <SheetSourceIcon path={file} synced />}
          </span>
        </>
      }
      extras={
        sheet && (
          <div className="combatant__frame combatant__ac" title="Armor Class">
            <Icon name="shield" size={14} label="Armor Class" />
            <span className="num-value">{sheet.armorClass}</span>
          </div>
        )
      }
    >
      {!file ? (
        <p className="text-muted">Its stat sheet was deleted.</p>
      ) : !sheet ? (
        <p className="text-muted">{doc?.error ? 'The stat sheet could not be read.' : 'Loading…'}</p>
      ) : (
        <>
          <p className="text-muted party__summary">{sheetSummary(sheet)}</p>
          {restNote && (
            <p className="sheet__rest-note text-muted" role="status">
              {restNote}
            </p>
          )}
          <HitPointsBlock
            name={name}
            hp={sheet.hitPoints}
            live={live}
            maxEditable={false}
            onChange={(hp) => onLive({ hp })}
          />
          <CombatantBar
            name={name}
            live={live}
            statusEffects={sheet.statusEffects}
            onStatusEffects={(statusEffects) => onLive({ statusEffects })}
            effectRounds={sheet.effectRounds}
            onEffectRounds={(effectRounds) => onLive({ effectRounds })}
            spells={spells}
            features={features}
            items={items}
            concentration={sheet.concentration ?? null}
            onConcentrate={(concentration) => onLive({ concentration })}
            resources={
              <ResourcePanel
                participant={sheetParticipant(card.id, file, sheet)}
                sheet={sheet}
                live={live}
                edit={false}
                onUpdate={() => undefined}
                onResource={(key, used) =>
                  useDocuments.getState().setText(file, serializeDataFile(sheetWithResourceUsed(sheet, key, used)))
                }
              />
            }
          />
          {sheet.concentration && (
            <ConcentrationLine
              name={name}
              concentration={sheet.concentration}
              live={live}
              onEnd={() => onLive({ concentration: null })}
            />
          )}
        </>
      )}
    </PlainCard>
  );
}

/**
 * A file card: the preview of any file of the campaign, drawn like the `![[File]]` tile but inside the card's frame.
 * The name opens the file, the Enlarge button shows the preview in a popup. The card keeps no copy of the file.
 */
export function FileCardView({ card, actions }: { card: FileCard; actions: PlainCardActions }) {
  const { live } = actions;
  const { file, heading } = card;
  const type = useFileType(file);
  const name = card.name || displayName(file);
  const open = (newTab: TabOpen) => useWorkspace.getState().openFile(file, { newTab });
  const target = { file, heading: heading ?? '' };
  const preview = <EmbedPreview frameless target={target} open={(_t, newTab) => open(newTab)} />;
  return (
    <PlainCard
      kind="file"
      lead={<Icon name={fileTypeIcon(type)} size={16} className="card-index__lead" />}
      cardId={card.id}
      name={name}
      live={live}
      dragTitle="Drag to reorder, into another card index, or into an initiative, party or table like its file"
      onDragStart={(e) => e.dataTransfer.setData('application/x-dungeon-manager-path', file)}
      menu={[
        { label: 'Open file', icon: 'file', onSelect: () => open(false) },
        { label: 'Open in new tab', icon: 'file', onSelect: () => open(true) },
        ...endEntries(actions, 'file card'),
      ]}
      title={
        <button
          type="button"
          className="card-index__link"
          onClick={(e) => open(asksTab(e))}
          title="Open the original file"
        >
          {name}
        </button>
      }
      large={preview}
    >
      {preview}
    </PlainCard>
  );
}

/**
 * A picture card: an image file of the campaign shown at full width, with an optional caption. Clicking the image
 * enlarges it; the name opens the image file. The card keeps no copy of the image. See docs/ui/Card Index View.md
 */
export function PictureCardView({
  card,
  actions,
  focusRef,
  onChange,
}: {
  card: PictureCard;
  actions: PlainCardActions;
  focusRef: (handle: FocusHandle | null) => void;
  onChange: (patch: Partial<PictureCard>) => void;
}) {
  const { live, tabEdit, editing, path } = actions;
  const edit = tabEdit || (live && editing);
  const file = card.file;
  const url = usePortraitUrl(file);
  const [failed, setFailed] = useState<string | null>(null);
  const [enlarged, setEnlarged] = useState(false);
  const shown = url && failed !== url ? url : null;
  const name = plainName(card.name) || (file ? displayName(file) : 'Picture');
  const open = (e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }) =>
    file && useWorkspace.getState().openFile(file, { newTab: asksTab(e) });
  return (
    <PlainCard
      kind="picture"
      lead={<Icon name="image" size={16} className="card-index__lead" />}
      cardId={card.id}
      name={name}
      live={live}
      editToggle={live && !tabEdit ? { editing, onToggle: actions.onToggleEdit } : undefined}
      dragTitle="Drag to reorder, into another card index, or into an initiative, party or table like its file"
      onDragStart={(e) => file && e.dataTransfer.setData('application/x-dungeon-manager-path', file)}
      menu={[
        editEntry(actions),
        file
          ? { label: 'Open picture file', icon: 'image', onSelect: () => open({ ctrlKey: false, shiftKey: false }) }
          : null,
        file
          ? { label: 'Open in new tab', icon: 'image', onSelect: () => open({ ctrlKey: true, shiftKey: false }) }
          : null,
        ...endEntries(actions, 'picture card'),
      ]}
      title={
        edit ? (
          <InlineField
            path={path}
            label="Picture name"
            value={card.name}
            editable
            focusRef={focusRef}
            onChange={(next) => onChange({ name: next })}
          />
        ) : file ? (
          <button type="button" className="card-index__link" onClick={(e) => open(e)} title="Open the picture file">
            {name}
          </button>
        ) : (
          <span>{name}</span>
        )
      }
    >
      {shown ? (
        <button
          type="button"
          className="card-index__picture"
          title="Enlarge picture"
          aria-label={`Enlarge ${name}`}
          onClick={() => setEnlarged(true)}
        >
          <img src={shown} alt={name} onError={() => setFailed(shown)} />
        </button>
      ) : (
        <p className="text-muted card-index__picture-missing">
          {file ? (url ? 'The picture could not be shown.' : 'Loading the picture…') : 'The picture file is missing.'}
        </p>
      )}
      <PortraitLightbox url={shown} initial="" alt={name} open={enlarged} onClose={() => setEnlarged(false)} />
      {edit ? (
        <InlineField
          path={path}
          label="Caption"
          placeholder="Caption"
          value={card.caption ?? ''}
          editable
          className="card-index__caption"
          onChange={(caption) => onChange({ caption: caption || undefined })}
        />
      ) : (
        card.caption && (
          <p className="card-index__caption text-muted">
            <InlineMarkdown path={path} text={card.caption} />
          </p>
        )
      )}
    </PlainCard>
  );
}
