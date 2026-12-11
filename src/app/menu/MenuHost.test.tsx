import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MenuHost } from './MenuHost';
import { closeMenu, openMenu } from './menuStore';

afterEach(() => act(() => closeMenu()));

function show(onSelect = vi.fn()) {
  render(<MenuHost />);
  act(() =>
    openMenu({ x: 10, y: 10 }, [
      {
        label: 'New file',
        submenu: [
          { label: 'New Party', onSelect },
          { label: 'New Initiative', onSelect },
        ],
      },
      { label: 'New folder', onSelect: vi.fn() },
    ]),
  );
  return onSelect;
}

describe('MenuHost submenus', () => {
  it('opens a submenu on hover and picks an item from it', () => {
    const onSelect = show();
    const trigger = screen.getByRole('menuitem', { name: 'New file' });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(screen.queryByRole('menuitem', { name: 'New Party' })).not.toBeInTheDocument();
    fireEvent.pointerEnter(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(screen.getByRole('menuitem', { name: 'New Party' }));
    expect(onSelect).toHaveBeenCalledOnce();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('closes the submenu when another item is hovered', () => {
    show();
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'New file' }));
    fireEvent.pointerEnter(screen.getByRole('menuitem', { name: 'New folder' }));
    expect(screen.queryByRole('menuitem', { name: 'New Party' })).not.toBeInTheDocument();
  });

  it('works with the keyboard: ArrowRight opens, ArrowLeft goes back, Escape closes', () => {
    show();
    const trigger = screen.getByRole('menuitem', { name: 'New file' });
    expect(trigger).toHaveFocus();
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(screen.getByRole('menuitem', { name: 'New Party' })).toHaveFocus();
    fireEvent.keyDown(window, { key: 'ArrowDown' });
    expect(screen.getByRole('menuitem', { name: 'New Initiative' })).toHaveFocus();
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(trigger).toHaveFocus();
    expect(screen.queryByRole('menu', { name: 'New file' })).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(screen.getByRole('menuitem', { name: 'New Party' })).toHaveFocus();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.getByRole('menu', { name: 'Menu' })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });
});
