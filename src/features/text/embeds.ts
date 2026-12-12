import { dataFileLabels, parseDataFile } from '../../types/dataFile';
import type { RollTable } from '../../types/tables';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import { roll } from '../dice/dice';
import { sortByInitiative } from '../initiative/turnOrder';
import { MAX_REROLLS, diceLabel, rowForRoll, tableDice } from '../tables/tableDice';
import { findTable, parseTables } from './anchors';
import { isPicture } from './editorWidgets';
import { resolveWikiTarget } from './links';
import { parseMarkdown, headingsOf, sameHeading } from './markdown';

/**
 * `![[Doc]]`, `![[Doc#Heading]]` and `![[Tables#Table name]]`: shows another file of the campaign inside the text, in
 * a small panel: a text (or the section under one heading) as its first lines, a stat sheet, initiative or party as a
 * short summary, and a table of a Random Tables file as a card with a roll button. Pictures keep their own embed.
 * The panel is plain DOM built here, shared by the live editor and the rendered text. See docs/ui/Text View.md#Embeds
 */

/** What an embed points at. */
export interface EmbedTarget {
  file: string;
  /** Heading of a text or name of a table; empty for the whole file. */
  heading: string;
}

/** The file (and heading or table) of `![[raw]]`, or null when it is no file of the campaign or a picture. */
export function embedOf(raw: string, files: string[], from: string): EmbedTarget | null {
  const [name, ...rest] = raw.split('|')[0].split('#');
  const file = name.trim() ? resolveWikiTarget(name, files, from) : from;
  if (!file || isPicture(file)) return null;
  return { file, heading: rest.join('#').trim() };
}

/** What a panel shows. */
export type EmbedData =
  | { kind: 'table'; target: EmbedTarget; title: string; table: RollTable }
  | { kind: 'summary'; target: EmbedTarget; title: string; type: string; lines: string[] }
  | { kind: 'missing'; target: EmbedTarget; message: string };

const LINES = 10;

