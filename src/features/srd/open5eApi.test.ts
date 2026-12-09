import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  castingTime,
  clearOpen5eCache,
  describeOpen5e,
  open5eFeature,
  open5eSpell,
  open5eText,
  scopeDocuments,
  searchOpen5e,
  type Open5eDoc,
  type Open5eDocument,
  type Open5eHit,
} from './open5eApi';

const doc = (key: string, name: string, system: string, publisher: string) => ({
  key,
  name,
  gamesystem: { key: system },
  publisher: { key: publisher },
});
const documents = {
  results: [
    doc('srd-2014', 'SRD 5.1', '5e-2014', 'wizards-of-the-coast'),
    doc('a5e-ag', "Adventurer's Guide", 'a5e', 'en-publishing'),
    doc('a5e-gpg', 'Gate Pass Gazette', 'a5e', 'en-publishing'),
    doc('toh', 'Tome of Heroes', '5e-2014', 'kobold-press'),
  ],
};

function stub(answers: Record<string, unknown>) {
  return vi.fn(async (url: string) => {
    const path = new URL(url).pathname;
    return answers[path] ? new Response(JSON.stringify(answers[path])) : new Response('', { status: 404 });
  });
}

const a5e: Open5eDocument = { key: 'a5e-ag', name: "Adventurer's Guide", system: 'a5e', publisher: 'en-publishing' };
const toh: Open5eDocument = { key: 'toh', name: 'Tome of Heroes', system: '5e-2014', publisher: 'kobold-press' };
const hit = (category: Open5eHit['category'], data: Record<string, unknown>, document = a5e): Open5eHit => ({
  key: 'k',
  name: String(data.name),
  category,
  doc: { key: 'k', ...data } as Open5eDoc,
  document,
});

beforeEach(() => clearOpen5eCache());

describe('Open5e documents', () => {
  it('splits the documents into A5e and the other third-party books, without the WotC SRDs', async () => {
    const fetchFn = stub({ '/v2/documents/': documents });
    expect((await scopeDocuments('a5e', fetchFn)).map((d) => d.key)).toEqual(['a5e-ag', 'a5e-gpg']);
    expect((await scopeDocuments('open5e', fetchFn)).map((d) => d.key)).toEqual(['toh']);
    expect((await scopeDocuments('both', fetchFn)).map((d) => d.key)).toEqual(['a5e-ag', 'a5e-gpg', 'toh']);
    // The document list is fetched once.
    expect(fetchFn).toHaveBeenCalledTimes(1);
  });

  it('searches by name in the documents of the scope, sorted by name', async () => {
    const fetchFn = stub({
      '/v2/documents/': documents,
      '/v2/spells/': {
        results: [
          { key: 'toh_b', name: 'Bolt', document: documents.results[3] },
          { key: 'toh_a', name: 'Arc ', document: documents.results[3] },
        ],
      },
    });
    const hits = await searchOpen5e('open5e', 'spells', ' bo ', fetchFn);
    expect(hits.map((h) => [h.name, h.document.name])).toEqual([
      ['Arc', 'Tome of Heroes'],
      ['Bolt', 'Tome of Heroes'],
    ]);
    const url = new URL(fetchFn.mock.calls[1][0]);
    expect(url.searchParams.get('name__icontains')).toBe('bo');
    expect(url.searchParams.get('document__key__in')).toBe('toh');
    expect(url.searchParams.get('limit')).toBe('50');
  });

  it('leaves magic items out of the item list (they have their own category)', async () => {
    const fetchFn = stub({
      '/v2/documents/': documents,
      '/v2/items/': {
        results: [
          { key: 'toh_rope', name: 'Rope', document: documents.results[3] },
          { key: 'toh_ring', name: 'Ring of Rope', rarity: { name: 'Rare' }, document: documents.results[3] },
        ],
      },
    });
    expect((await searchOpen5e('open5e', 'items', 'rope', fetchFn)).map((h) => h.name)).toEqual(['Rope']);
  });

  it('retries a failed request', async () => {
    const fetchFn = vi.fn().mockResolvedValueOnce(new Response('', { status: 503 }));
    await expect(scopeDocuments('a5e', fetchFn)).rejects.toThrow('Open5e answered 503.');
    fetchFn.mockResolvedValueOnce(new Response(JSON.stringify(documents)));
    expect(await scopeDocuments('a5e', fetchFn)).toHaveLength(2);
  });
});

