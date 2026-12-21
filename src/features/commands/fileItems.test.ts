import { beforeEach, describe, expect, it } from 'vitest';
import { useCampaign } from '../campaign/campaignStore';
import { allFiles, fileItems } from './fileItems';

const file = (path: string) => ({ kind: 'file' as const, name: path.split('/').pop()!, path, lastModified: 0 });

beforeEach(() => {
  useCampaign.setState({
    fs: null,
    tree: [
      file('readme.md'),
      {
        kind: 'directory',
        name: 'creatures',
        path: 'creatures',
        children: [file('creatures/goblin.json'), file('creatures/goblin-boss.json')],
      },
      { kind: 'directory', name: 'notes', path: 'notes', children: [file('notes/goblins.md')] },
    ],
  });
});

describe('quick open', () => {
  it('lists the files of every folder', () => {
    expect(allFiles(useCampaign.getState().tree)).toHaveLength(4);
  });

  it('finds files by name or folder', () => {
    expect(fileItems('goblin').map((i) => i.id)).toContain('file:creatures/goblin.json');
    expect(fileItems('crt gob').length).toBeGreaterThan(0);
    expect(fileItems('zzz')).toEqual([]);
  });

  it('shows the name without extension and the folder beside it', () => {
    const item = fileItems('goblin boss')[0]!;
    expect(item.title).toBe('goblin-boss');
    expect(item.detail).toBe('creatures');
  });
});
