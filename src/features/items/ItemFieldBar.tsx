import { useState, type ReactNode } from 'react';
import { Icon } from '../../icons/Icon';
import { TagList } from '../stat-sheet/fields';
import { ITEM_FIELDS, ITEM_RARITIES, rarityOf, type ItemFieldKey, type ItemStats as Stats } from './itemFields';

/** The stat fields and tags an item has as read-only pills, for rows that have no room for the editor (stat sheet equipment). */
export function ItemStatPills({ item }: { item: Stats }) {
  const fields = ITEM_FIELDS.filter((f) => item[f.key]?.trim());
  const tags = item.tags ?? [];
  if (!fields.length && !tags.length) return null;
  return (
    <div className="item-fields item__stats">
      <div className="item-fields__row">
        {fields.map((f) => (
          <span
            key={f.key}
            className="item-fields__widget"
            data-field={f.key}
            data-rarity={f.key === 'rarity' ? rarityOf(item) : undefined}
          >
            <Icon name={f.icon} size={12} label={f.label} />
            <span className="item-fields__value">{item[f.key]}</span>
          </span>
        ))}
        {tags.map((t) => (
          <span key={t} className="item-fields__widget" data-field="tag">
            <Icon name="nametag" size={12} label="Tag" />
            <span className="item-fields__value">{t}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/**
 * The optional stat fields of an item as little widgets on top (damage, armor class, range, rarity, cost, weight) and
 * its tags below them. In edit mode `buttons` (icon buttons, placed next to the pack button) turn a field on, and the
 * widget is an input that can be removed again. See docs/ui/Item Fields.md
 */
export function useItemFields({
  item,
  edit,
  onChange,
  path,
}: {
  item: Stats;
  edit: boolean;
  onChange: (patch: Partial<Stats>) => void;
  /** The file the tags belong to (their chips can be dragged between files). */
  path?: string;
}): { buttons: ReactNode; widgets: ReactNode; any: boolean } {
  // Fields the user switched on and has not filled yet; they stay visible until the field is removed.
  const [opened, setOpened] = useState<ReadonlySet<ItemFieldKey>>(new Set());
  const [tagsOn, setTagsOn] = useState(false);
  // Fields hidden with their button in edit mode: the value stays in the item and is back when the button is pressed again.
  const [hidden, setHidden] = useState<ReadonlySet<ItemFieldKey | 'tags'>>(new Set());
  const toggleHidden = (key: ItemFieldKey | 'tags', on: boolean) =>
    setHidden((s) => {
      const next = new Set(s);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const shown = (key: ItemFieldKey) =>
    !(edit && hidden.has(key)) && (item[key] !== undefined || (edit && opened.has(key)));
  const showTags = !(edit && hidden.has('tags')) && (!!item.tags?.length || (edit && tagsOn));
  const open = (key: ItemFieldKey, on: boolean) =>
    setOpened((s) => {
      const next = new Set(s);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const set = (key: ItemFieldKey, value: string) => onChange({ [key]: value.trim() ? value : undefined });
  // Pressing a field's button shows or hides it; hiding keeps the value.
  const toggle = (key: ItemFieldKey) => {
    if (shown(key)) toggleHidden(key, true);
    else {
      toggleHidden(key, false);
      open(key, true);
    }
  };

  const buttons = edit ? (
    <>
      {ITEM_FIELDS.map((f) => (
        <button
          key={f.key}
          type="button"
          className={`icon-button icon-button--small item-fields__add${shown(f.key) ? ' item-file__pack-toggle--on' : ''}`}
          title={shown(f.key) ? `Hide ${f.label.toLocaleLowerCase()}` : `Show ${f.label.toLocaleLowerCase()}`}
          aria-pressed={shown(f.key)}
          onClick={() => toggle(f.key)}
        >
          <Icon name={f.icon} size={14} label={f.label} />
        </button>
      ))}
      <button
        type="button"
        className={`icon-button icon-button--small item-fields__add${showTags ? ' item-file__pack-toggle--on' : ''}`}
        title={showTags ? 'Hide tags' : 'Show tags'}
        aria-pressed={showTags}
        onClick={() => {
          if (showTags) toggleHidden('tags', true);
          else {
            toggleHidden('tags', false);
            setTagsOn(true);
          }
        }}
      >
        <Icon name="nametag" size={14} label="Tags" />
      </button>
    </>
  ) : null;

  const visible = ITEM_FIELDS.filter((f) => shown(f.key));
  const widgets =
    visible.length || showTags ? (
      <div className="item-fields">
        {visible.length > 0 && (
          <div className="item-fields__row">
            {visible.map((f) => (
              <label
                key={f.key}
                className="item-fields__widget"
                data-field={f.key}
                data-rarity={f.key === 'rarity' ? rarityOf(item) : undefined}
              >
                <Icon name={f.icon} size={12} />
                <span className="item-fields__label">{f.label}</span>
                {!edit ? (
                  <span className="item-fields__value">{item[f.key]}</span>
                ) : f.key === 'rarity' ? (
                  <select
                    className="text-input item-fields__input"
                    aria-label="Rarity"
                    value={item.rarity ?? ''}
                    onChange={(e) => set('rarity', e.target.value)}
                  >
                    <option value="">Not set</option>
                    {item.rarity && !rarityOf(item) && <option value={item.rarity}>{item.rarity}</option>}
                    {ITEM_RARITIES.map((r) => (
                      <option key={r} value={r}>
                        {r.replace(/^./, (c) => c.toLocaleUpperCase())}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    className="text-input item-fields__input"
                    aria-label={f.label}
                    placeholder={f.placeholder}
                    value={item[f.key] ?? ''}
                    onChange={(e) => set(f.key, e.target.value)}
                  />
                )}
              </label>
            ))}
          </div>
        )}
        {showTags && (
          <TagList
            label="Tags"
            dragFile={path}
            items={item.tags ?? []}
            editable={edit}
            inlineAdd={edit}
            placeholder="Add a tag, e.g. martial weapon…"
            empty="No tags"
            onChange={(tags) => onChange({ tags: tags.length ? tags : undefined })}
          />
        )}
      </div>
    ) : null;
  return { buttons, widgets, any: !!widgets };
}
