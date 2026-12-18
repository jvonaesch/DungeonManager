import { create } from 'zustand';
import { useCampaign } from '../features/campaign/campaignStore';
import { setStatSheetFactory } from '../types/dataFile';
import {
  CAMPAIGN_CONFIG_FILE,
  DEFAULT_CAMPAIGN_CONFIG,
  extensionActive,
  parseCampaignConfig,
  serializeCampaignConfig,
  withExtension,
  withSystem,
  type CampaignConfig,
} from './campaignConfig';
import { getSystem, useRegistryVersion } from './registry';
import { dnd5eSystem } from '../extensions/dnd5e/system';
import type { GameSystem } from './types';

/**
 * The game system and extensions of the open campaign, read from `.dungeon-manager/campaign.json` (D&D 5e when the
 * file is missing). See docs/concepts/Game Systems.md#Campaign configuration
 */
interface CampaignSystemState {
  /** The effective configuration (the default when the campaign has no file). */
  config: CampaignConfig;
  /** The campaign has its own `campaign.json`. */
  stored: boolean;
  error: string | null;
  load: () => Promise<void>;
  /** Changes the campaign's system. Nothing in the campaign's files changes (see Game Systems#Switching). */
  setSystem: (system: string) => Promise<boolean>;
  setExtension: (extension: string, on: boolean) => Promise<boolean>;
}

/**
 * The system of a configuration: its own, else Generic (an extension that is not installed). D&D 5e is the fallback
 * before the extensions are registered (stores that read the system while the app starts).
 */
export function systemOf(config: CampaignConfig): GameSystem {
  return getSystem(config.system) ?? getSystem('generic') ?? dnd5eSystem;
}

/**
 * The system a stat sheet is shown with. Today always the campaign's; a sheet's own `system` field (written on sheets
 * of other systems than D&D) is kept for per-sheet systems later. See docs/concepts/Game Systems.md#Per-sheet systems
 */
export function sheetSystem(campaign: GameSystem): GameSystem {
  return campaign;
}

export const useCampaignSystem = create<CampaignSystemState>()((set, get) => {
  async function save(next: CampaignConfig): Promise<boolean> {
    const fs = useCampaign.getState().fs;
    set({ config: next, error: null });
    applyFactory(next);
    if (!fs?.writable) return true;
    try {
      await fs.writeText(CAMPAIGN_CONFIG_FILE, serializeCampaignConfig(next));
      set({ stored: true });
      return true;
    } catch (e) {
      set({ error: `Could not save the campaign's game system: ${(e as Error).message}` });
      return false;
    }
  }
  return {
    config: DEFAULT_CAMPAIGN_CONFIG,
    stored: false,
    error: null,
    load: async () => {
      const fs = useCampaign.getState().fs;
      const text = fs
        ? await fs.readText(CAMPAIGN_CONFIG_FILE).then(
            (r) => r.text,
            () => null,
          )
        : null;
      // Another campaign was opened meanwhile.
      if (useCampaign.getState().fs !== fs) return;
      const config = parseCampaignConfig(text);
      set({ config: config ?? DEFAULT_CAMPAIGN_CONFIG, stored: config !== null, error: null });
      applyFactory(config ?? DEFAULT_CAMPAIGN_CONFIG);
    },
    setSystem: (system) => save(withSystem(get().config, system)),
    setExtension: (extension, on) => save(withExtension(get().config, extension, on)),
  };
});

/** New stat sheets (toolbar, sidebar) are made by the campaign's system. */
function applyFactory(config: CampaignConfig) {
  const system = systemOf(config);
  setStatSheetFactory((name) => system.newSheet(name));
}

/** The open campaign's game system. */
export function useGameSystem(): GameSystem {
  useRegistryVersion((s) => s.version);
  return systemOf(useCampaignSystem((s) => s.config));
}

/** For code outside components. */
export function gameSystemNow(): GameSystem {
  return systemOf(useCampaignSystem.getState().config);
}

/** Whether an extension is on in the open campaign (see `extensionActive`). */
export function useExtensionActive(extension: string): boolean {
  useRegistryVersion((s) => s.version);
  return useCampaignSystem((s) => extensionActive(s.config, extension, systemOf(s.config).extension));
}

export function extensionActiveNow(extension: string): boolean {
  const { config } = useCampaignSystem.getState();
  return extensionActive(config, extension, systemOf(config).extension);
}

/** The D&D SRD search (library, initiative, party, items) needs the D&D 5e extension. */
export function useSrdAvailable(): boolean {
  return useExtensionActive('dnd5e');
}

// An imported extension that comes or goes changes what new sheets are made of.
useRegistryVersion.subscribe(() => applyFactory(useCampaignSystem.getState().config));

// Each campaign has its own rules: read them whenever another campaign is opened or closed.
useCampaign.subscribe((state, previous) => {
  if (state.fs !== previous.fs) void useCampaignSystem.getState().load();
});
