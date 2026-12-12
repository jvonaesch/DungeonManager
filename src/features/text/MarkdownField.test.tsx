import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MarkdownField } from './MarkdownField';

describe('MarkdownField', () => {
  it('renders markdown when read-only', () => {
    render(<MarkdownField label="d" value={'Some **bold** text\n\n- one\n- two'} editable={false} />);
    expect(screen.getByText('bold').tagName).toBe('STRONG');
    expect(screen.getAllByRole('listitem')).toHaveLength(2);
  });

  it('keeps plain text working', () => {
    render(<MarkdownField label="d" value="Just words." editable={false} />);
    expect(screen.getByText('Just words.')).toBeInTheDocument();
  });

  it('shows the empty text or nothing', () => {
    const { container, rerender } = render(
      <MarkdownField label="d" value="" editable={false} empty="No description" />,
    );
    expect(screen.getByText('No description')).toBeInTheDocument();
    rerender(<MarkdownField label="d" value="" editable={false} />);
    expect(container).toBeEmptyDOMElement();
  });
});
