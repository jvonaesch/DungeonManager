import { useEffect, useMemo, useRef, useState } from 'react';
import { Reveal } from '../../app/dialogs/Reveal';
import { confirm } from '../../app/dialogs/confirmStore';
import { openMenu } from '../../app/menu/menuStore';
import { useUi } from '../../app/uiStore';
import { Icon } from '../../icons/Icon';
import type { ItemFile } from '../../types/item';
import type { PackContent } from '../../types/statSheet';
import { displayName } from '../campaign/fs/paths';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import { toLibraryItem, useItemLibrary, type LibraryItem } from '../library/itemLibrary';
import type { LibraryScope } from '../library/libraryStore';
import { LinkedName } from '../library/LinkedName';
import { AddButton, NumberField, RemoveButton, TextField } from '../stat-sheet/fields';
import { PortraitField } from '../stat-sheet/PortraitField';
import { usePortraitBanner } from '../stat-sheet/portraitBanner';
import { openSrdEquipment } from '../srd/equipmentPicker';
import { useSrdAvailable } from '../../systems/campaignSystem';
import { useDecoupleMissing } from '../library/useDecoupleMissing';
import { MarkdownField } from '../text/MarkdownField';
import {
  globalItemLink,
  isItemSynced,
  itemLinkSource,
  libraryItemLink,
  resolveItem,
  syncedLibraryOf,
} from './itemLinks';
import { itemLinkEntries } from './itemLinkMenu';
import { itemNameEditable, itemSourceOf, writeItemSource } from './itemSource';
import { useItemFields } from './ItemFieldBar';
import { rarityOf } from './itemFields';
import { useItemLookup } from './useItemLookup';
import '../../styles/tables.css';

interface ItemFileViewProps {
  path: string;
  item: ItemFile;
  mode: 'view' | 'edit';
  writable: boolean;
  onChange: (next: ItemFile) => void;
}

/**
 * The view of an item file (`type: item`): the link options on top, then the picture and name, the description (the
 * main body, markdown) and the pack contents. Like an item card it can
 * link to a library item, an item card or another item file; a synced item shows what its source shows, and editing it
 * writes the change to that source. Stat sheet items and item cards link to this file. See docs/ui/Item View.md
 */
