import { listExtensions, useRegistryVersion } from '../../systems/registry';
import { extensionActive } from '../../systems/campaignConfig';
import { systemOf, useCampaignSystem } from '../../systems/campaignSystem';
import type { LibrarySource, LibrarySourceKind } from '../../systems/types';

/**
 * Library sources of the extensions that are on in the open campaign (Draw Steel's Steel Compendium): the sections
 * the library adds next to the global and campaign libraries. See docs/concepts/Library Sources.md
 */

/** The library sources that offer a kind and apply to the campaign with this configuration. */
export function activeLibrarySources(
  config: ReturnType<typeof useCampaignSystem.getState>['config'],
  kind: LibrarySourceKind,
): LibrarySource[] {
  const systemExtension = systemOf(config).extension;
  return listExtensions()
    .filter((e) => e.librarySources?.length && extensionActive(config, e.id, systemExtension))
    .flatMap((e) => e.librarySources ?? [])
    .filter((s) => s.kinds.includes(kind));
}

/** For components: the library sources of the open campaign that offer this kind. */
export function useLibrarySources(kind: LibrarySourceKind): LibrarySource[] {
  useRegistryVersion((s) => s.version);
  const config = useCampaignSystem((s) => s.config);
  return activeLibrarySources(config, kind);
}
