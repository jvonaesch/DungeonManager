import { useMemo, type ReactNode } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import type { Feature, StatSheet } from '../../types/statSheet';
import { MarkdownField } from '../text/MarkdownField';
import { closeLibraryEntry, useLibraryCard } from './libraryCardStore';
import { KIND_NOUN, libraryEntryOf } from './libraryRef';
import { useFeatureLibrary } from './featureLibrary';
import { itemStatRows } from '../items/itemFields';
import { useItemLibrary, type LibraryItem } from './itemLibrary';
import { useSheetLibrary, sheetSummary } from './sheetLibrary';
import { spellDetailRows, spellLevelLabel, spellRollKind, useSpellLibrary, type LibrarySpell } from './spellLibrary';
import { fromLibraryTable, useTableLibrary, type LibraryTable } from './tableLibrary';
import { TablesView } from '../tables/TablesView';
import type { Tables } from '../../types/tables';
import type { LibraryKind } from './libraryPicker';
import '../../styles/library.css';

/**
 * A library entry opened as a maximised card: what pressing a link to the library (`[[library:Fireball]]`, or the name
 * of a feature, item or spell that is linked to the library) shows instead of the library dialog. Mounted once in
 * App.tsx. See docs/ui/Library Links.md#The card
 */
export function LibraryEntryCard() {
  const target = useLibraryCard((s) => s.target);
  // Re-render when a library changes, so the card follows edits and a deleted entry.
  useFeatureLibrary();
  useSpellLibrary();
  useItemLibrary();
  useSheetLibrary();
  useTableLibrary();
  const entry = target ? libraryEntryOf(target.kind, target.scope, target.name) : undefined;
  const title = target?.name ?? '';
  return (
    <Popup
      open={!!target}
      titleIcon="book"
      title={title}
      onClose={closeLibraryEntry}
      maximised={target?.kind !== 'tables'}
      fit={target?.kind === 'tables'}
    >
      {target && (
        <div className="library-card" data-kind={target.kind}>
          <p className="library-card__where text-muted">
            {KIND_NOUN[target.kind]} · {target.scope === 'global' ? 'global library' : 'campaign library'}
          </p>
          {entry ? (
            <EntryBody kind={target.kind} entry={entry} />
          ) : (
            <p className="text-muted">This entry is no longer in the {target.scope} library.</p>
          )}
        </div>
      )}
    </Popup>
  );
}

function Markdown({ text }: { text: string | undefined }) {
  return <MarkdownField value={text ?? ''} editable={false} label="Description" />;
}

function Rows({ rows }: { rows: [string, ReactNode][] }) {
  if (!rows.length) return null;
  return (
    <dl className="library-card__details">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** The body of a library entry: what the card shows, and what an embedded entry (`![[library:...]]`) shows. */
export function EntryBody({ kind, entry }: { kind: LibraryKind; entry: unknown }) {
  switch (kind) {
    case 'features': {
      const f = entry as Feature;
      return (
        <>
          <Rows rows={f.source ? [['Source', f.source]] : []} />
          <Markdown text={f.description} />
        </>
      );
    }
    case 'spells': {
      const s = entry as LibrarySpell;
      return (
        <>
          <Rows
            rows={[
              ['Level', spellLevelLabel(s.level)],
              ...spellDetailRows(s),
              ...(s.damage
                ? ([[spellRollKind(s) === 'healing' ? 'Healing' : 'Damage', s.damage]] as [string, string][])
                : []),
              ...(s.source ? ([['Source', s.source]] as [string, string][]) : []),
            ]}
          />
          <Markdown text={s.description} />
        </>
      );
    }
    case 'items': {
      const i = entry as LibraryItem;
      return (
        <>
          <Rows rows={itemStatRows(i)} />
          <Markdown text={i.notes} />
          {!!i.contents?.length && (
            <>
              <h3>Contents</h3>
              <ul>
                {i.contents.map((c) => (
                  <li key={c.name}>
                    {c.quantity} × {c.name}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      );
    }
    case 'sheets': {
      const s = entry as StatSheet;
      return (
        <>
          <Rows
            rows={[
              ['Summary', sheetSummary(s)],
              ['Armor class', String(s.armorClass)],
              ['Hit points', String(s.hitPoints.max)],
            ]}
          />
          {!!s.features.length && (
            <>
              <h3>Features</h3>
              <ul>
                {s.features.map((f) => (
                  <li key={f.name}>{f.name}</li>
                ))}
              </ul>
            </>
          )}
          <Markdown text={s.notes} />
        </>
      );
    }
    case 'tables':
      return <TableEntryCard table={entry as LibraryTable} />;
  }
}

const noop = () => {};

/** A library table drawn as the card of the tables view (rollable, nothing editable), like the same table in a file. */
function TableEntryCard({ table }: { table: LibraryTable }) {
  const tables = useMemo(() => {
    const file: Tables = { type: 'tables', version: 1, name: '', tables: [] } as unknown as Tables;
    return { ...file, tables: [fromLibraryTable(file, table)] };
  }, [table]);
  return <TablesView path="" tables={tables} mode="view" writable={false} onChange={noop} bare />;
}
