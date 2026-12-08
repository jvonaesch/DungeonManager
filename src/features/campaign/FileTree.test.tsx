import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { FileTree } from './FileTree';
import { displayName } from './treeNode';

describe('displayName', () => {
  it('drops the extension', () => {
    expect(displayName('goblin.json')).toBe('goblin');
    expect(displayName('.hidden')).toBe('.hidden');
  });
});

describe('FileTree', () => {
  it('expands a folder on click and shows files without extension', () => {
    render(<FileTree />);
    expect(screen.queryByText('goblin')).not.toBeInTheDocument();
    fireEvent.click(screen.getByText('creatures'));
    expect(screen.getByText('goblin')).toBeInTheDocument();
  });
});
