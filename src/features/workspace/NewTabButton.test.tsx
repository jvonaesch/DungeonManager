import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import type { IDockviewHeaderActionsProps } from 'dockview-react';
import { NewTabButton } from './NewTabButton';
import { useWorkspace } from './workspaceStore';

describe('NewTabButton', () => {
  it('adds an empty tab to its own tile', () => {
    const calls: (string | undefined)[] = [];
    useWorkspace.setState({ addBlankTab: (id) => void calls.push(id) });
    render(<NewTabButton {...({ group: { id: 'g7' } } as unknown as IDockviewHeaderActionsProps)} />);
    fireEvent.click(screen.getByRole('button', { name: 'New tab' }));
    expect(calls).toEqual(['g7']);
  });
});
