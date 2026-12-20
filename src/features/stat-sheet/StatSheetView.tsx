import { useEffect, useMemo, useRef, useState } from 'react';
import { type StatSheet } from '../../types/statSheet';
import { showsUnsetProficiencies } from './abilities';
import { NotesPanel } from './MarkdownNotes';
import { UseContext, type UseApi } from '../uses/useContext';
import { spendOnSheet, spentOnSheet } from '../uses/useCode';
import { PortraitField } from './PortraitField';
import { DRAG_TYPE } from '../campaign/actions';
import { useSheetBodyDrop } from './useSheetBodyDrop';
import { useNameField } from '../documents/namedFiles';
import { TitleField } from '../documents/TitleField';
import { usePortraitBanner } from './portraitBanner';
import { useUi } from '../../app/uiStore';
import { restMessage, restSheet, type RestKind } from './rest';
import { ShortRestDialog } from './ShortRestDialog';
import { canSpendHitDice, type HitDiceSpent } from './hitDice';
import { RestButtons } from './RestButtons';
import { useTimedNote } from './useTimedNote';
import { useSettings, type SheetMode } from '../settings/settingsStore';
import { useSheetLibrary } from '../library/sheetLibrary';
import { SaveToLibraryButton } from '../library/SaveToLibraryButton';
import '../../styles/stat-sheet.css';
import { sheetSection } from '../../systems/registry';
import { sheetSystem, useGameSystem } from '../../systems/campaignSystem';
import type { SheetContext } from '../../systems/types';

/**
 * Stat Sheet view: portrait and ability scores on top, the rest of the sheet below.
 * Edit mode unlocks everything; view mode only the live play values. See docs/ui/Stat Sheet View.md
 */
export interface StatSheetViewProps {
  path: string;
  sheet: StatSheet;
  mode: SheetMode;
  /** False for read-only campaigns: nothing can be changed. */
  writable: boolean;
  onChange: (next: StatSheet) => void;
}

/**
 * A stat sheet. Spending codes in its texts (`` `bonus action` ``, `` `resource: Rage` ``, `` `spell: 3` ``) are buttons
 * that spend them for this character: resources and spell slots on the sheet (the actions of a turn live in an
 * initiative, so their buttons are disabled here). See docs/ui/Markdown Fields.md#Spending buttons
 */
export function StatSheetView(props: StatSheetViewProps) {
  const { sheet, writable, onChange } = props;
  const sheetRef = useRef(sheet);
  useEffect(() => {
    sheetRef.current = sheet;
  });
  // The actions of a turn (action, bonus action, reaction, interaction) exist only in an initiative: their buttons are
  // disabled here. Resources and spell slots are on the sheet and are spent from its buttons.
  const api = useMemo<UseApi | null>(() => {
    if (!writable) return null;
    return {
      spend: (use) => {
        if (use.kind === 'turn') return 'Actions of a turn are spent in an initiative';
        const result = spendOnSheet(sheetRef.current, use);
        if ('error' in result) return result.error;
        onChange(result.sheet);
        return undefined;
      },
      spent: (use) => use.kind !== 'turn' && spentOnSheet(sheetRef.current, use),
      unavailable: (use) => (use.kind === 'turn' ? 'Actions of a turn are spent in an initiative' : undefined),
    };
  }, [writable, onChange]);
  return (
    <UseContext.Provider value={api}>
      <StatSheetBody {...props} />
    </UseContext.Provider>
  );
}

