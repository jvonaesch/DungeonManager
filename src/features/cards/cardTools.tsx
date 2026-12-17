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
}: {
  kind: CardToolsKind;
  link: (LinkTarget & { sync?: boolean }) | undefined;
}) {
  const library = CARD_LIBRARY_KIND[kind];
  if (!CARD_TOOLS[kind].link || !link || !library) return null;
  return <LinkIcon link={link} kind={library} onOpen={() => openLinkSource(link, library)} />;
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

/** The `...` button of a card head, opening `items` (only for cards that can be changed). */
export function CardOptionsTool({
  kind,
  name,
  live,
  items,
}: {
  kind: CardToolsKind;
  name: string;
  live: boolean;
  items: () => MenuEntry[];
}) {
  if (!CARD_TOOLS[kind].options || !live) return null;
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
