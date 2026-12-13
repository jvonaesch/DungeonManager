import { useEffect, useMemo, useRef } from 'react';
import { Icon } from '../../icons/Icon';
import type { ItemFile } from '../../types/item';
import { openMenu } from '../../app/menu/menuStore';
import { displayName } from '../campaign/fs/paths';
import { TitleField } from '../documents/TitleField';
import { useNameField } from '../documents/namedFiles';
import { useItemLibrary } from '../library/itemLibrary';
import { LinkedName } from '../library/LinkedName';
import { useDecoupleMissing } from '../library/useDecoupleMissing';
import { CollapsibleMarkdown } from '../text/CollapsibleMarkdown';
import { MarkdownField } from '../text/MarkdownField';
import { isItemSynced, itemLinkSource, resolveItem } from './itemLinks';
import { itemLinkEntries } from './itemLinkMenu';
import { describeItemSource, itemNameEditable, itemSourceOf, writeItemSource } from './itemSource';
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
 * The view of an item file (`type: item`): the item's name, notes (markdown) and pack contents. Like an item card it can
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
  const menu = (e: { currentTarget: HTMLElement }) =>
    openMenu(
      e.currentTarget,
      itemLinkEntries(own, lookup, (next) => onChange({ ...next, link: next.link } as ItemFile)),
      'Item options',
    );
  const nameEditable = fields && (!source || itemNameEditable(source));

  return (
    <div className="tables card-index sheet sheet--view">
      <header className="tables__top">
        <div>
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
              <LinkedName link={own.link}>{item.name || displayName(path)}</LinkedName>
            </h2>
          )}
          <p className="sheet__subtitle text-muted">Item</p>
        </div>
        {writable && (
          <button
            type="button"
            className="icon-button icon-button--small"
            title="Item options (link to a library item, update from the source)"
            aria-label="Item options"
            onClick={menu}
          >
            {own.link ? <Icon name="link" size={16} /> : <Icon name="more" size={16} />}
          </button>
        )}
      </header>
      {edit && source && (
        <p className="spell-list__global-note" role="note">
          This item is linked: you are editing it globally in {describeItemSource(source)}, so the change shows up in
          every item and sheet that follows it.
        </p>
      )}
      {fields ? (
        <MarkdownField
          path={path}
          label="Item notes"
          placeholder="Notes (markdown)"
          value={item.notes ?? ''}
          editable
          onChange={(notes) => change({ notes: notes || undefined })}
        />
      ) : (
        item.notes && <CollapsibleMarkdown path={path} label="Item notes" value={item.notes} />
      )}
      {item.contents && item.contents.length > 0 && (
        <ul className="card-index__contents text-muted">
          {item.contents.map((c, i) => (
            <li key={i}>
              {c.quantity} × {c.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
