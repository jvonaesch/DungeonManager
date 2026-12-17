import { useState } from 'react';
import { Icon } from '../../icons/Icon';
import { TagList } from '../stat-sheet/fields';
import { frontMatterEntries, hasImageKey, noteImage, noteTags, NO_IMAGE, setFrontMatterKey } from './frontMatter';

/**
 * The picture and tags of a note, kept in its front matter (`image:` and `tags:`, see `frontMatter.ts`). In edit mode
 * two icon buttons (picture, nametag) show or hide them: the picture appears left of the title and is chosen like a
 * portrait, the tags are a chip list under the title like the proficiencies of a stat sheet. Hiding keeps the values;
 * view mode shows what the note has. See docs/ui/Text View.md#Picture and tags
 */
export function useNoteMeta(text: string, edit: boolean, onChange: (text: string) => void) {
  const imagePath = noteImage(text);
  const tagList = noteTags(text);
  const [tagsOn, setTagsOn] = useState(false);
  const [hidden, setHidden] = useState<ReadonlySet<'image' | 'tags'>>(new Set());
  const hide = (key: 'image' | 'tags', on: boolean) =>
    setHidden((s) => {
      const next = new Set(s);
      if (on) next.add(key);
      else next.delete(key);
      return next;
    });
  const image = !(edit && hidden.has('image')) && hasImageKey(text);
  const tagsShown = !(edit && hidden.has('tags')) && (tagList.length > 0 || (edit && tagsOn));

  const button = (
    key: 'image' | 'tags',
    on: boolean,
    icon: 'image' | 'nametag',
    label: string,
    turnOn: () => void,
    turnOff?: () => void,
  ) => (
    <button
      type="button"
      className={`icon-button icon-button--small item-file__pack-toggle${on ? ' item-file__pack-toggle--on' : ''}`}
      title={on ? `Hide ${label}` : `Show ${label}`}
      aria-pressed={on}
      onClick={() => {
        if (on) {
          if (turnOff) turnOff();
          else hide(key, true);
        } else {
          hide(key, false);
          turnOn();
        }
      }}
    >
      <Icon name={icon} size={14} label={label} />
    </button>
  );

  return {
    image,
    imagePath,
    // Without a picture the key keeps a dash, so the switch stays on (and is remembered in the file).
    setImage: (picture: string | undefined) => onChange(setFrontMatterKey(text, 'image', picture ?? NO_IMAGE)),
    buttons: edit ? (
      <p className="text__buttons" role="group" aria-label="Picture and tags">
        {button(
          'image',
          image,
          'image',
          'picture',
          () => onChange(setFrontMatterKey(text, 'image', imagePath ?? NO_IMAGE)),
          // A switched-on picture without an image is switched off by removing its key; a picture is only hidden.
          imagePath ? undefined : () => onChange(setFrontMatterKey(text, 'image', undefined)),
        )}
        {button('tags', tagsShown, 'nametag', 'tags', () => setTagsOn(true))}
      </p>
    ) : null,
    tags: tagsShown ? (
      <TagList
        label="Tags"
        items={tagList}
        editable={edit}
        inlineAdd={edit}
        placeholder="Add a tag…"
        empty="No tags"
        onChange={(tags) => onChange(setFrontMatterKey(text, 'tags', tags))}
      />
    ) : null,
  };
}

/** The front matter of a note as an associative table (setting *Show front matter in notes*). */
export function FrontMatterTable({ text }: { text: string }) {
  const entries = frontMatterEntries(text);
  if (entries.length === 0) return null;
  return (
    <div className="text__table text__frontmatter">
      <table aria-label="Front matter">
        <tbody>
          {entries.map((e) => (
            <tr key={e.key}>
              <th scope="row">{e.key}</th>
              <td>{e.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
