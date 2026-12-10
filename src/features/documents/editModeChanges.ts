/**
 * Tells whether a change to a stat sheet or initiative file could only have been made in edit mode, so
 * undo and redo can switch the tab to edit mode for it and leave it in view mode for live play values.
 * Mirrors the Edit/View tables in docs/ui/Stat Sheet View.md#Modes and docs/ui/Initiative View.md#Modes.
 * See docs/concepts/Documents.md#Undo and redo
 */

interface ChangedPath {
  path: string[];
  /** An array at `path` got longer or shorter (items added or removed). */
  lengthChanged?: boolean;
}

/** Paths (and everything below them) that view mode can change. `*` matches any key or index. */
const viewEditable: Record<string, string[][]> = {
  statSheet: [
    ['hitPoints', 'current'],
    ['hitPoints', 'temp'],
    ['xp'],
    ['statusEffects'],
    ['effectRounds'],
    ['concentration'],
    ['deathSaves'],
    ['inspiration'],
    ['currency'],
    ['equipment', '*', 'quantity'],
    ['spellcasting', 'slots', '*', 'used'],
    ['resources', '*', 'used'],
  ],
  initiative: [
    ['round'],
    ['currentTurn'],
    ['participants', '*', 'initiative'],
    ['participants', '*', 'hp', 'current'],
    ['participants', '*', 'hp', 'temp'],
    ['participants', '*', 'statusEffects'],
    ['participants', '*', 'concentration'],
    ['participants', '*', 'deathSaves'],
    ['participants', '*', 'effectRounds'],
  ],
};

/** Arrays whose items view mode can add or remove. */
const viewAddRemove: Record<string, string[][]> = {
  statSheet: [],
  initiative: [['participants']],
};

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null;

/** Paths of the values that differ between two JSON values. */
export function changedPaths(a: unknown, b: unknown, path: string[] = []): ChangedPath[] {
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return [{ path, lengthChanged: true }];
    return a.flatMap((item, i) => changedPaths(item, b[i], [...path, String(i)]));
  }
  if (isObject(a) && isObject(b) && !Array.isArray(a) && !Array.isArray(b)) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    return [...keys].flatMap((k) => changedPaths(a[k], b[k], [...path, k]));
  }
  return Object.is(a, b) ? [] : [{ path }];
}

const startsWith = (path: string[], prefix: string[]) =>
  prefix.length <= path.length && prefix.every((seg, i) => seg === '*' || seg === path[i]);
const equals = (path: string[], other: string[]) => path.length === other.length && startsWith(path, other);

/** Sorting participants (view mode) only changes their order: line `after` up with `before` by id. */
function alignParticipants(before: unknown, after: unknown): unknown {
  if (!isObject(before) || !isObject(after)) return after;
  const a = before.participants;
  const b = after.participants;
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return after;
  const id = (p: unknown) => (isObject(p) ? p.id : undefined);
  const byId = new Map(b.map((p) => [id(p), p]));
  if (byId.size !== b.length || a.some((p) => !byId.has(id(p)))) return after;
  return { ...after, participants: a.map((p) => byId.get(id(p))) };
}

/**
 * True when going from `before` to `after` changes something that is locked in view mode
 * (e.g. max HP, names, abilities). Files without their own view never need edit mode.
 */
export function needsEditMode(type: string | null, before: unknown, after: unknown): boolean {
  if (!type || !viewEditable[type]) return false;
  if (type === 'initiative') after = alignParticipants(before, after);
  return changedPaths(before, after).some(
    ({ path, lengthChanged }) =>
      !viewEditable[type].some((prefix) => startsWith(path, prefix)) &&
      !(lengthChanged && viewAddRemove[type].some((p) => equals(path, p))),
  );
}
