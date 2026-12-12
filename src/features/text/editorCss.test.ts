import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** CodeMirror measures a line's height without its margin, so a margin on a line or block widget shifts every click and arrow key below it. */
describe('editor CSS', () => {
  it('uses no vertical margin on editor lines or block widgets', () => {
    const css = readFileSync('src/styles/text.css', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, selector]) =>
      /\.cm-md-(h\d?|hr|table-widget)\b|\.cm-line|\.cm-content \.embed/.test(selector),
    );
    expect(rules.length).toBeGreaterThan(3);
    for (const [, selector, body] of rules)
      expect(body, selector.trim()).not.toMatch(/(^|[\s;])margin(-top|-bottom|-block)?\s*:/);
  });
});
