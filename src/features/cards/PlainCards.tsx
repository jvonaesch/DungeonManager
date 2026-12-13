import { useEffect, useState, type DragEvent, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import type { FeatureCard, ItemCard, StatCard } from '../../types/cardIndex';
import type { StatSheet } from '../../types/statSheet';
import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { displayName } from '../campaign/fs/paths';
import { useDocuments } from '../documents/documentStore';
import { useWorkspace } from '../workspace/workspaceStore';
import { asksTab } from '../text/linkActions';
import { InlineField } from '../text/InlineField';
import type { FocusHandle } from '../text/InlineEditor';
import { InlineMarkdown } from '../text/TextView';
import { MarkdownField } from '../text/MarkdownField';
import { NumberField, TextField } from '../stat-sheet/fields';
import { plainName } from '../stat-sheet/equipment';
import { ABILITY_ORDER, abilityModifier, formatModifier } from '../stat-sheet/abilities';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import { useFeatureLibrary } from '../library/featureLibrary';
import { useSaveToLibrary } from '../library/useSaveToLibrary';
import { FEATURE_DRAG_TYPE, ITEM_DRAG_TYPE, featureOfCard, itemOfCard } from './cardEdits';
import { editEntry, endEntries, libraryEntries, type PlainCardActions } from './cardMenu';

/**
 * The cards of a card index that the Random Tables and Spell List views do not draw: features, items and stat sheets.
 * They share one frame (`PlainCard`): a head with the title, the options menu and the drag handle, then the body.
 * See docs/ui/Card Index View.md
 */

interface FrameProps {
  /** The name shown in the head (a button or text) and used in labels. */
  name: string;
  live: boolean;
  /** Menu entries of the options button; a right click on the card opens them too. */
  menu: (MenuEntry | null)[];
  dragTitle: string;
  /** Extra drag data set when the head is dragged (besides the card itself, set by the index). */
  onDragStart?: (e: DragEvent) => void;
  /** Elements in the head between the title and the options button. */
  extras?: ReactNode;
  title: ReactNode;
  children: ReactNode;
  cardId: string;
}

/** The frame of a feature, item or stat card. */
function PlainCard({ name, live, menu, dragTitle, onDragStart, extras, title, children, cardId }: FrameProps) {
  const [naming, setNaming] = useState(false);
  const entries = menu.filter((m): m is MenuEntry => m !== null);
  return (
    <div
      className="card tables__card card-index__plain"
      aria-label={name}
      data-card-id={cardId}
      tabIndex={-1}
      onContextMenu={(e) => {
        if (!live || e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
        e.preventDefault();
        openMenu({ x: e.clientX, y: e.clientY }, entries, `${name} options`);
      }}
    >
      <header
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
        <div className="card__title tables__name card-index__title">{title}</div>
        {extras}
        {live && (
          <button
            type="button"
            className="icon-button icon-button--small tables__more"
            title="Card options"
            aria-haspopup="menu"
            onClick={(e) => openMenu(e.currentTarget, entries, `${name} options`)}
          >
            <Icon name="more" size={14} label={`${name} actions`} />
          </button>
        )}
      </header>
      {children}
    </div>
  );
}

export function FeatureCardView({
  card,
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
  const name = plainName(card.name) || 'Unnamed feature';
  const library = useSaveToLibrary(featureOfCard(card), useFeatureLibrary);
  return (
    <PlainCard
      cardId={card.id}
      name={name}
      live={live}
      dragTitle="Drag to reorder, into another card index or onto a stat sheet"
      onDragStart={(e) =>
        e.dataTransfer.setData(FEATURE_DRAG_TYPE, JSON.stringify({ file: path, feature: featureOfCard(card) }))
      }
      menu={[editEntry(actions), ...endEntries(actions, 'feature'), ...libraryEntries(library.items)]}
      title={
        edit ? (
          <InlineField
            path={path}
            label="Feature name"
            value={card.name}
            editable
            focusRef={focusRef}
            onChange={(next) => onChange({ name: next })}
          />
        ) : (
          <>
            <InlineMarkdown path={path} text={card.name || 'Unnamed feature'} />
            {card.source && (
              <span className="text-muted card-index__source">
                {' · '}
                <InlineMarkdown path={path} text={card.source} />
              </span>
            )}
          </>
        )
      }
      extras={
        <>
          {edit && (
            <InlineField
              path={path}
              label="Feature source"
              placeholder="Source"
              value={card.source ?? ''}
              editable
              onChange={(source) => onChange({ source: source || undefined })}
              className="feature__source-input"
            />
          )}
          <SaveToLibraryButton entry={featureOfCard(card)} library={useFeatureLibrary} noun="feature" />
        </>
      }
    >
      <MarkdownField
        path={path}
        label={`${name} description`}
        placeholder="Description (markdown)"
        value={card.description}
        editable={edit}
        empty="No description"
        compact
        onChange={(description) => onChange({ description })}
      />
    </PlainCard>
  );
}

export function ItemCardView({
  card,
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
  const name = plainName(card.name) || 'Unnamed item';
  return (
    <PlainCard
      cardId={card.id}
      name={name}
      live={live}
      dragTitle="Drag to reorder, into another card index or onto a stat sheet"
      onDragStart={(e) =>
        e.dataTransfer.setData(ITEM_DRAG_TYPE, JSON.stringify({ file: path, item: itemOfCard(card) }))
      }
      menu={[editEntry(actions), ...endEntries(actions, 'item')]}
      title={
        edit ? (
          <InlineField
            path={path}
            label="Item name"
            value={card.name}
            editable
            focusRef={focusRef}
            onChange={(next) => onChange({ name: next })}
          />
        ) : (
          <InlineMarkdown path={path} text={card.name || 'Unnamed item'} />
        )
      }
      extras={
        edit ? (
          <NumberField
            label={`${name} quantity`}
            value={card.quantity ?? 1}
            min={0}
            editable
            onChange={(quantity) => onChange({ quantity })}
          />
        ) : card.quantity !== undefined && card.quantity !== 1 ? (
          <span className="text-muted">×{card.quantity}</span>
        ) : null
      }
    >
      {edit ? (
        <TextField
          label={`${name} notes`}
          placeholder="Notes"
          value={card.notes ?? ''}
          editable
          onChange={(notes) => onChange({ notes: notes || undefined })}
        />
      ) : (
        card.notes && (
          <p className="card-index__notes">
            <InlineMarkdown path={path} text={card.notes} />
          </p>
        )
      )}
      {card.contents && card.contents.length > 0 && (
        <ul className="card-index__contents text-muted">
          {card.contents.map((c, i) => (
            <li key={i}>
              {c.quantity} × {c.name}
            </li>
          ))}
        </ul>
      )}
    </PlainCard>
  );
}

/** A compact stat block of a stat sheet of the campaign; the sheet is loaded as a document, so it follows edits. */
export function StatCardView({ card, actions }: { card: StatCard; actions: PlainCardActions }) {
  const { live } = actions;
  const file = card.file;
  const doc = useDocuments((s) => (file ? s.docs[file] : undefined));
  useEffect(() => {
    if (file && !doc) void useDocuments.getState().load(file);
  }, [file, doc]);
  const sheet =
    doc?.parsed.status === 'valid' && doc.parsed.type === 'statSheet' ? (doc.parsed.data as StatSheet) : undefined;
  const name = sheet?.name.trim() || card.name || (file ? displayName(file) : 'Stat sheet');
  const open = (e: { ctrlKey: boolean; metaKey?: boolean; shiftKey: boolean }) =>
    file && useWorkspace.getState().openFile(file, { newTab: asksTab(e) });
  return (
    <PlainCard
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
        ...endEntries(actions, 'stat card'),
      ]}
      title={
        file ? (
          <button type="button" className="card-index__link" onClick={(e) => open(e)} title="Open the stat sheet">
            {name}
          </button>
        ) : (
          name
        )
      }
    >
      {!file ? (
        <p className="text-muted">Its stat sheet was deleted.</p>
      ) : !sheet ? (
        <p className="text-muted">{doc?.error ? 'The stat sheet could not be read.' : 'Loading…'}</p>
      ) : (
        <>
          <p className="card-index__stats">
            <span>AC {sheet.armorClass}</span>
            <span>
              HP {sheet.hitPoints.current}/{sheet.hitPoints.max}
              {sheet.hitPoints.temp ? ` (+${sheet.hitPoints.temp})` : ''}
            </span>
            <span>Speed {sheet.speed}</span>
            <span className="text-muted">
              {sheet.kind === 'creature' && sheet.challengeRating ? `CR ${sheet.challengeRating}` : ''}
              {sheet.kind === 'character' && sheet.classes?.length
                ? sheet.classes.map((c) => `${c.name} ${c.level}`).join(' / ')
                : ''}
            </span>
          </p>
          <dl className="card-index__abilities">
            {ABILITY_ORDER.map((key) => (
              <div key={key}>
                <dt className="text-muted">{key.toUpperCase()}</dt>
                <dd>
                  {sheet.abilities[key]} ({formatModifier(abilityModifier(sheet.abilities[key]))})
                </dd>
              </div>
            ))}
          </dl>
          {sheet.statusEffects.length > 0 && <p className="text-muted">{sheet.statusEffects.join(', ')}</p>}
        </>
      )}
    </PlainCard>
  );
}