/** Plain text of a markdown line: symbols of links, emphasis, headings and quotes dropped. */
function plainLine(line: string): string {
  return line
    .replace(/^\s*(?:>\s*)+/, '')
    .replace(/^\s{0,3}#{1,6}\s+/, '')
    .replace(
      /!?\[\[([^\]|#]*)(?:#([^\]|]*))?(?:\|([^\]]*))?\]\]/g,
      (_a, n: string, h: string, alias: string) => alias || n || h || '',
    )
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`=~]/g, '')
    .trim();
}

/** The lines of a text to show: the section under `heading` (up to the next heading of the same or a higher level) or the start. */
export function textLines(text: string, heading: string): string[] {
  let lines = text.split(/\r?\n/);
  if (lines[0]?.trim() === '---') {
    const end = lines.findIndex((l, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(l));
    if (end > 0) lines = lines.slice(end + 1);
  }
  if (heading) {
    const level = (l: string) => /^ {0,3}(#{1,6})\s/.exec(l)?.[1].length ?? 0;
    const start = lines.findIndex((l) => level(l) > 0 && sameHeading(plainLine(l), heading));
    if (start < 0) return [];
    const depth = level(lines[start]);
    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++)
      if (level(lines[i]) > 0 && level(lines[i]) <= depth) {
        end = i;
        break;
      }
    lines = lines.slice(start + 1, end);
  }
  return lines.map(plainLine).filter(Boolean);
}

async function readFile(path: string): Promise<string | null> {
  const open = useDocuments.getState().docs[path]?.text;
  if (open !== undefined) return open;
  try {
    return (await useCampaign.getState().fs?.readText(path))?.text ?? null;
  } catch {
    return null;
  }
}

const hp = (h: { current: number; max: number }) => `HP ${h.current}/${h.max}`;

/** Reads the file and builds what the panel shows. */
export async function loadEmbed(target: EmbedTarget): Promise<EmbedData> {
  const { file, heading } = target;
  const text = await readFile(file);
  if (text === null) return { kind: 'missing', target, message: `${file} could not be read` };
  if (/\.(md|markdown)$/i.test(file)) {
    const title = file.replace(/^.*\//, '').replace(/\.[^.]+$/, '');
    if (heading && !headingsOf(parseMarkdown(text)).some((h) => sameHeading(h.text, heading)))
      return { kind: 'missing', target, message: `Heading "${heading}" not found in ${title}` };
    return {
      kind: 'summary',
      target,
      title: heading || title,
      type: 'Text',
      lines: textLines(text, heading).slice(0, LINES),
    };
  }
  const parsed = parseDataFile(text);
  if (parsed.status !== 'valid')
    return { kind: 'summary', target, title: file.replace(/^.*\//, ''), type: 'File', lines: [] };
  const data = parsed.data;
  const type = dataFileLabels[parsed.type];
  switch (data.type) {
    case 'tables': {
      const file = parseTables(text);
      if (heading) {
        const table = file && findTable(file, heading);
        return table
          ? { kind: 'table', target, title: file.name.trim() || target.file, table }
          : { kind: 'missing', target, message: `Table "${heading}" not found in ${data.name}` };
      }
      return {
        kind: 'summary',
        target,
        title: data.name,
        type,
        lines: data.tables.slice(0, LINES).map((t) => `${t.name || 'Table'} (${t.rows.length} rows)`),
      };
    }
    case 'statSheet': {
      const who = [
        data.race,
        ...(data.classes ?? []).map((c) => `${c.name} ${c.level}`),
        data.challengeRating && `CR ${data.challengeRating}`,
      ];
      const a = data.abilities;
      return {
        kind: 'summary',
        target,
        title: data.name,
        type,
        lines: [
          who.filter(Boolean).join(' · '),
          `AC ${data.armorClass} · ${hp(data.hitPoints)} · Speed ${data.speed}`,
          `STR ${a.str} · DEX ${a.dex} · CON ${a.con} · INT ${a.int} · WIS ${a.wis} · CHA ${a.cha}`,
          data.statusEffects.length ? data.statusEffects.join(', ') : '',
        ].filter(Boolean),
      };
    }
    case 'initiative':
      return {
        kind: 'summary',
        target,
        title: data.name,
        type,
        lines: [
          `Round ${data.round}`,
          ...sortByInitiative(data.participants)
            .slice(0, LINES)
            .map((p) => `${p.initiative ?? '–'}  ${p.name} · ${hp(p.hp)}`),
        ],
      };
    case 'party':
      return {
        kind: 'summary',
        target,
        title: data.name,
        type,
        lines: data.members.slice(0, LINES).map((m) => `${m.name} · ${hp(m.hp)}`),
      };
  }
}

/** The index of the row a roll on `table` lands on (rerolling totals without a row), with the total, or null if it can't be rolled. */
export function rollOnTable(table: RollTable, random?: () => number): { total: number; index: number } | null {
  const dice = tableDice(table);
  if (!dice) return null;
  for (let i = 0; ; i++) {
    const { total } = roll(dice, random);
    const index = rowForRoll(table, total, i >= MAX_REROLLS ? true : undefined);
    if (index !== null) return { total, index };
  }
}

/** The last roll of each table shown in a panel (by file and table id), kept while the panel is redrawn. */
const lastRolls = new Map<string, { total: number; index: number }>();

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string) => {
  const e = document.createElement(tag);
  if (className) e.className = className;
  if (text !== undefined) e.textContent = text;
  return e;
};

/**
 * Fills `host` with the panel of `target`. `open` follows a click on the title (opens the file, scrolls to the
 * heading or table). The panel is drawn when the file has been read.
 */
export function renderEmbed(host: HTMLElement, target: EmbedTarget, open: (target: EmbedTarget) => void): void {
  host.classList.add('embed');
  host.replaceChildren(el('div', 'embed__loading', 'Loading…'));
  void loadEmbed(target).then((data) => {
    const panel = el('div', `embed__panel embed__panel--${data.kind}`);
    const head = el('div', 'embed__head');
    const title = el('button', 'embed__title', data.kind === 'missing' ? target.file : data.title);
    title.type = 'button';
    title.title = 'Open';
    title.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      open(target);
    });
    head.append(title);
    panel.append(head);
    if (data.kind === 'missing') {
      panel.append(el('p', 'embed__missing', data.message));
    } else if (data.kind === 'summary') {
      head.append(el('span', 'embed__type', data.type));
      if (data.lines.length) {
        const list = el('div', 'embed__lines');
        for (const line of data.lines) list.append(el('p', undefined, line));
        panel.append(list);
      }
    } else {
      const key = `${target.file}\n${data.table.id}`;
      head.append(el('span', 'embed__type', data.table.name || 'Table'));
      const rows = el('ol', 'embed__rows');
      data.table.rows.forEach((row) => rows.append(el('li', undefined, row.text)));
      const mark = () => {
        const last = lastRolls.get(key);
        Array.from(rows.children).forEach((li, i) => li.classList.toggle('embed__row--rolled', last?.index === i));
        result.textContent = last ? `${last.total}: ${data.table.rows[last.index]?.text ?? ''}` : '';
        rows.children[last?.index ?? -1]?.scrollIntoView?.({ block: 'nearest' });
      };
      const result = el('div', 'embed__result');
      if (tableDice(data.table)) {
        const button = el('button', 'embed__roll', `Roll ${diceLabel(data.table)}`);
        button.type = 'button';
        button.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const rolled = rollOnTable(data.table);
          if (rolled) lastRolls.set(key, rolled);
          mark();
        });
        head.append(button);
      }
      panel.append(result, rows);
      mark();
    }
    host.replaceChildren(panel);
  });
}
