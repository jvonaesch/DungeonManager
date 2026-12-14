import { LibraryContent } from './LibraryDialog';
import '../../styles/library.css';

/** The library as a tab (setting *Open the library in a tab*). See docs/ui/Library.md */
export function LibraryPanel() {
  return (
    <div className="library-tab">
      <LibraryContent draggable />
    </div>
  );
}
