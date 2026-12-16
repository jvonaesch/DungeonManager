import type { Feature } from '../../types/statSheet';
import { parseNotation } from '../dice/notation';
import { addRollButtons } from '../dice/rollCode';
import { addUseButtons } from '../uses/proseUses';
import { SPELL_DETAIL_KEYS, type LibrarySpell, type SpellDetailKey } from '../library/spellLibrary';

/**
 * Client for the Open5e API v2 (https://api.open5e.com, open source, CORS enabled): third-party 5e content
 * such as Level Up Advanced 5th Edition (A5e, EN Publishing) and Kobold Press books, next to the official SRDs
 * from the D&D 5e API. Searched on the server by name. See docs/ui/SRD Import.md#Open5e
 */
export const OPEN5E_API = 'https://api.open5e.com';

/** Open5e searches: A5e documents, the other third-party documents, or both. */
export type Open5eScope = 'a5e' | 'open5e' | 'both';
/** What Open5e is searched for: feats and backgrounds as features, spells, creatures, equipment and magic items. */
export type Open5eCategory = 'feats' | 'backgrounds' | 'spells' | 'creatures' | 'items' | 'magicitems';

/** Results per category and search. */
export const OPEN5E_LIMIT = 50;

export type Open5eDoc = Record<string, unknown> & { key: string; name: string };

export interface Open5eDocument {
  key: string;
  name: string;
  /** "a5e", "5e-2014" or "5e-2024". */
  system: string;
  publisher: string;
}

/** A search result with its full answer (Open5e lists carry everything, so no detail request is needed). */
export interface Open5eHit {
  key: string;
  name: string;
  category: Open5eCategory;
  doc: Open5eDoc;
  document: Open5eDocument;
}

type Fetch = (url: string) => Promise<Response>;

const cache = new Map<string, Promise<unknown>>();

/** Fetches an API path such as `/v2/spells/?…`, cached for the session; failed requests can be retried. */
export function open5eGet<T>(path: string, fetchFn: Fetch = (url) => fetch(url)): Promise<T> {
  const cached = cache.get(path);
  if (cached) return cached as Promise<T>;
  const request = fetchFn(`${OPEN5E_API}${path}`).then(async (res) => {
    if (!res.ok) throw new Error(`Open5e answered ${res.status}.`);
    return (await res.json()) as T;
  });
  request.catch(() => cache.delete(path));
  cache.set(path, request);
  return request;
}

export function clearOpen5eCache(): void {
  cache.clear();
}

const str = (value: unknown): string => (typeof value === 'string' ? value : '');
const obj = (value: unknown): Record<string, unknown> =>
  value && typeof value === 'object' ? (value as Record<string, unknown>) : {};

function toDocument(value: unknown): Open5eDocument {
  const d = obj(value);
  return {
    key: str(d.key),
    name: str(d.name),
    system: str(obj(d.gamesystem).key),
    publisher: str(obj(d.publisher).key),
  };
}

/**
 * The Open5e documents a scope covers, without the Wizards of the Coast SRDs (those come from the D&D 5e API):
 * A5e = the "a5e" game system; the others = every other publisher's document.
 */
export async function scopeDocuments(scope: Open5eScope, fetchFn?: Fetch): Promise<Open5eDocument[]> {
  const list = await open5eGet<{ results?: unknown[] }>('/v2/documents/?limit=200', fetchFn);
  return (list.results ?? [])
    .map(toDocument)
    .filter((d) => d.key && d.publisher !== 'wizards-of-the-coast')
    .filter((d) => scope === 'both' || (scope === 'a5e') === (d.system === 'a5e'));
}

const ENDPOINTS: Record<Open5eCategory, string> = {
  feats: 'feats',
  backgrounds: 'backgrounds',
  spells: 'spells',
  creatures: 'creatures',
  items: 'items',
  magicitems: 'magicitems',
};

/** Entries of a category whose name contains `query`, from the documents of the scope, sorted by name. */
export async function searchOpen5e(
  scope: Open5eScope,
  category: Open5eCategory,
  query: string,
  fetchFn?: Fetch,
): Promise<Open5eHit[]> {
  const documents = await scopeDocuments(scope, fetchFn);
  if (!documents.length || !query.trim()) return [];
  const params = new URLSearchParams({
    name__icontains: query.trim(),
    document__key__in: documents.map((d) => d.key).join(','),
    limit: String(OPEN5E_LIMIT),
  });
  const list = await open5eGet<{ results?: Open5eDoc[] }>(`/v2/${ENDPOINTS[category]}/?${params}`, fetchFn);
  const byKey = new Map(documents.map((d) => [d.key, d]));
  return (
    (list.results ?? [])
      .filter((doc) => str(doc.key) && str(doc.name))
      // The item list also holds magic items, which have their own category.
      .filter((doc) => category !== 'items' || !obj(doc.rarity).name)
      .map((doc) => {
        const document = byKey.get(toDocument(doc.document).key) ?? toDocument(doc.document);
        return { key: doc.key, name: doc.name.trim(), category, doc, document };
      })
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
  );
}

