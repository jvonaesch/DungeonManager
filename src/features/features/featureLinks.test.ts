import { describe, expect, it } from 'vitest';
import { newCardIndex, type CardIndex } from '../../types/cardIndex';
import type { Feature } from '../../types/statSheet';
import {
  featureCardLink,
  globalFeatureLink,
  libraryFeatureLink,
  linkedSheetFeature,
  makeFeatureLookup,
  resolveFeature,
  setFeatureSync,
  unlinkFeature,
} from './featureLinks';

const index: CardIndex = {
  ...newCardIndex('Traits'),
  cards: [
    { kind: 'feature', id: 'f1', name: 'Rage', description: 'Angry.', source: 'Barbarian' },
    { kind: 'feature', id: 'f2', name: 'Card', description: 'Own', link: libraryFeatureLink('Darkvision') },
  ],
};
const lookup = makeFeatureLookup(
  { 'traits.json': index },
  [{ name: 'Darkvision', description: 'Library: 60 ft.' }],
  [{ name: 'Lucky', description: 'Global: reroll.', source: 'Halfling' }],
);

describe('resolveFeature', () => {
  it('keeps a feature that is not synced, even with a link', () => {
    const f: Feature = { name: 'Mine', description: 'x', link: featureCardLink('traits.json', 'f1', false) };
    expect(resolveFeature(f, lookup)).toBe(f);
  });

  it('takes the content of a card index feature, and drops a source it does not have', () => {
    const f: Feature = { name: 'Old', description: 'x', source: 'Gone', link: featureCardLink('traits.json', 'f2') };
    expect(resolveFeature(f, lookup)).toMatchObject({ name: 'Darkvision', description: 'Library: 60 ft.' });
    expect(resolveFeature(f, lookup).source).toBeUndefined();
  });

  it('links to the global and the campaign library by name, case-insensitive', () => {
    expect(resolveFeature({ name: 'x', description: '', link: globalFeatureLink('LUCKY') }, lookup)).toMatchObject({
      name: 'Lucky',
      source: 'Halfling',
    });
    expect(
      resolveFeature({ name: 'x', description: '', link: libraryFeatureLink('darkvision') }, lookup).description,
    ).toBe('Library: 60 ft.');
  });

  it('keeps its own copy when the source is missing', () => {
    const f: Feature = { name: 'Own', description: 'x', link: featureCardLink('gone.json', 'f1') };
    expect(resolveFeature(f, lookup)).toBe(f);
  });
});

describe('switching and unlinking', () => {
  it('switching sync off bakes the shown content, on takes the source again', () => {
    const f: Feature = { name: 'Old', description: 'x', link: featureCardLink('traits.json', 'f1') };
    const off = setFeatureSync(f, false, lookup);
    expect(off).toMatchObject({ name: 'Rage', description: 'Angry.', link: { file: 'traits.json', feature: 'f1' } });
    expect(off.link?.sync).toBeUndefined();
    expect(setFeatureSync({ ...off, description: 'edited' }, true, lookup).description).toBe('Angry.');
  });

  it('unlinking keeps the content shown now', () => {
    const f: Feature = { name: 'Old', description: 'x', link: globalFeatureLink('Lucky') };
    expect(unlinkFeature(f, lookup)).toEqual({ name: 'Lucky', description: 'Global: reroll.', source: 'Halfling' });
  });

  it('a feature added from a source follows it', () => {
    expect(linkedSheetFeature({ name: 'Lucky', description: 'd', source: 's' }, globalFeatureLink('Lucky'))).toEqual({
      name: 'Lucky',
      description: 'd',
      source: 's',
      link: { global: 'Lucky', sync: true },
    });
  });
});
