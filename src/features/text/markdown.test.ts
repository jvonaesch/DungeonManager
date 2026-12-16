import { describe, expect, it } from 'vitest';
import {
  calloutFamily,
  calloutOf,
  headingsOf,
  inlineText,
  parseInline,
  parseMarkdown,
  slugify,
  type Block,
} from './markdown';

describe('parseMarkdown', () => {
  it('reads headings with unique anchors, paragraphs with line breaks and rules', () => {
    const blocks = parseMarkdown('# Title\n\nFirst line\nsecond line\n\n---\n\n## Title');
    expect(blocks.map((b) => b.type)).toEqual(['heading', 'paragraph', 'rule', 'heading']);
    expect(headingsOf(blocks).map((h) => h.id)).toEqual(['title', 'title-1']);
    const paragraph = blocks[1];
    expect(paragraph.type === 'paragraph' && paragraph.children.map((c) => c.type)).toEqual(['text', 'break', 'text']);
  });

  it('skips front matter', () => {
    expect(parseMarkdown('---\ntags: [a]\n---\n# Note')).toHaveLength(1);
  });

  it('reads code blocks without touching their content', () => {
    const [block] = parseMarkdown('```ts\nconst a = **1**;\n```');
    expect(block).toEqual({ type: 'code', lang: 'ts', text: 'const a = **1**;' });
  });

  it('reads nested, numbered and task lists', () => {
    const [list] = parseMarkdown('- one\n  - inner\n- [x] done\n- [ ] todo');
    expect(list.type).toBe('list');
    if (list.type !== 'list') return;
    expect(list.items.map((i) => i.checked)).toEqual([null, true, false]);
    expect(list.items[0].children.map((c) => c.type)).toEqual(['paragraph', 'list']);
    const [ordered] = parseMarkdown('3. a\n4. b');
    expect(ordered).toMatchObject({ type: 'list', ordered: true, start: 3 });
  });

  it('reads quotes and tables', () => {
    expect(parseMarkdown('> quoted\n> text')[0].type).toBe('quote');
    const [table] = parseMarkdown('| A | B |\n| :-- | --: |\n| 1 | 2 |\n| 3 | 4 |');
    expect(table).toMatchObject({ type: 'table', align: ['left', 'right'] });
    expect(table.type === 'table' && table.rows).toHaveLength(2);
  });

  it('shows raw HTML as text', () => {
    const [p] = parseMarkdown('<script>alert(1)</script> <img src=x onerror=alert(1)>');
    expect(p.type === 'paragraph' && inlineText(p.children)).toBe(
      '<script>alert(1)</script> <img src=x onerror=alert(1)>',
    );
  });
});

describe('parseInline', () => {
  it('reads emphasis, code and highlights', () => {
    expect(parseInline('**b** *i* _j_ ~~s~~ ==m== `c`').map((n) => n.type)).toEqual([
      'bold',
      'text',
      'italic',
      'text',
      'italic',
      'text',
      'strike',
      'text',
      'mark',
      'text',
      'code',
    ]);
    expect(parseInline('2 * 3 * 4')).toEqual([{ type: 'text', text: '2 * 3 * 4' }]);
    expect(parseInline('snake_case_name')).toEqual([{ type: 'text', text: 'snake_case_name' }]);
  });

  it('reads wikilinks with alias and heading, and embeds', () => {
    expect(parseInline('[[Goblin]]')).toEqual([{ type: 'wikilink', target: 'Goblin', heading: '', alias: '' }]);
    expect(parseInline('[[Goblin#Tactics|the goblin]]')).toEqual([
      { type: 'wikilink', target: 'Goblin', heading: 'Tactics', alias: 'the goblin' },
    ]);
    expect(parseInline('[[#Here]]')).toEqual([{ type: 'wikilink', target: '', heading: 'Here', alias: '' }]);
    expect(parseInline('![[map.png]]')).toEqual([{ type: 'embed', target: 'map.png' }]);
  });

  it('reads links and images, with spaces in <> paths', () => {
    expect(parseInline('[a *b*](notes/x.md)')[0]).toMatchObject({ type: 'link', href: 'notes/x.md' });
    expect(parseInline('[a](<my notes/x.md>)')[0]).toMatchObject({ type: 'link', href: 'my notes/x.md' });
    expect(parseInline('![alt](pic.png "t")')[0]).toEqual({ type: 'image', alt: 'alt', src: 'pic.png' });
    expect(parseInline('see https://example.com/a.')[1]).toMatchObject({ type: 'link', href: 'https://example.com/a' });
  });

  it('keeps escaped characters', () => {
    expect(parseInline('\\*no\\*')).toEqual([{ type: 'text', text: '*no*' }]);
  });
});

