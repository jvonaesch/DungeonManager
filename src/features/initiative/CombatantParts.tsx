import { Icon } from '../../icons/Icon';
import type { StatSheet } from '../../types/statSheet';
import { HitPointsBar, HitPointsFields } from '../stat-sheet/hitPoints';
import { PortraitButton } from '../stat-sheet/PortraitButton';
import { displayName } from '../campaign/fs/paths';
import { previewAttributes } from '../text/linkPreview';
import type { LiveValues } from './linkedSheets';

/**
 * Name of a combatant (participant, party member, stat card) that opens its stat sheet. Hovering it previews the sheet
 * like a link in a text (the card stays while the pointer is on it, see `HoverPreview.tsx`), so every view gets it
 * from here.
 */
export function SheetNameButton({
  path,
  onOpen,
  className = '',
  title = 'Open',
  children,
}: {
  path: string;
  onOpen: (e: React.MouseEvent) => void;
  className?: string;
  /** Tooltip; defaults to *Open <file name>*. */
  title?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      {...previewAttributes({ file: path })}
      className={`combatant__name combatant__name--link ${className}`.trim()}
      title={title === 'Open' ? `Open ${displayName(path)}` : title}
      onClick={onOpen}
    >
      {children}
    </button>
  );
}

/** Parts of an initiative participant row that the party view shares. See docs/ui/Initiative View.md */

/**
 * Portrait of a participant or party member: the sheet's image or the initial, enlarges on click. With `onJump`
 * (initiative participants who can get the turn) a click gives them the turn and Shift+click enlarges.
 */
export function Avatar({ name, sheet, onJump }: { name: string; sheet: StatSheet | undefined; onJump?: () => void }) {
  return (
    <PortraitButton
      name={name}
      portrait={sheet?.portrait}
      className="combatant__avatar"
      onPress={onJump}
      {...(onJump
        ? { label: `Give ${name || 'unnamed'} the turn`, title: 'Give the turn (Shift+click: enlarge portrait)' }
        : {})}
    />
  );
}

/**
 * Small icon next to the name of a participant or member that says where it comes from: a link when it is synced with
 * a stat sheet, a page when it is a copy of one, a quill for an ad-hoc entry without a sheet (`path` left out). The
 * text is in the hover title and the screen reader label.
 */
export function SheetSourceIcon({ path, synced }: { path?: string; synced: boolean }) {
  const [icon, label] = !path
    ? (['quill', 'Ad hoc, without a stat sheet'] as const)
    : synced
      ? (['link', 'Synced with stat sheet'] as const)
      : (['file', 'Copy of stat sheet'] as const);
  return (
    <span className="combatant__source" title={path ? `${label} ${path}` : label}>
      <Icon name={icon} size={14} label={label} />
    </span>
  );
}

/** Current / max HP and temp with a bar. Damage and healing in initiative use the sword and cross (StrikeTools). */
export function HitPointsBlock({
  name,
  hp,
  live,
  maxEditable,
  onChange,
}: {
  name: string;
  hp: LiveValues['hp'];
  live: boolean;
  maxEditable: boolean;
  /** `damage` is set for a hit (death saves at 0 HP need the full amount); typed numbers have none. */
  onChange: (hp: LiveValues['hp'], damage?: number) => void;
}) {
  return (
    <div className="combatant__frame combatant__hp">
      <HitPointsFields
        hp={hp}
        labels={{
          current: `${name} current hit points`,
          maximum: `${name} maximum hit points`,
          temporary: `${name} temporary hit points`,
        }}
        currentEditable={live}
        maxEditable={maxEditable}
        tempEditable={live}
        showTemp={live || hp.temp > 0}
        deferred
        icon={<Icon name="heart" size={14} label="Hit points" />}
        tempTitle="Temporary hit points"
        onChange={onChange}
      />
      <HitPointsBar hp={hp} />
    </div>
  );
}

/**
 * Pencil in the top-right corner of an initiative or party card: switches just this card to edit mode (renaming,
 * linking, AC, max HP, order) while the tab stays in view mode. Pressed while the card is in edit mode.
 */
export function CardEditToggle({ name, editing, onToggle }: { name: string; editing: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="icon-button icon-button--small card-edit-toggle"
      aria-pressed={editing}
      title={editing ? 'Done editing' : 'Edit'}
      onClick={onToggle}
    >
      <Icon name={editing ? 'check' : 'pencil'} size={14} label={editing ? `Done editing ${name}` : `Edit ${name}`} />
    </button>
  );
}
