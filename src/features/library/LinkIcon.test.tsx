import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LinkIcon, linkDescription } from './LinkIcon';

describe('linkDescription', () => {
  it('names the library entry or file and whether it follows it', () => {
    expect(linkDescription({ library: 'Darkvision', sync: true }, 'features')).toBe(
      'Linked to “Darkvision” in the campaign library. It updates from the source.',
    );
    expect(linkDescription({ global: 'Rope' }, 'items')).toBe(
      'Linked to “Rope” in the global library. It keeps its own copy.',
    );
    expect(linkDescription({ file: 'spells/wizard.json', spell: 'x' }, 'spells')).toContain(
      'spells/wizard.json (a card of it)',
    );
  });
});

describe('LinkIcon', () => {
  it('shows the description on hover and renders nothing without a link', () => {
    const { container, rerender } = render(<LinkIcon link={{ library: 'Fireball' }} kind="spells" />);
    expect(screen.getByTitle(/Linked to “Fireball” in the campaign library/)).toBeInTheDocument();
    rerender(<LinkIcon link={undefined} kind="spells" />);
    expect(container).toBeEmptyDOMElement();
  });
});
