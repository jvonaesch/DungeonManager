import { describe, expect, it } from 'vitest';
import { applyPatch, diffText, MAX_STEPS_PER_FILE, MERGE_WINDOW_MS, UndoHistory } from './history';

/** Lets the current group close (edits in one task share a group). */
const tick = () => new Promise<void>((r) => queueMicrotask(r));

function setup(maxFiles = 20) {
  let time = 0;
  const texts: Record<string, string> = {};
  const history = new UndoHistory(maxFiles, () => time);
  const edit = (path: string, text: string) => {
    history.record(path, texts[path] ?? '', text);
    texts[path] = text;
  };
  const apply = (steps: { path: string; text: string }[]) => steps.forEach((s) => (texts[s.path] = s.text));
  const undo = (...paths: string[]) => apply(history.undo(paths, (p) => texts[p]));
  const redo = (...paths: string[]) => apply(history.redo(paths, (p) => texts[p]));
  const later = (ms = MERGE_WINDOW_MS + 1) => (time += ms);
  return { history, texts, edit, undo, redo, later };
}

describe('text patches', () => {
  it('stores only the changed part and applies it both ways', () => {
    const before = '{"hp": 10, "name": "Aria"}';
    const after = '{"hp": 7, "name": "Aria"}';
    const patch = diffText(before, after);
    expect(patch).toEqual({ at: 7, removed: '10', inserted: '7' });
    expect(applyPatch(after, patch, 'backward')).toBe(before);
    expect(applyPatch(before, patch, 'forward')).toBe(after);
    expect(applyPatch('something else', patch, 'backward')).toBeNull();
  });
});

describe('undo history', () => {
  it('undoes and redoes the steps of a file in order', async () => {
    const { texts, edit, undo, redo, later } = setup();
    texts.a = 'one';
    edit('a', 'two');
    await tick();
    later();
    edit('a', 'three');
    await tick();
    undo('a');
    expect(texts.a).toBe('two');
    undo('a');
    expect(texts.a).toBe('one');
    undo('a');
    expect(texts.a).toBe('one');
    redo('a');
    redo('a');
    expect(texts.a).toBe('three');
  });

  it('drops redo steps once the file is edited again', async () => {
    const { history, texts, edit, undo } = setup();
    texts.a = 'one';
    edit('a', 'two');
    await tick();
    undo('a');
    expect(history.canRedo(['a'])).toBe(true);
    edit('a', 'other');
    expect(history.canRedo(['a'])).toBe(false);
  });

  it('merges quick successive edits like typing into one step', async () => {
    const { texts, edit, undo, later } = setup();
    texts.a = '';
    for (const text of ['A', 'Ar', 'Ari', 'Aria']) {
      edit('a', text);
      await tick();
      later(200);
    }
    undo('a');
    expect(texts.a).toBe('');
  });

  it('undoes edits made in one step to several files together, but only the files in scope', async () => {
    const { texts, edit, undo, redo } = setup();
    texts.init = 'round 1';
    texts.sheet = 'hp 10';
    edit('init', 'round 1, hit');
    edit('sheet', 'hp 3');
    await tick();
    undo('init', 'sheet');
    expect(texts).toEqual({ init: 'round 1', sheet: 'hp 10' });
    redo('sheet');
    expect(texts).toEqual({ init: 'round 1', sheet: 'hp 3' });
  });

  it('keeps histories for a limited number of files, forgetting the least recently edited first', async () => {
    const { history, texts, edit } = setup(2);
    for (const p of ['a', 'b', 'c']) {
      texts[p] = '';
      edit(p, 'x');
      await tick();
    }
    expect(history.paths().sort()).toEqual(['b', 'c']);
  });

  it('caps the steps per file', async () => {
    const { history, texts, edit, undo, later } = setup();
    texts.a = '0';
    for (let i = 1; i <= MAX_STEPS_PER_FILE + 5; i++) {
      edit('a', String(i));
      await tick();
      later();
    }
    for (let i = 0; i < MAX_STEPS_PER_FILE + 5; i++) undo('a');
    expect(texts.a).toBe('5');
    expect(history.canUndo(['a'])).toBe(false);
  });

  it('starts over when the file no longer matches its history', async () => {
    const { history, texts, edit, undo } = setup();
    texts.a = 'one';
    edit('a', 'two');
    await tick();
    texts.a = 'changed outside';
    undo('a');
    expect(texts.a).toBe('changed outside');
    expect(history.canUndo(['a'])).toBe(false);
  });

  it('follows renames and turns off with zero files', async () => {
    const { history, texts, edit } = setup();
    texts.a = '';
    edit('a', 'x');
    history.move('a', 'b');
    expect(history.paths()).toEqual(['b']);
    history.maxFiles = 0;
    edit('b', 'y');
    expect(history.paths()).toEqual([]);
  });
});
