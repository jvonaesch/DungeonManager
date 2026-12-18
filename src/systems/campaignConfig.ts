import { z } from 'zod';

/**
 * A campaign's rules: `.dungeon-manager/campaign.json`. A campaign without the file is a D&D 5e campaign, so every
 * existing campaign keeps working unchanged. See docs/concepts/Game Systems.md#Campaign configuration
 */
export const CAMPAIGN_CONFIG_FILE = '.dungeon-manager/campaign.json';

/** The system of campaigns without a configuration file. */
export const LEGACY_SYSTEM = 'dnd5e';

export const campaignConfigSchema = z.looseObject({
  version: z.literal(1),
  /** Id of the game system, e.g. `dnd5e`, `drawsteel`, `generic`. */
  system: z.string().min(1),
  /**
   * Extensions switched on (true) or off (false) on top of the one that provides the system, which is always on.
   * E.g. `{ "dnd5e": true }` in a Generic campaign brings the D&D SRD search.
   */
  extensions: z.record(z.string(), z.boolean()).optional(),
});
export type CampaignConfig = z.infer<typeof campaignConfigSchema>;

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = { version: 1, system: LEGACY_SYSTEM };

export function newCampaignConfig(system: string): CampaignConfig {
  return { version: 1, system };
}

/** Reads the file; null when it is missing (`text` null) or cannot be used, which means the D&D default. */
export function parseCampaignConfig(text: string | null): CampaignConfig | null {
  if (text === null) return null;
  try {
    const result = campaignConfigSchema.safeParse(JSON.parse(text));
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

export function serializeCampaignConfig(config: CampaignConfig): string {
  return JSON.stringify(config, null, 2) + '\n';
}

/**
 * Whether an extension is on in the campaign: the extension of the campaign's system always is, others when the
 * configuration switches them on. The core is always on.
 */
export function extensionActive(
  config: CampaignConfig,
  extension: string,
  systemExtension: string | undefined,
): boolean {
  if (extension === 'core' || extension === systemExtension) return true;
  return config.extensions?.[extension] === true;
}

/** The configuration with the system changed; other fields (and unknown ones) stay. */
export function withSystem(config: CampaignConfig, system: string): CampaignConfig {
  return { ...config, system };
}

/** The configuration with an extension switched on or off (off removes the entry). */
export function withExtension(config: CampaignConfig, extension: string, on: boolean): CampaignConfig {
  const extensions = { ...config.extensions };
  if (on) extensions[extension] = true;
  else delete extensions[extension];
  const next: CampaignConfig = { ...config, extensions };
  if (!Object.keys(extensions).length) delete next.extensions;
  return next;
}
