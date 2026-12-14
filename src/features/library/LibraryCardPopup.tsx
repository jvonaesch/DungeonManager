import type { ReactNode } from 'react';
import { Popup } from '../../app/dialogs/Popup';
import { MarkdownField } from '../text/MarkdownField';
import { InlineMarkdown } from '../text/TextView';
import { closeLibraryCard, useLibraryCard } from './libraryCardStore';
import { manageLibrary, type LibraryKind } from './libraryPicker';
import type { LibraryScope } from './libraryStore';
import { useFeatureLibrary } from './featureLibrary';
import { spellDetailRows, spellLevelLabel, useSpellLibrary } from './spellLibrary';
import { useItemLibrary } from './itemLibrary';
import { tableSummary, useTableLibrary } from './tableLibrary';
import { sheetSummary, useSheetLibrary } from './sheetLibrary';
import '../../styles/library.css';

const KIND_LABEL: Record<LibraryKind, string> = {
  features: 'Feature',
  spells: 'Spell',
  items: 'Item',
  tables: 'Random table',
  sheets: 'Stat sheet',
};

const same = (a: string, b: string) => a.trim().toLocaleLowerCase() === b.trim().toLocaleLowerCase();

/** Looks an entry up by name in the global and the campaign library (`scope` first). */
function pick<T extends { name: string }>(
  global: T[],
  campaign: T[],
  name: string,
  scope?: LibraryScope,
): { entry: T; scope: LibraryScope } | null {
  const order: [LibraryScope, T[]][] =
    scope === 'campaign'
      ? [
          ['campaign', campaign],
          ['global', global],
        ]
      : [
          ['global', global],
          ['campaign', campaign],
        ];
  for (const [s, list] of order) {
    const entry = list.find((e) => same(e.name, name));
    if (entry) return { entry, scope: s };
  }
  return null;
}

const Meta = ({ children }: { children: ReactNode }) => <p className="library-card__meta">{children}</p>;

/**
 * A library entry as a maximised card: what a click on a link into a library (a linked name on a card or sheet, a
 * `[[library:…]]` link in a text) opens instead of the library dialog. See docs/ui/Library Links.md#Library card
 */
export function LibraryCardPopup() {
  const target = useLibraryCard((s) => s.target);
  const features = useFeatureLibrary();
  const spells = useSpellLibrary();
  const items = useItemLibrary();
  const tables = useTableLibrary();
  const sheets = useSheetLibrary();

  let title = target?.name ?? '';
  let body: ReactNode = null;
  if (target) {
    const { kind, name, scope } = target;
    const where = (s: LibraryScope) => (s === 'global' ? 'Global library' : 'Campaign library');
    if (kind === 'spells') {
      const hit = pick(spells.global, spells.campaign, name, scope);
      if (hit) {
        const { entry } = hit;
        title = entry.name;
        body = (
          <>
            <Meta>
              {spellLevelLabel(entry.level)}
              {entry.damage ? ` · ${entry.damage}` : ''} · {where(hit.scope)}
            </Meta>
            <dl className="library-card__details">
              {spellDetailRows(entry).map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
            <MarkdownField label="Description" value={entry.description ?? ''} editable={false} />
          </>
        );
      }
    } else if (kind === 'features') {
      const hit = pick(features.global, features.campaign, name, scope);
      if (hit) {
        title = hit.entry.name;
        body = (
          <>
            <Meta>
              {hit.entry.source ? `${hit.entry.source} · ` : ''}
              {where(hit.scope)}
            </Meta>
            <MarkdownField label="Description" value={hit.entry.description} editable={false} />
          </>
        );
      }
    } else if (kind === 'items') {
      const hit = pick(items.global, items.campaign, name, scope);
      if (hit) {
        title = hit.entry.name;
        body = (
          <>
            <Meta>{where(hit.scope)}</Meta>
            <MarkdownField label="Notes" value={hit.entry.notes ?? ''} editable={false} />
            {!!hit.entry.contents?.length && (
              <ul className="library-card__list">
                {hit.entry.contents.map((c) => (
                  <li key={c.name}>
                    {c.quantity} × {c.name}
                  </li>
                ))}
              </ul>
            )}
          </>
        );
      }
    } else if (kind === 'tables') {
      const hit = pick(tables.global, tables.campaign, name, scope);
      if (hit) {
        title = hit.entry.name;
        body = (
          <>
            <Meta>
              {tableSummary(hit.entry)} · {where(hit.scope)}
            </Meta>
            <ol className="library-card__list">
              {hit.entry.rows.map((row, i) => (
                <li key={i}>
                  <InlineMarkdown path="" text={row.text} />
                </li>
              ))}
            </ol>
          </>
        );
      }
    } else {
      const hit = pick(sheets.global, sheets.campaign, name, scope);
      if (hit) {
        title = hit.entry.name;
        body = (
          <>
            <Meta>
              {sheetSummary(hit.entry)} · {where(hit.scope)}
            </Meta>
            <p className="text-muted">Create a file from this template with Add from library in the sidebar.</p>
          </>
        );
      }
    }
  }

  return (
    <Popup
      open={!!target}
      title={target ? `${KIND_LABEL[target.kind]}: ${title}` : 'Library'}
      onClose={closeLibraryCard}
    >
      <div className="library-card">
        {body ?? (
          <>
            <p className="text-muted">“{target?.name}” is not in the library any more.</p>
            <button
              type="button"
              className="text-button"
              onClick={() => {
                closeLibraryCard();
                manageLibrary();
              }}
            >
              Open the library
            </button>
          </>
        )}
      </div>
    </Popup>
  );
}
