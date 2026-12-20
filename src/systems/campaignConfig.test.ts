import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CAMPAIGN_CONFIG,
  extensionActive,
  newCampaignConfig,
  parseCampaignConfig,
  serializeCampaignConfig,
  withExtension,
  withSystem,
} from './campaignConfig';

describe('campaign configuration', () => {
  it('reads nothing as the D&D default (no file, broken or unknown version)', () => {
    expect(parseCampaignConfig(null)).toBeNull();
    expect(parseCampaignConfig('not json')).toBeNull();
    expect(parseCampaignConfig('{"version":2,"system":"x"}')).toBeNull();
    expect(DEFAULT_CAMPAIGN_CONFIG.system).toBe('dnd5e');
  });

  it('reads and writes a system and keeps unknown fields', () => {
    const config = parseCampaignConfig('{"version":1,"system":"drawsteel","future":{"a":1}}')!;
    expect(config.system).toBe('drawsteel');
    expect(JSON.parse(serializeCampaignConfig(withSystem(config, 'generic')))).toEqual({
      version: 1,
      system: 'generic',
      future: { a: 1 },
    });
    expect(serializeCampaignConfig(newCampaignConfig('drawsteel'))).toBe(
      '{\n  "version": 1,\n  "system": "drawsteel"\n}\n',
    );
  });

  it("always has the core and the system's own extension on, others only when switched on", () => {
    const generic = newCampaignConfig('generic');
    expect(extensionActive(generic, 'core', 'core')).toBe(true);
    expect(extensionActive(generic, 'dnd5e', 'core')).toBe(false);
    const withDnd = withExtension(generic, 'dnd5e', true);
    expect(extensionActive(withDnd, 'dnd5e', 'core')).toBe(true);
    expect(withExtension(withDnd, 'dnd5e', false)).toEqual(generic);
    expect(extensionActive(DEFAULT_CAMPAIGN_CONFIG, 'dnd5e', 'dnd5e')).toBe(true);
  });
});
