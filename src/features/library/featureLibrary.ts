import { featureSchema, type Feature } from '../../types/statSheet';
import { createLibraryStore, libraryHelpers, type LibraryConfig } from './libraryStore';

/**
 * Feature library: features and traits saved for re-use on other stat sheets. Each campaign has its own
 * library (a file in the campaign folder); the global library is kept in this browser and shared by all
 * campaigns. Features link to the global library directly (it is the top of the hierarchy), so using one copies
 * nothing. See docs/ui/Library.md and docs/ui/Feature Links.md
 */
export type { LibraryScope } from './libraryStore';

export const FEATURE_LIBRARY_FILE = '.dungeon-manager/feature-library.json';

/** Only the shared fields of a feature are kept in the library, without empty optional ones. */
export function toLibraryFeature(feature: Feature): Feature {
  const name = feature.name.trim();
  const source = feature.source?.trim();
  return source ? { name, description: feature.description, source } : { name, description: feature.description };
}

const config: LibraryConfig<Feature> = {
  file: FEATURE_LIBRARY_FILE,
  itemsKey: 'features',
  storageName: 'dm-feature-library',
  noun: 'feature',
  schema: featureSchema,
  normalize: toLibraryFeature,
  searchText: (f) => `${f.name} ${f.source ?? ''} ${f.description}`,
  copyOnUse: false,
};

const helpers = libraryHelpers(config);
export const upsertFeature = helpers.upsert;
export const removeFeature = helpers.remove;
export const hasFeature = helpers.has;
/** Features whose name, source or description contain every word of the query. */
export const searchFeatures = helpers.search;
export const parseFeatureLibrary = helpers.parse;
export const serializeFeatureLibrary = helpers.serialize;

export const useFeatureLibrary = createLibraryStore(config);