describe('slugify', () => {
  it('lowercases and joins words', () => {
    expect(slugify('Goblin Tactics, Part 2!')).toBe('goblin-tactics-part-2');
  });
});

describe('calloutOf', () => {
  const quote = (text: string) => parseMarkdown(text)[0] as Extract<Block, { type: 'quote' }>;

  it('reads type, title and body of a callout', () => {
    const c = calloutOf(quote('> [!warning] Careful now\n> second **line**\n>\n> next'))!;
    expect(c.type).toBe('warning');
    expect(c.family).toBe('warning');
    expect(inlineText(c.title)).toBe('Careful now');
    expect(c.body).toHaveLength(2);
  });

  it('reads the fold marker', () => {
    expect(calloutOf(quote('> [!note]- T\n> b'))?.fold).toBe('-');
    expect(calloutOf(quote('> [!note]+ T\n> b'))?.fold).toBe('+');
    expect(calloutOf(quote('> [!note] T\n> b'))?.fold).toBe('');
  });

  it('has an empty title when the line has none, and knows no ordinary quotes', () => {
    expect(calloutOf(quote('> [!NOTE]\n> text'))?.title).toEqual([]);
    expect(calloutOf(quote('> [!NOTE]\n> text'))?.label).toBe('Note');
    expect(calloutOf(quote('> just a quote'))).toBeNull();
    expect(calloutFamily('unknown')).toBe('note');
  });
});

describe('dice rolls', () => {
  it('turns `dice: …` code into a roll and leaves other code alone', () => {
    const nodes = parseInline('Attack `dice: 1d20+5 | Longbow` or `1d20`');
    expect(nodes[1]).toMatchObject({ type: 'roll', notation: '1d20+5', label: 'Longbow' });
    expect(nodes[3]).toEqual({ type: 'code', text: '1d20' });
  });

  it('keeps code with unreadable notation as code', () => {
    expect(parseInline('`dice: nope`')).toEqual([{ type: 'code', text: 'dice: nope' }]);
  });
});

describe('task toggling', () => {
  it('numbers tasks in document order and toggles the line', async () => {
    const { parseMarkdown, toggleTask } = await import('./markdown');
    const text =
      '---\ntitle: x\n---\n- [ ] one\n  - [x] nested\n```\n- [ ] in code\n```\n> - [ ] quoted\n1. [ ] numbered';
    const tasks: number[] = [];
    const walk = (blocks: ReturnType<typeof parseMarkdown>) => {
      for (const b of blocks) {
        if (b.type === 'list')
          for (const item of b.items) {
            if (item.task !== undefined) tasks.push(item.task);
            walk(item.children);
          }
        if (b.type === 'quote') walk(b.children);
      }
    };
    walk(parseMarkdown(text));
    expect(tasks).toEqual([0, 1, 2, 3]);
    expect(toggleTask(text, 0)).toContain('- [x] one');
    expect(toggleTask(text, 1)).toContain('  - [ ] nested');
    expect(toggleTask(text, 2)).toContain('> - [x] quoted');
    expect(toggleTask(text, 3)).toContain('1. [x] numbered');
    expect(toggleTask(text, 2)).toContain('- [ ] in code');
    expect(toggleTask(text, 4)).toBeNull();
  });
});

describe('flattenInline', () => {
  it('keeps formatting and turns links, dice and pictures into their text', async () => {
    const { flattenInline, parseInline, inlineText } = await import('./markdown');
    const nodes = flattenInline(parseInline('**bold [link](a.md)** and [[Goblin|the goblin]] `dice: 1d6 | Hit`'));
    expect(nodes[0]).toMatchObject({ type: 'bold' });
    expect(nodes.some((n) => n.type === 'link' || n.type === 'wikilink' || n.type === 'roll')).toBe(false);
    expect(inlineText(nodes)).toBe('bold link and the goblin Hit');
  });
});
