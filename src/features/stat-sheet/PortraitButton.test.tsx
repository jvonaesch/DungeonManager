import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { PortraitButton } from './PortraitButton';

describe('PortraitButton', () => {
  it('is a button even without an image and enlarges the initial', () => {
    render(<PortraitButton name="mira" portrait={undefined} />);
    const button = screen.getByRole('button', { name: 'Enlarge portrait of mira' });
    expect(button).toHaveTextContent('M');
    fireEvent.click(button);
    expect(screen.getByRole('img', { name: 'Portrait of mira', hidden: true })).toHaveTextContent('M');
  });

  it('runs its own action instead of enlarging when given one', () => {
    const onClick = vi.fn();
    render(<PortraitButton name="Mira" portrait={undefined} label="Choose portrait" onClick={onClick} />);
    fireEvent.click(screen.getByRole('button', { name: 'Choose portrait' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(screen.queryByRole('img', { name: 'Portrait of Mira', hidden: true })).toBeNull();
  });

  it('closes the enlarged portrait with ×, outside the styles of where the portrait sits', () => {
    const { container } = render(
      <div className="sheet__top">
        <PortraitButton name="Mira" portrait={undefined} />
      </div>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Enlarge portrait of Mira' }));
    const enlarged = screen.getByRole('img', { name: 'Portrait of Mira', hidden: true });
    expect(container.contains(enlarged)).toBe(false);
    expect(enlarged.closest('dialog')?.parentElement).toBe(document.body);
    fireEvent.click(screen.getByRole('button', { name: 'Close portrait', hidden: true }));
    expect(screen.queryByRole('img', { name: 'Portrait of Mira', hidden: true })).toBeNull();
  });
});
