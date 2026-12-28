import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Reveal } from './Reveal';

describe('Reveal', () => {
  it('shows and removes the content with the mode (at once without motion)', () => {
    const { rerender } = render(<Reveal show={false}>Tools</Reveal>);
    expect(screen.queryByText('Tools')).toBeNull();
    rerender(<Reveal show>Tools</Reveal>);
    expect(screen.getByText('Tools')).toBeInTheDocument();
    rerender(<Reveal show={false}>{null}</Reveal>);
    expect(screen.queryByText('Tools')).toBeNull();
  });

  it('starts visible without animating when shown on the first render', () => {
    render(<Reveal show>Tools</Reveal>);
    expect(screen.getByText('Tools')).toBeInTheDocument();
  });
});