/** "A5e · Adventurer's Guide" or "Tome of Heroes". */
export function documentLabel(document: Open5eDocument): string {
  return document.system === 'a5e' ? `A5e · ${document.name}` : document.name;
}

/** Open5e text uses Markdown and Windows line breaks: plain lines without bold markers. */
export function open5eText(value: unknown): string {
  return str(value)
    .split(/\r?\n/)
    .map((line) =>
      line
        .trim()
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/^_(.+)_$/, '$1'),
    )
    .filter(Boolean)
    .join('\n');
}

const capitalize = (text: string) => (text ? text[0].toUpperCase() + text.slice(1) : text);

const CASTING_TIMES: Record<string, string> = {
  action: '1 action',
  'bonus-action': '1 bonus action',
  reaction: '1 reaction',
  turn: '1 turn',
  round: '1 round',
};

/** "action" → "1 action", "10minutes" → "10 minutes". */
export function castingTime(value: string): string {
  return CASTING_TIMES[value] ?? value.replace(/^(\d+)([a-z]+)$/i, '$1 $2');
}

function spellHeadline(doc: Open5eDoc): string {
  const level = typeof doc.level === 'number' ? doc.level : 0;
  const school = str(obj(doc.school).name);
  return level === 0 ? `${school} cantrip`.trim() : `Level ${level} ${school}`.trim();
}

/** Short line under a result of a feat, background or spell, e.g. "Level 3 Evocation" or "Background feature: …". */
export function describeOpen5e(hit: Open5eHit): string {
  if (hit.category === 'spells') return spellHeadline(hit.doc);
  if (hit.category === 'feats') {
    const prerequisite = str(hit.doc.prerequisite);
    return ['Feat', prerequisite].filter(Boolean).join(' · ');
  }
  const feature = benefits(hit.doc).find((b) => b.type === 'feature');
  return feature ? `Background feature: ${feature.name}` : 'Background';
}

function benefits(doc: Open5eDoc): { name: string; desc: string; type: string }[] {
  return (Array.isArray(doc.benefits) ? doc.benefits : []).map((b) => {
    const o = obj(b);
    return { name: str(o.name), desc: str(o.desc), type: str(o.type) };
  });
}

/** A feat or background as a library feature, with the document as source. */
export function open5eFeature(hit: Open5eHit): Feature {
  const label = documentLabel(hit.document);
  if (hit.category === 'feats') {
    const prerequisite = str(hit.doc.prerequisite);
    const lines = [
      prerequisite && `Prerequisite: ${prerequisite}`,
      open5eText(hit.doc.desc),
      ...benefits(hit.doc).map((b) => `- ${open5eText(b.desc)}`),
    ];
    return { name: hit.name, description: lines.filter(Boolean).join('\n'), source: `Feat · ${label}` };
  }
  // Backgrounds: their feature when they have one (like SRD 5.1), otherwise the background with its benefits.
  const list = benefits(hit.doc).filter((b) => b.type !== 'suggested_characteristics');
  const feature = list.find((b) => b.type === 'feature');
  const others = list.filter((b) => b !== feature && b.type !== 'equipment');
  const extra = others.map((b) => `${b.name}: ${open5eText(b.desc)}`);
  if (feature)
    return {
      name: feature.name,
      description: addUseButtons(addRollButtons([open5eText(feature.desc), ...extra].filter(Boolean).join('\n'))),
      source: `${hit.name} background · ${label}`,
    };
  const equipment = list.find((b) => b.type === 'equipment');
  return {
    name: hit.name,
    description: [...extra, equipment && `Equipment: ${open5eText(equipment.desc)}`].filter(Boolean).join('\n'),
    source: `Background · ${label}`,
  };
}

/** A spell as a library spell: casting details as fields, base damage when it is plain dice notation. */
export function open5eSpell(hit: Open5eHit): LibrarySpell {
  const doc = hit.doc;
  const components = [doc.verbal && 'V', doc.somatic && 'S', doc.material && 'M'].filter(Boolean).join(', ');
  const material = str(doc.material_specified);
  const higher = open5eText(doc.higher_level);
  const spell: LibrarySpell = {
    name: hit.name,
    level: typeof doc.level === 'number' ? doc.level : 0,
    description: addUseButtons(
      addRollButtons([open5eText(doc.desc), higher && `At higher levels. ${higher}`].filter(Boolean).join('\n')),
    ),
    source: documentLabel(hit.document),
  };
  const details: Partial<Record<SpellDetailKey, string>> = {
    school: str(obj(doc.school).name),
    castingTime: `${capitalize(castingTime(str(doc.casting_time)))}${doc.ritual === true ? ' or Ritual' : ''}`,
    range: str(doc.range_text),
    components: material && doc.material ? `${components} (${material})` : components,
    duration: capitalize(str(doc.duration).replace(/^concentration,?\s*/i, '')),
  };
  for (const key of SPELL_DETAIL_KEYS) if (details[key]) spell[key] = details[key];
  if (doc.concentration === true) spell.concentration = true;
  const damage = str(doc.damage_roll).replace(/\s+/g, '');
  if (damage && /d/.test(damage) && parseNotation(damage).ok) spell.damage = damage;
  return spell;
}
