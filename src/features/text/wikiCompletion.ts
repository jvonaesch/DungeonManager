import type { CompletionContext, CompletionResult } from '@codemirror/autocomplete';
import type { EditorView } from '@codemirror/view';
import { useCampaign } from '../campaign/campaignStore';
import { useDocuments } from '../documents/documentStore';
import type { LinkActions } from './linkActions';
import { librarySuggestions } from '../library/libraryRef';
import { resolveWikiTarget, wikiSuggestions } from './links';
import { anchorsOf, headingTexts, isLinkable } from './anchors';

/**
 * Autocomplete of `[[` links: `[[` lists the campaign's files, `[[Note#` the headings of that note (the tables of a Random Tables file) (`[[#` those of
 * the text itself). Picking an entry writes something that resolves to what was picked and closes the brackets.
 * See docs/ui/Text View.md#Live editing
 */

/** The headings of a markdown text, in order, without duplicates. */
export const headingSuggestions = headingTexts;

/** Text of a note or data file: the open document when there is one, otherwise the file. Empty when unreadable. */
async function noteText(path: string): Promise<string> {
  const open = useDocuments.getState().docs[path]?.text;
  if (open !== undefined) return open;
  try {
    return (await useCampaign.getState().fs?.readText(path))?.text ?? '';
  } catch {
    return '';
  }
}

/**
 * Replaces `from`–`to` by `insert` and puts the cursor at the end of the link text, inside the closing `]]` (written if
 * not there yet). Link text right after the cursor (up to the closing `]]`, an alias or a heading) is replaced too, so
 * a word wrapped by typing `[[` on a selection is overwritten cleanly.
 */
function apply(view: EditorView, from: number, to: number, insert: string) {
  const line = view.state.doc.lineAt(to);
  const rest = view.state.sliceDoc(to, line.to);
  const tail = /^[^\][|#]*/.exec(rest)?.[0] ?? '';
  const after = rest.slice(tail.length);
  const closed = /^[^[\]]*\]\]/.test(after);
  const end = closed ? to + tail.length : to;
  view.dispatch({
    changes: { from, to: end, insert: closed ? insert : `${insert}]]` },
    selection: { anchor: from + insert.length },
    userEvent: 'input.complete',
  });
}

/** `ownText` is the text `[[#` takes its headings from (default: the document being edited; a table cell's editor passes the whole text's). */
export function wikiCompletion(getActions: () => LinkActions, ownText?: () => string) {
  return async (context: CompletionContext): Promise<CompletionResult | null> => {
    const { files, path } = getActions();

    const heading = context.matchBefore(/\[\[[^\][\n|#]*#[^\][\n|]*/);
    if (heading) {
      const inner = heading.text.slice(2);
      const hash = inner.indexOf('#');
      const name = inner.slice(0, hash).trim();
      const target = name ? resolveWikiTarget(name, files, path) : path;
      if (!target || !/\.(md|markdown|json)$/i.test(target)) return null;
      const text = target === path ? (ownText?.() ?? context.state.doc.toString()) : await noteText(target);
      // A card of a data file shows only its name: `[[Cards#Torch|Torch]]`.
      const isData = /\.json$/i.test(target);
      const names = anchorsOf(target, text).filter(isLinkable);
      if (!names.length && !/\.(md|markdown)$/i.test(target)) return null;
      return {
        from: heading.from + 2 + hash + 1,
        filter: true,
        options: anchorsOf(target, text)
          .filter(isLinkable)
          .map((h) => ({
            label: h,
            type: 'text',
            apply: (view: EditorView, _c: unknown, from: number, to: number) =>
              apply(view, from, to, isData ? `${h}|${h}` : h),
          })),
      };
    }

    const match = context.matchBefore(/\[\[[^\][\n|#]*/);
    if (!match) return null;
    return {
      from: match.from + 2,
      filter: true,
      options: [
        ...wikiSuggestions(files, path).map((s) => ({
          label: s.insert,
          displayLabel: s.label,
          detail: s.folder,
          type: /\.(md|markdown)$/i.test(s.path) ? 'text' : 'variable',
          apply: (view: EditorView, _c: unknown, from: number, to: number) => apply(view, from, to, s.insert),
        })),
        // `[[library:spell/Fireball]]`: entries of the libraries, found by typing `library`.
        ...librarySuggestions().map((s) => ({
          label: s.insert,
          displayLabel: s.name,
          detail: `${s.kind} · ${s.scope} library`,
          type: 'keyword',
          boost: -1,
          apply: (view: EditorView, _c: unknown, from: number, to: number) => apply(view, from, to, s.insert),
        })),
      ],
    };
  };
}