export function ItemFileView({ path, item: own, mode, writable, onChange }: ItemFileViewProps) {
  const edit = writable && mode === 'edit';
  const nameField = useNameField(path);
  const lookup = useItemLookup([own]);
  const item = useMemo(() => resolveItem(own, lookup), [own, lookup]);
  const synced = isItemSynced(own);
  const source = synced ? itemSourceOf(own, lookup) : undefined;
  const fields = edit && (!synced || !!source);
  const latest = useRef(own);
  /** The SRD search belongs to the D&D 5e extension. */
  const srd = useSrdAvailable();
  useEffect(() => {
    latest.current = own;
  }, [own]);
  const change = (patch: Partial<ItemFile>) => {
    if (source) return void writeItemSource(source, patch);
    const next = { ...latest.current, ...patch } as ItemFile;
    for (const [k, v] of Object.entries(patch)) if (v === undefined) delete (next as Record<string, unknown>)[k];
    onChange(next);
  };
  const campaignItemsLoaded = useItemLibrary((s) => s.loaded);
  // An item whose source is gone keeps its content and loses the link.
  useDecoupleMissing(
    [own],
    (link) => itemLinkSource(link, lookup),
    campaignItemsLoaded,
    writable,
    () => change({ link: undefined }),
  );
  // The link row is shown in view mode too, so both modes look the same; its buttons only work in edit mode.
  const linkEntries = itemLinkEntries(own, lookup, (next) => onChange({ ...next, link: next.link } as ItemFile));
  const phone = useUi((s) => s.phone);
  const topRef = useRef<HTMLElement>(null);
  usePortraitBanner(topRef, phone);
  // What the pack holds is the item's own list, or the source's when it is linked and synced.
  const contents = item.contents ?? [];
  const setContents = (next: PackContent[]) => change({ contents: next.length ? next : undefined });
  // The pack toggle: an item with contents is a pack; an empty one is a pack only while the toggle is on.
  const [packOn, setPackOn] = useState(false);
  const isPack = packOn || contents.length > 0;
  const togglePack = async () => {
    if (!isPack) return setPackOn(true);
    if (contents.length > 0) {
      const ok = await confirm({
        title: 'Remove pack contents?',
        message: `${item.name || 'This item'} is no longer a pack. Its ${contents.length} pack ${
          contents.length === 1 ? 'entry' : 'entries'
        } will be deleted.`,
        confirmLabel: 'Remove contents',
        danger: true,
      });
      if (!ok) return;
      setContents([]);
    }
    setPackOn(false);
  };
  const libraryEntry = useMemo(() => toLibraryItem(item), [item]);
  // An unlinked item links itself to the library entry it was saved as (like an item card does).
  const linkAfterSave = (scope: LibraryScope) => {
    if (!writable || latest.current.link) return;
    const name = libraryEntry.name;
    onChange({ ...latest.current, link: scope === 'global' ? globalItemLink(name) : libraryItemLink(name) });
  };
  const statFields = useItemFields({
    item,
    edit: fields,
    onChange: (patch) => change(patch as Partial<ItemFile>),
    path,
  });
  const nameEditable = fields && (!source || itemNameEditable(source));

  return (
    <div className="tables card-index sheet sheet--view item-file" data-rarity={rarityOf(item)}>
      {linkEntries.length > 0 && (
        <div className="item-file__links" role="group" aria-label="Item links">
          {linkEntries.map((entry, i) =>
            entry === 'separator' ? null : (
              <button
                key={i}
                type="button"
                className="text-button item-file__link"
                disabled={entry.disabled || !edit}
                onClick={(e) =>
                  'submenu' in entry ? openMenu(e.currentTarget, entry.submenu, entry.label) : entry.onSelect()
                }
              >
                {entry.icon && <Icon name={entry.icon} size={14} />}
                {entry.label}
              </button>
            ),
          )}
        </div>
      )}
      <header className="sheet__top item-file__top" ref={topRef}>
        <PortraitField
          path={path}
          name={item.name || displayName(path)}
          image={own.picture}
          editable={edit}
          onChange={(picture) => onChange({ ...latest.current, picture } as ItemFile)}
          noun="picture"
        />
        <div className="sheet__identity">
          {nameEditable || !own.link ? (
            <TitleField
              label="Item name"
              value={item.name}
              fallback={displayName(path)}
              editable={nameEditable}
              {...nameField}
              onChange={(name) => change({ name })}
              className="sheet__name"
            />
          ) : (
            <h2 className="sheet__name">
              <LinkedName kind="items" link={own.link}>
                {item.name || displayName(path)}
              </LinkedName>
            </h2>
          )}
          <p className="sheet__subtitle text-muted item-file__subtitle">
            Item
            {/* Saves the item to the library; works in view mode and in read-only campaigns too. */}
            <SaveToLibraryButton<LibraryItem>
              entry={libraryEntry}
              library={useItemLibrary}
              noun="item"
              onSaved={linkAfterSave}
              hide={syncedLibraryOf(own)}
            />
            {/* Toggles whether the item is a pack; shows its contents at the bottom. */}
            <button
              type="button"
              className={`icon-button icon-button--small item-file__pack-toggle${isPack ? ' item-file__pack-toggle--on' : ''}`}
              title={isPack ? 'Is a pack (click to remove the pack contents)' : 'Make this item a pack'}
              aria-pressed={isPack}
              disabled={!fields}
              onClick={() => void togglePack()}
            >
              <Icon name="pack" size={14} label="Pack" />
            </button>
            {/* Turns the optional stat fields and tags on. */}
            {statFields.buttons}
          </p>
          {statFields.widgets}
        </div>
      </header>
      <div className="item-file__body">
        <MarkdownField
          path={path}
          label="Item description"
          placeholder="Description (markdown)"
          value={item.notes ?? ''}
          editable={fields}
          onChange={(notes) => change({ notes: notes || undefined })}
        />
      </div>
      {isPack && (
        <section className="item-file__pack" aria-label="Pack contents">
          <h3 className="item-file__pack-title">Pack contents</h3>
          <ul className="item-file__pack-list">
            {contents.map((c, i) => (
              <li key={i} className="item-file__pack-row">
                <NumberField
                  label={`Quantity of ${c.name || 'item'}`}
                  value={c.quantity}
                  min={1}
                  editable={fields}
                  onChange={(quantity) => setContents(contents.map((x, j) => (j === i ? { ...x, quantity } : x)))}
                />
                <span aria-hidden="true">×</span>
                <TextField
                  label={`Name of pack item ${i + 1}`}
                  value={c.name}
                  editable={fields}
                  className="item-file__pack-name"
                  onChange={(name) => setContents(contents.map((x, j) => (j === i ? { ...x, name } : x)))}
                />
                {fields && (
                  <RemoveButton
                    label={`Remove ${c.name || 'item'} from the pack`}
                    onClick={() => setContents(contents.filter((_, j) => j !== i))}
                  />
                )}
              </li>
            ))}
          </ul>
          <Reveal show={fields} block>
            {fields && (
              <>
                <div className="item-file__pack-add">
                  <AddButton onClick={() => setContents([...contents, { name: '', quantity: 1 }])}>Add item</AddButton>
                  {srd && (
                    <button
                      type="button"
                      className="text-button sheet__add"
                      onClick={() =>
                        openSrdEquipment((picked) =>
                          setContents([...(latest.current.contents ?? []), { name: picked.name, quantity: 1 }]),
                        )
                      }
                    >
                      <Icon name="book" size={14} />
                      Add from SRD
                    </button>
                  )}
                </div>
                <p className="text-muted item-file__pack-hint">
                  A pack can be unpacked on a stat sheet: it is replaced by these items.
                </p>
              </>
            )}
          </Reveal>
        </section>
      )}
    </div>
  );
}