function StatSheetBody({ path, sheet, mode, writable, onChange }: StatSheetViewProps) {
  const system = sheetSystem(useGameSystem());
  const edit = writable && mode === 'edit';
  /** Live play values (HP, XP, status effects, concentration, spell slots) stay editable in view mode. */
  const live = writable;
  const set = (patch: Partial<StatSheet>) => onChange({ ...sheet, ...patch });
  const who = sheet.name || 'Unnamed';
  const character = sheet.kind === 'character';
  const showUnsetDefault = useSettings((s) => (character ? s.showUnsetForCharacters : s.showUnsetForCreatures));
  const showUnset = showsUnsetProficiencies(sheet, showUnsetDefault) || edit;
  const [restNote, setRestNote] = useTimedNote();
  const [choosingHitDice, setChoosingHitDice] = useState(false);
  /** Takes the rest; on a short rest `spent` holds the hit dice rolled in the short rest popup (already healed). */
  const takeRest = (kind: RestKind, spent?: HitDiceSpent) => {
    const result = restSheet(spent?.sheet ?? sheet, kind, system);
    if (result.sheet !== sheet) onChange(result.sheet);
    const hitDiceNote = spent?.rolls.length
      ? `Spent ${spent.rolls.length} hit ${spent.rolls.length === 1 ? 'die' : 'dice'} (${spent.rolls
          .map((r) => `d${r.sides}: ${r.value}`)
          .join(', ')}), healed ${spent.healed} HP. `
      : '';
    setRestNote(hitDiceNote + restMessage(kind, result.restored, undefined, system));
  };
  const rest = (kind: RestKind) => {
    // A short rest of a character with hit dice left and hit points missing offers to spend them.
    if (kind === 'short' && system.mechanics.hitDice && canSpendHitDice(sheet)) setChoosingHitDice(true);
    else takeRest(kind);
  };
  /** Phones: the portrait is a banner the page sweeps over, in view and edit mode (phone.css). */
  const phone = useUi((s) => s.phone);
  const topRef = useRef<HTMLElement>(null);
  /** A sheet just created from the toolbar starts with its name selected; the file follows the name. */
  const nameField = useNameField(path);
  usePortraitBanner(topRef, phone);

  const body = useSheetBodyDrop(path, sheet, live, set);
  const ctx: SheetContext = { path, sheet, system, edit, live, who, character, showUnset, set, onChange };
  const { layout } = system;
  /** The sections of a part of the layout that exist and show for this sheet (see Game Systems#Sheet layout). */
  const sections = (ids: string[]) =>
    ids.flatMap((id) => {
      const section = sheetSection(id);
      return section && (!section.visible || section.visible(ctx)) ? [{ id, Component: section.Component }] : [];
    });
  const render = (ids: string[]) => sections(ids).map(({ id, Component }) => <Component key={id} {...ctx} />);
  const vitals = sections(layout.vitals);
  const status = sections(layout.status);

  return (
    <div
      className={`sheet sheet--${edit ? 'edit' : 'view'}`}
      data-system={system.id}
      data-drag-kinds={body.kinds.length ? body.kinds.join(' ') : undefined}
      {...body.props}
    >
      <header className="sheet__top" ref={topRef}>
        <PortraitField
          path={path}
          name={sheet.name}
          image={sheet.portrait}
          editable={edit}
          onChange={(portrait) => set({ portrait })}
        />
        <div className="sheet__identity">
          <div className="sheet__name-row">
            {/* Click to rename; dragging the name drags the sheet, like its file in the sidebar (Stat Sheet View.md#Dragging the name). */}
            <TitleField
              label="Sheet name"
              value={sheet.name}
              fallback="Unnamed"
              editable={live}
              {...nameField}
              onChange={(name) => set({ name })}
              className="sheet__name sheet__name--drag"
              draggable
              title={
                live ? 'Click to rename, drag into an initiative or a party' : 'Drag into an initiative or a party'
              }
              onDragStart={(e) => {
                e.dataTransfer.setData(DRAG_TYPE, path);
                e.dataTransfer.effectAllowed = 'copy';
              }}
            />
            {/* Saves the whole sheet as a template; works in view mode and in read-only campaigns too. */}
            <SaveToLibraryButton entry={sheet} library={useSheetLibrary} noun="stat sheet" />
            {live && <RestButtons onRest={rest} />}
          </div>
          {render(layout.identity)}
          {choosingHitDice && (
            <ShortRestDialog
              characters={[{ id: 'sheet', name: sheet.name.trim() || 'Unnamed', sheet }]}
              onClose={() => setChoosingHitDice(false)}
              onSpend={(_, spent) => onChange(spent)}
              onRest={(results) => {
                setChoosingHitDice(false);
                takeRest('short', results[0]?.spent);
              }}
            />
          )}
          {restNote && (
            <p className="sheet__rest-note text-muted" role="status">
              {restNote}
            </p>
          )}
        </div>
        {render(layout.header)}
      </header>

      {vitals.length > 0 && (
        <section className="sheet__vitals" aria-label="Combat">
          {vitals.map(({ id, Component }) => (
            <Component key={id} {...ctx} />
          ))}
        </section>
      )}

      {status.length > 0 && (
        <section className="sheet__status" aria-label="Conditions">
          {status.map(({ id, Component }) => (
            <Component key={id} {...ctx} />
          ))}
        </section>
      )}

      <div className="sheet__body">
        {layout.columns.map((column, i) => (
          <div key={i} className="sheet__column">
            {render(column)}
          </div>
        ))}
      </div>
      <NotesPanel path={path} value={sheet.notes} writable={live} onChange={(notes) => set({ notes })} />
    </div>
  );
}
