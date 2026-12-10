/**
 * Per-file undo/redo history of document edits. Every change is stored as a small text patch of the
 * file's JSON (where it starts, the text that was removed and the text that was inserted), so undo and
 * redo can apply it backwards or forwards. Histories are kept for a limited number of files; the file
 * edited longest ago is forgotten first.
 * See docs/concepts/Documents.md#Undo and redo
 */

/** One change to a file's text: at `at`, `removed` was replaced by `inserted`. */
export interface TextPatch {
  at: number;
  removed: string;
  inserted: string;
}

export interface HistoryEntry extends TextPatch {
  /** Edits made in the same step (e.g. one click that changes an initiative file and a linked sheet) share a group. */
  group: number;
  /** When the entry was last extended (ms), for merging quick successive edits such as typing. */
  time: number;
  /** What was typed into (e.g. the input element) when the edit came from typing; only such edits merge. */
  typing?: unknown;
}

interface FileHistory {
  undo: HistoryEntry[];
  redo: HistoryEntry[];
  /** Order of the last edit, to forget the least recently edited file first. */
  touched: number;
}

/** Typing into the same field with pauses shorter than this becomes one undo step (typing a word). */
export const MERGE_WINDOW_MS = 1000;
/** Undo steps kept per file. */
export const MAX_STEPS_PER_FILE = 100;
/** Default number of files that keep a history (setting "Undo history"). */
export const DEFAULT_HISTORY_FILES = 20;

/** The smallest patch that turns `before` into `after` (common start and end are left out). */
export function diffText(before: string, after: string): TextPatch {
  let start = 0;
  const max = Math.min(before.length, after.length);
  while (start < max && before[start] === after[start]) start++;
  let end = 0;
  while (end < max - start && before[before.length - 1 - end] === after[after.length - 1 - end]) end++;
  return {
    at: start,
    removed: before.slice(start, before.length - end),
    inserted: after.slice(start, after.length - end),
  };
}

/** Applies a patch forwards (redo) or backwards (undo). Returns null if the text does not match the patch. */
export function applyPatch(text: string, patch: TextPatch, direction: 'forward' | 'backward'): string | null {
  const expected = direction === 'forward' ? patch.removed : patch.inserted;
  const replacement = direction === 'forward' ? patch.inserted : patch.removed;
  if (text.slice(patch.at, patch.at + expected.length) !== expected) return null;
  return text.slice(0, patch.at) + replacement + text.slice(patch.at + expected.length);
}

/** A change to apply to a document for an undo or redo step. */
export interface HistoryStep {
  path: string;
  text: string;
}

export class UndoHistory {
  private files = new Map<string, FileHistory>();
  private counter = 0;
  private openGroup: number | null = null;

  constructor(
    public maxFiles: number = DEFAULT_HISTORY_FILES,
    private now: () => number = () => Date.now(),
  ) {}

  /** Edits recorded before the current task ends share one group (one click can edit several files). */
  private group(): number {
    if (this.openGroup === null) {
      this.openGroup = ++this.counter;
      queueMicrotask(() => (this.openGroup = null));
    }
    return this.openGroup;
  }

  /**
   * Records that `path` changed from `before` to `after`. Clears that file's redo steps. `typing` names the field
   * typed into when the edit came from typing: consecutive typing into the same field merges into one step, every
   * other edit (a button, a shortcut, a drop) is a step of its own, however quickly they follow each other.
   */
  record(path: string, before: string, after: string, typing?: unknown): void {
    if (before === after) return;
    if (this.maxFiles <= 0) return this.clear();
    const group = this.group();
    const time = this.now();
    const file = this.files.get(path) ?? { undo: [], redo: [], touched: 0 };
    file.touched = ++this.counter;
    file.redo = [];
    const last = file.undo[file.undo.length - 1];
    if (
      last &&
      typing != null &&
      last.typing === typing &&
      last.group !== group &&
      time - last.time < MERGE_WINDOW_MS &&
      !this.groupHasOtherFiles(last.group, path)
    ) {
      // Merge into the previous step: patch from the text before that step to the new text.
      const start = applyPatch(before, last, 'backward');
      if (start !== null) {
        file.undo[file.undo.length - 1] = { ...diffText(start, after), group: last.group, time, typing };
        if (start === after) file.undo.pop();
        this.files.set(path, file);
        return;
      }
    }
    file.undo.push({ ...diffText(before, after), group, time, ...(typing != null ? { typing } : {}) });
    if (file.undo.length > MAX_STEPS_PER_FILE) file.undo.shift();
    this.files.set(path, file);
    this.trim();
  }

  private groupHasOtherFiles(group: number, path: string): boolean {
    for (const [p, f] of this.files) if (p !== path && f.undo[f.undo.length - 1]?.group === group) return true;
    return false;
  }

  /** Forgets the least recently edited files beyond `maxFiles`. */
  trim(): void {
    if (this.files.size <= this.maxFiles) return;
    const oldest = [...this.files.entries()].sort((a, b) => a[1].touched - b[1].touched);
    for (const [path] of oldest.slice(0, this.files.size - Math.max(0, this.maxFiles))) this.files.delete(path);
  }

  canUndo(paths: string[]): boolean {
    return paths.some((p) => (this.files.get(p)?.undo.length ?? 0) > 0);
  }

  canRedo(paths: string[]): boolean {
    return paths.some((p) => (this.files.get(p)?.redo.length ?? 0) > 0);
  }

  /**
   * Undoes the most recent step among `paths`, including the same step's edits to the other given files.
   * `textOf` returns a file's current text (undefined when it is not loaded). Returns the new texts to apply.
   */
  undo(paths: string[], textOf: (path: string) => string | undefined): HistoryStep[] {
    return this.step(paths, textOf, 'undo');
  }

  /** Redoes the most recently undone step among `paths`. */
  redo(paths: string[], textOf: (path: string) => string | undefined): HistoryStep[] {
    return this.step(paths, textOf, 'redo');
  }

  private step(paths: string[], textOf: (path: string) => string | undefined, kind: 'undo' | 'redo'): HistoryStep[] {
    const from = kind === 'undo' ? 'undo' : 'redo';
    const to = kind === 'undo' ? 'redo' : 'undo';
    const candidates = [...new Set(paths)].filter((p) => this.files.get(p)?.[from].length);
    // Undo the newest group; redo the group that was undone last (the newest group on the redo stacks too).
    const group = Math.max(-1, ...candidates.map((p) => this.files.get(p)![from].at(-1)!.group));
    const steps: HistoryStep[] = [];
    for (const path of candidates) {
      const file = this.files.get(path)!;
      const entry = file[from].at(-1)!;
      if (entry.group !== group) continue;
      const current = textOf(path);
      const next = current === undefined ? null : applyPatch(current, entry, kind === 'undo' ? 'backward' : 'forward');
      if (next === null) {
        // The file changed in a way the history does not know about (e.g. outside the app): start over.
        this.files.delete(path);
        continue;
      }
      file[from].pop();
      file[to].push({ ...entry, time: 0 });
      file.touched = ++this.counter;
      steps.push({ path, text: next });
    }
    return steps;
  }

  /** Forgets a file's history (deleted, or replaced by a version from outside the app). */
  forget(path: string): void {
    this.files.delete(path);
  }

  /** Keeps a file's history under its new path after a rename or move. */
  move(from: string, to: string): void {
    const file = this.files.get(from);
    if (!file) return;
    this.files.delete(from);
    this.files.set(to, file);
  }

  /** Paths that currently have a history. */
  paths(): string[] {
    return [...this.files.keys()];
  }

  clear(): void {
    this.files.clear();
  }
}
