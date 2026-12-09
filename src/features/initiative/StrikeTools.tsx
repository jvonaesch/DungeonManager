import { useRef, useState, type PointerEvent } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from '../../icons/Icon';
import { parseAmount, type Strike, type StrikeKind } from './strike';

/**
 * Sword (damage) and healing cross next to a participant's AC. Drag a tool onto a participant (mouse, pen or touch,
 * with pointer events) or click it to open the amount field first. See docs/ui/Initiative View.md#Damage and heal tools
 */

/** Rows carry their participant id so a dropped tool finds its target. */
export const PARTICIPANT_ATTR = 'data-participant-id';
const TARGET_CLASS = 'combatant--strike-target';
/** Pointer movement in px before a press becomes a drag. */
const DRAG_THRESHOLD = 5;

const TOOLS: Record<StrikeKind, { icon: 'sword' | 'heal'; label: string }> = {
  damage: { icon: 'sword', label: 'Damage' },
  heal: { icon: 'heal', label: 'Heal' },
};

/** The participant row under the pointer, within the same initiative view as the tool. */
function rowAt(x: number, y: number, from: Element): HTMLElement | null {
  const row = document.elementFromPoint?.(x, y)?.closest<HTMLElement>(`[${PARTICIPANT_ATTR}]`) ?? null;
  return row && row.closest('.initiative') === from.closest('.initiative') ? row : null;
}

export function StrikeTools({
  name,
  strike,
  targetName,
  onClick,
  onDrop,
  onAmount,
  onEnter,
  onClose,
}: {
  name: string;
  /** The open amount field, when it belongs to this participant. */
  strike?: Strike;
  /** Name of the participant the open field is aimed at. */
  targetName?: string;
  onClick: (kind: StrikeKind) => void;
  onDrop: (kind: StrikeKind, target: string) => void;
  onAmount: (amount: string) => void;
  onEnter: () => void;
  onClose: () => void;
}) {
  return (
    <div className="strike">
      {(['damage', 'heal'] as const).map((kind) => (
        <StrikeTool
          key={kind}
          kind={kind}
          name={name}
          open={strike?.kind === kind}
          onClick={() => onClick(kind)}
          onDrop={(target) => onDrop(kind, target)}
        />
      ))}
      {strike && (
        <span className={`strike__field strike__field--${strike.kind}`}>
          <input
            className="text-input strike__input"
            inputMode="numeric"
            autoFocus
            aria-label={
              strike.target
                ? `${TOOLS[strike.kind].label} for ${targetName ?? 'participant'}`
                : `${TOOLS[strike.kind].label} amount, then drag the ${strike.kind === 'damage' ? 'sword' : 'cross'}`
            }
            placeholder="Amount"
            value={strike.amount}
            onChange={(e) => onAmount(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') onEnter();
              else if (e.key === 'Escape') onClose();
            }}
          />
          <span className="strike__hint text-muted">
            {strike.target
              ? `to ${targetName ?? '…'} · Enter`
              : parseAmount(strike.amount) !== null
                ? `drag the ${strike.kind === 'damage' ? 'sword' : 'cross'} onto someone`
                : ''}
          </span>
          <button
            type="button"
            className="icon-button icon-button--small"
            title="Close"
            onClick={onClose}
            aria-label={`Close ${TOOLS[strike.kind].label.toLowerCase()} field`}
          >
            <Icon name="close" size={12} />
          </button>
        </span>
      )}
    </div>
  );
}

function StrikeTool({
  kind,
  name,
  open,
  onClick,
  onDrop,
}: {
  kind: StrikeKind;
  name: string;
  open: boolean;
  onClick: () => void;
  onDrop: (target: string) => void;
}) {
  const { icon, label } = TOOLS[kind];
  const press = useRef<{ x: number; y: number; id: number; dragging: boolean; over: HTMLElement | null } | null>(null);
  /** A drag just ended: the click that follows the pointer up is not a click on the tool. */
  const dragged = useRef(false);
  const [ghost, setGhost] = useState<{ x: number; y: number } | null>(null);

  const hover = (row: HTMLElement | null) => {
    const state = press.current;
    if (!state || state.over === row) return;
    state.over?.classList.remove(TARGET_CLASS);
    row?.classList.add(TARGET_CLASS);
    state.over = row;
  };
  const end = () => {
    hover(null);
    press.current = null;
    setGhost(null);
  };

  return (
    <>
      <button
        type="button"
        className={`icon-button icon-button--small strike__tool strike__tool--${kind}${open ? ' strike__tool--open' : ''}`}
        title={`${label}: drag onto a participant, or click to enter the amount first`}
        aria-pressed={open}
        onPointerDown={(e: PointerEvent<HTMLButtonElement>) => {
          if (e.button !== 0) return;
          press.current = { x: e.clientX, y: e.clientY, id: e.pointerId, dragging: false, over: null };
          dragged.current = false;
          e.currentTarget.setPointerCapture?.(e.pointerId);
        }}
        onPointerMove={(e) => {
          const state = press.current;
          if (!state || state.id !== e.pointerId) return;
          if (!state.dragging && Math.hypot(e.clientX - state.x, e.clientY - state.y) < DRAG_THRESHOLD) return;
          state.dragging = true;
          setGhost({ x: e.clientX, y: e.clientY });
          hover(rowAt(e.clientX, e.clientY, e.currentTarget));
        }}
        onPointerUp={(e) => {
          const state = press.current;
          if (!state || state.id !== e.pointerId) return;
          if (state.dragging) {
            dragged.current = true;
            const row = rowAt(e.clientX, e.clientY, e.currentTarget);
            const target = row?.getAttribute(PARTICIPANT_ATTR);
            if (target) onDrop(target);
          }
          end();
        }}
        onPointerCancel={end}
        onLostPointerCapture={() => press.current && end()}
        onClick={() => {
          if (dragged.current) {
            dragged.current = false;
            return;
          }
          onClick();
        }}
      >
        <Icon name={icon} size={14} label={`${label} tool of ${name}`} />
      </button>
      {ghost &&
        createPortal(
          <div className={`strike-ghost strike-ghost--${kind}`} style={{ left: ghost.x, top: ghost.y }} aria-hidden>
            <Icon name={icon} size={20} />
          </div>,
          document.body,
        )}
    </>
  );
}