describe('Open5e conversion', () => {
  it('cleans Markdown text', () => {
    expect(open5eText('**Bold.** Text\r\n\r\n_Italic line_\r\n')).toBe('Bold. Text\nItalic line');
  });

  it('humanizes casting times', () => {
    expect(castingTime('bonus-action')).toBe('1 bonus action');
    expect(castingTime('10minutes')).toBe('10 minutes');
    expect(castingTime('1hour')).toBe('1 hour');
  });

  it('turns a spell into a library spell with its casting details', () => {
    const spell = hit('spells', {
      name: 'Storm Lance',
      level: 3,
      desc: 'A lance of lightning.',
      higher_level: 'One more die per level.',
      casting_time: 'action',
      ritual: false,
      range_text: '120 feet',
      verbal: true,
      somatic: false,
      material: true,
      material_specified: 'a copper rod',
      duration: 'concentration, up to 1 minute',
      concentration: true,
      damage_roll: '4d10',
      school: { name: 'Evocation' },
    });
    expect(open5eSpell(spell)).toEqual({
      name: 'Storm Lance',
      level: 3,
      description: 'A lance of lightning.\nAt higher levels. One more die per level.',
      source: "A5e · Adventurer's Guide",
      school: 'Evocation',
      castingTime: '1 action',
      range: '120 feet',
      components: 'V, M (a copper rod)',
      duration: 'Up to 1 minute',
      concentration: true,
      damage: '4d10',
    });
    expect(describeOpen5e(spell)).toBe('Level 3 Evocation');
  });

  it('marks rituals and leaves out damage that is not dice notation', () => {
    const spell = open5eSpell(
      hit('spells', {
        name: 'Alarm',
        level: 0,
        casting_time: '1minute',
        ritual: true,
        damage_roll: 'special',
        duration: 'instantaneous',
        school: { name: 'Abjuration' },
      }),
    );
    expect(spell.castingTime).toBe('1 minute or Ritual');
    expect(spell.duration).toBe('Instantaneous');
    expect(spell.damage).toBeUndefined();
    expect(describeOpen5e(hit('spells', { name: 'Alarm', level: 0, school: { name: 'Abjuration' } }))).toBe(
      'Abjuration cantrip',
    );
  });

  it('turns a feat into a feature with its prerequisite and benefits', () => {
    const feat = hit('feats', {
      name: 'Battle Caster',
      prerequisite: 'Spellcasting',
      desc: 'You cast in armor.',
      benefits: [{ desc: '**Steady.** No disadvantage.' }],
    });
    expect(open5eFeature(feat)).toEqual({
      name: 'Battle Caster',
      description: 'Prerequisite: Spellcasting\nYou cast in armor.\n- Steady. No disadvantage.',
      source: "Feat · A5e · Adventurer's Guide",
    });
    expect(describeOpen5e(feat)).toBe('Feat · Spellcasting');
  });

  it('takes the feature of a background, or summarizes one without', () => {
    const benefits = [
      { name: 'Skill Proficiencies', desc: 'History', type: 'skill_proficiency' },
      { name: 'Equipment', desc: 'A book', type: 'equipment' },
      { name: 'Suggested Characteristics', desc: 'Long text', type: 'suggested_characteristics' },
    ];
    const withFeature = hit(
      'backgrounds',
      { name: 'Scholar', benefits: [...benefits, { name: 'Library Access', desc: 'You may read.', type: 'feature' }] },
      toh,
    );
    expect(open5eFeature(withFeature)).toEqual({
      name: 'Library Access',
      description: 'You may read.\nSkill Proficiencies: History',
      source: 'Scholar background · Tome of Heroes',
    });
    expect(describeOpen5e(withFeature)).toBe('Background feature: Library Access');
    expect(open5eFeature(hit('backgrounds', { name: 'Scholar', benefits }, toh))).toEqual({
      name: 'Scholar',
      description: 'Skill Proficiencies: History\nEquipment: A book',
      source: 'Background · Tome of Heroes',
    });
  });
});
