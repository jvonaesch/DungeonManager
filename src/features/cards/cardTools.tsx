import { openMenu, type MenuEntry } from '../../app/menu/menuStore';
import { Icon } from '../../icons/Icon';
import { LinkIcon } from '../library/LinkIcon';
import { openLinkSource, type LinkTarget } from '../library/LinkedName';
import { CARD_LIBRARY_KIND, CARD_TOOLS, type CardToolsKind } from './cardToolsConfig';

/**
 * The tools every card has in its head, one set for all kinds of card (feature, item, spell, table, stat, file,
 * picture): the chain icon of a linked card (opens its source), the bookmark that saves it to a library, the enlarge
 * button and the `...` menu, always in this order and in the same place. What a kind has is switched on or off in
 * {@link CARD_TOOLS}; the title of a linked card opens its library entry too (`LinkedName`). See docs/ui/Card Index View.md#Card tools
 */
/** The chain icon of a linked card; clicking it opens the source. */
export function CardLinkTool({
  kind,
  link,
  inline,
}: {
  kind: CardToolsKind;
  link: (LinkTarget & { sync?: boolean }) | undefined;
  /** Inside the title text, as the last symbol of its last line (like the source icon of a party member), not a head item. */
  inline?: boolean;
}) {
  const library = CARD_LIBRARY_KIND[kind];
  if (!CARD_TOOLS[kind].link || !link || !library) return null;
  const icon = <LinkIcon link={link} kind={library} onOpen={() => openLinkSource(link, library)} />;
  // The word joiner keeps the icon on the line of the last word.
  return inline ? (
    <span className="card-title__link">
      {'\u2060'}
      {icon}
    </span>
  ) : (
    icon
  );
}

/** The Enlarge button of a card head. */
export function CardEnlargeTool({
  kind,
  name,
  onEnlarge,
}: {
  kind: CardToolsKind;
  name: string;
  onEnlarge: () => void;
}) {
  if (!CARD_TOOLS[kind].enlarge) return null;
  return (
    <button
      type="button"
      className="icon-button icon-button--small card-index__enlarge"
      title="Enlarge"
      onClick={onEnlarge}
    >
      <Icon name="expand" size={14} label={`Enlarge ${name}`} />
    </button>
  );
}

/** The `...` button of a card head, opening `items` (only for cards that can be changed); a confirm tick while the card is edited. */
export function CardOptionsTool({
  kind,
  name,
  live,
  items,
  onDone,
}: {
  kind: CardToolsKind;
  name: string;
  live: boolean;
  items: () => MenuEntry[];
  /** Set while the card itself is being edited: the `...` button then becomes a confirm tick that ends editing. */
  onDone?: () => void;
}) {
  if (!CARD_TOOLS[kind].options || !live) return null;
  if (onDone)
    return (
      <button
        type="button"
        className="icon-button icon-button--small tables__more"
        title="Done editing"
        onClick={onDone}
      >
        <Icon name="check" size={14} label={`Done editing ${name}`} />
      </button>
    );
  return (
    <button
      type="button"
      className="icon-button icon-button--small tables__more"
      title="Card options"
      aria-haspopup="menu"
      onClick={(e) => openMenu(e.currentTarget, items(), `${name} options`)}
    >
      <Icon name="more" size={14} label={`${name} actions`} />
    </button>
  );
}
