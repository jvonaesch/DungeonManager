/**
 * Turns the action resources named in SRD prose into spending buttons (`` `bonus action` ``, `` `reaction` ``,
 * `` `spell: 2` ``, `` `resource: Name` ``), the way `addRollButtons()` turns dice into roll buttons. See
 * docs/ui/Markdown Fields.md#Spending buttons and docs/ui/SRD Import.md#Action resources
 */

/** "a bonus action", "your reaction", "an action": the article keeps "the Attack action" or "no action" plain. */
const TURN_PHRASE = /(?<![\w`])((?:an?|your|its|their|one)\s+)(bonus action|reaction|action)(?![\w`])/gi;

/** "expend a spell slot of 2nd level or higher", "expending a 3rd-level spell slot": the slot's (lowest) level. */
const SLOT_PHRASE =
  /(?<![\w`])((?:expend|expends|expending|spend|spends|spending)\s+(?:a|one)\s+(?:(\d)(?:st|nd|rd|th)[- ]level\s+)?spell slot(?:\s+of\s+(\d)(?:st|nd|rd|th)[- ]level)?)(?![\w`])/gi;

const COUNT_WORDS: Record<string, number> = {
  once: 1,
  one: 1,
  twice: 2,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
};

/** Usage limits of a feature: "once per long rest", "3 times per day", "can't use it again until you finish a rest". */
const LIMIT_PHRASE =
  /(?<![\w`])((?:once|twice|(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+times?)\s+(?:per|each|a|between)\s+(?:day|(?:short|long)(?:\s+or\s+(?:short|long))?\s+rest|rest)|(?:can't|cannot)\s+(?:use|do)\s+(?:it|this\s+\w+)\s+again\s+until\s+(?:you|it|the\s+\w+)\s+(?:finish(?:es)?|take(?:s)?|complete(?:s)?)\s+an?\s+(?:short|long)(?:\s+or\s+(?:short|long))?\s+rest)(?![\w`])/i;

/** "3 charges", "expend 2 charges": the first charge count of an item's prose. */
const CHARGE_PHRASE = /(?<![\w`])(expend(?:s|ing)?\s+(\d+|one|two|three|four|five)\s+charges?)(?![\w`])/gi;

function transformPlain(text: string, resource: string | undefined): string {
  let out = text.replace(TURN_PHRASE, (_, article: string, word: string) => `${article}\`${word.toLowerCase()}\``);
  out = out.replace(SLOT_PHRASE, (found, _phrase, before: string | undefined, after: string | undefined) => {
    const level = Number(before ?? after ?? 1) || 1;
    return `${found} (\`spell: ${level}\`)`;
  });
  if (resource) {
    const name = resource.replace(/[`;]/g, '').trim();
    if (name) {
      out = out.replace(CHARGE_PHRASE, (found, _p, count: string) => {
        const n = /^\d+$/.test(count) ? Number(count) : (COUNT_WORDS[count.toLowerCase()] ?? 1);
        return `${found} (\`resource: ${name}${n > 1 ? `; ${n}` : ''}\`)`;
      });
      // The first usage limit gets the resource button; further mentions of the same limit stay text.
      out = out.replace(LIMIT_PHRASE, (found) => `${found} (\`resource: ${name}\`)`);
    }
  }
  return out;
}

/**
 * `text` with its action resources as spending buttons. `resource` is the sheet resource the text belongs to (a
 * feature's per-day or per-rest uses): usage limits and charges get a `resource:` button for it; without it only the
 * actions of the turn and spell slots are converted. Inline code that already exists is left alone.
 */
export function addUseButtons(text: string, resource?: string): string {
  let limited = false;
  return text
    .split(/(`[^`]*`)/)
    .map((part, i) => {
      if (i % 2) return part;
      // Only the first usage limit of the text is converted.
      const res = limited ? undefined : resource;
      const done = transformPlain(part, res);
      if (res && done.includes(`\`resource: ${res}`)) limited = true;
      return done;
    })
    .join('');
}
