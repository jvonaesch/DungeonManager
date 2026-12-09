import { Icon } from '../../icons/Icon';

/** The chevron button that folds a row's details in edit mode (features, spells). See docs/ui/Stat Sheet View.md */
export function FoldToggle({ expanded, name, onToggle }: { expanded: boolean; name: string; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="icon-button fold-toggle"
      aria-expanded={expanded}
      aria-label={`${expanded ? 'Hide' : 'Show'} details of ${name}`}
      title={expanded ? 'Hide details' : 'Show details'}
      onClick={onToggle}
    >
      <Icon name="chevron-right" size={12} className="icon spell__chevron" />
    </button>
  );
}
