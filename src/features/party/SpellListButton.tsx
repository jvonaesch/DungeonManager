import { useEffect, useRef, useState } from 'react';
import { Icon } from '../../icons/Icon';
import type { Spell } from '../../types/statSheet';
import { SPELL_LEVEL_NAMES, spellDetailRows } from '../library/spellLibrary';
import { ConcentrationMark } from '../stat-sheet/ConcentrationMark';

/**
 * List button next to a party member's spells: opens a small dropdown with the member's spells by level, each one
 * expandable (one at a time) to its casting details and description. A concentration spell's *Concentrate* button
 * sets the member's concentration. See docs/ui/Party View.md
 */
export function SpellListButton({
  name,
  spells,
  concentration,
  live,
  onConcentrate,
}: {
  name: string;
  spells: readonly Spell[];
  concentration: string | null;
  live: boolean;
  onConcentrate: (spell: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [openSpell, setOpenSpell] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', onDown, true);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('pointerdown', onDown, true);
      window.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const levels = [...new Set(spells.map((s) => s.level))].sort((a, b) => a - b);
  return (
    <div className="spell-list" ref={ref}>
      <button
        type="button"
        className="icon-button icon-button--small"
        aria-haspopup="dialog"
        aria-expanded={open}
        title="Spell list"
        onClick={() => setOpen(!open)}
      >
        <Icon name="list" size={14} label={`${name} spell list`} />
      </button>
      {open && (
        <div className="spell-list__popup" role="dialog" aria-label={`${name} spell list`}>
          {levels.map((level) => (
            <section key={level} className="spell-list__level">
              <h5 className="sheet__subhead">{SPELL_LEVEL_NAMES[level]}</h5>
              <ul className="spells__list">
                {spells
                  .map((spell, i) => ({ spell, i }))
                  .filter(({ spell }) => spell.level === level)
                  .map(({ spell, i }) => (
                    <li key={i} className="spell">
                      <details open={openSpell === i}>
                        <summary
                          onClick={(e) => {
                            // Controlled: opening one spell closes the others.
                            e.preventDefault();
                            setOpenSpell(openSpell === i ? null : i);
                          }}
                        >
                          <Icon name="chevron-right" size={12} className="icon spell__chevron" />
                          <span className="spell__name">{spell.name || 'Unnamed spell'}</span>
                        </summary>
                        {spellDetailRows(spell).length > 0 && (
                          <dl className="spell__details">
                            {spellDetailRows(spell).map(([label, value]) => (
                              <div key={label}>
                                <dt className="text-muted">{label}</dt>
                                <dd>{value}</dd>
                              </div>
                            ))}
                          </dl>
                        )}
                        {spell.description ? (
                          <p className="sheet__prose">{spell.description}</p>
                        ) : (
                          <p className="text-muted">No description</p>
                        )}
                      </details>
                      {spell.concentration && (
                        <ConcentrationMark
                          spell={spell.name}
                          active={concentration === spell.name}
                          editable={live}
                          onChange={onConcentrate}
                        />
                      )}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
