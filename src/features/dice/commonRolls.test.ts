import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { MemoryFs } from '../campaign/fs/memoryFs';
import {
  COMMON_ROLLS_FILE,
  DEFAULT_COMMON_ROLLS,
  parseCommonRolls,
  serializeCommonRolls,
  useCommonRolls,
  validateCommonRoll,
} from './commonRolls';

/** Lets the store's file reads and writes finish. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

beforeEach(() => {
  localStorage.clear();
  useCampaign.setState({ fs: null, kind: null });
  useCommonRolls.setState({ rolls: DEFAULT_COMMON_ROLLS, custom: false, error: null });
});

afterEach(() => useCampaign.setState({ fs: null, kind: null }));

describe('common rolls file', () => {
  it('round-trips and skips entries that cannot be rolled', () => {
    const text = serializeCommonRolls([{ label: 'Fireball', notation: '8d6' }]);
    expect(parseCommonRolls(text)).toEqual([{ label: 'Fireball', notation: '8d6' }]);
    const mixed = JSON.stringify({
      version: 1,
      rolls: [
        { label: 'Good', notation: 'adv' },
        { label: 'Bad', notation: 'fireball' },
        { label: '', notation: 'd6' },
      ],
    });
    expect(parseCommonRolls(mixed)).toEqual([{ label: 'Good', notation: 'adv' }]);
    expect(parseCommonRolls('not json')).toBeNull();
    expect(parseCommonRolls('{"version":2,"rolls":[]}')).toBeNull();
  });

  it('explains invalid entries', () => {
    expect(validateCommonRoll({ label: 'Smite', notation: '2d8' })).toBeNull();
    expect(validateCommonRoll({ label: ' ', notation: '2d8' })).toContain('name');
    expect(validateCommonRoll({ label: 'Oops', notation: '2x8' })).not.toBeNull();
  });
});

describe('common rolls per campaign', () => {
  it('uses the defaults for a campaign without its own list, and saves into the campaign folder', async () => {
    const fs = new MemoryFs('Camp', {});
    useCampaign.setState({ fs, kind: 'folder' });
    await settle();
    expect(useCommonRolls.getState().rolls).toEqual(DEFAULT_COMMON_ROLLS);

    await useCommonRolls.getState().save([{ label: 'Sneak attack', notation: '3d6' }]);
    expect(parseCommonRolls((await fs.readText(COMMON_ROLLS_FILE)).text)).toEqual([
      { label: 'Sneak attack', notation: '3d6' },
    ]);
  });

  it('loads the list of the campaign that is opened', async () => {
    const fs = new MemoryFs('Camp', {
      [COMMON_ROLLS_FILE]: serializeCommonRolls([{ label: 'Bless', notation: 'd4' }]),
    });
    useCampaign.setState({ fs, kind: 'folder' });
    await settle();
    expect(useCommonRolls.getState().rolls).toEqual([{ label: 'Bless', notation: 'd4' }]);
    expect(useCommonRolls.getState().custom).toBe(true);

    useCampaign.setState({ fs: null, kind: null });
    await settle();
    expect(useCommonRolls.getState().rolls).toEqual(DEFAULT_COMMON_ROLLS);
  });

  it('keeps the list in this browser for read-only campaigns', async () => {
    const fs = new MemoryFs('Snap', {}, false);
    useCampaign.setState({ fs, kind: 'snapshot' });
    await settle();
    await useCommonRolls.getState().save([{ label: 'Bardic', notation: 'd8' }]);
    useCommonRolls.setState({ rolls: DEFAULT_COMMON_ROLLS });
    await useCommonRolls.getState().load();
    expect(useCommonRolls.getState().rolls).toEqual([{ label: 'Bardic', notation: 'd8' }]);
  });
});

describe('keep previous name', () => {
  it('stores keepName only when set and reads it back', () => {
    const text = serializeCommonRolls([
      { label: ' Advantage ', notation: '2d20kh1 + x', keepName: true },
      { label: 'Fireball', notation: '8d6', keepName: false },
    ]);
    expect(JSON.parse(text).rolls).toEqual([
      { label: 'Advantage', notation: '2d20kh1 + x', keepName: true },
      { label: 'Fireball', notation: '8d6' },
    ]);
    expect(parseCommonRolls(text)).toEqual([
      { label: 'Advantage', notation: '2d20kh1 + x', keepName: true },
      { label: 'Fireball', notation: '8d6' },
    ]);
  });
});
