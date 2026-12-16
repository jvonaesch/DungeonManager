import { useMemo } from 'react';
import { useTableLibrary } from '../library/tableLibrary';
import { makeTableLookup, type TableLookup } from './tableLinks';

/** The data table links point at: the campaign and global table libraries. */
export function useTableLookup(): TableLookup {
  const library = useTableLibrary((s) => s.campaign);
  const global = useTableLibrary((s) => s.global);
  return useMemo(() => makeTableLookup(library, global), [library, global]);
}
