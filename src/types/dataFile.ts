/**
 * Every campaign data file is JSON with a `type` discriminator and a schema `version`.
 * See docs/concepts/Data Files.md
 */
export type DataFileType = 'statSheet' | 'initiative';

export interface DataFileBase<T extends DataFileType> {
  type: T;
  /** Schema version of this file type, for future migrations. */
  version: 1;
}
