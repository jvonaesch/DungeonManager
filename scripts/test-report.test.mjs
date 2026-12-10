import { describe, expect, it } from 'vitest';
import { areaOf, suiteOf, summarize, toMarkdown } from './test-report.mjs';

const root = '/repo';
const report = {
  testResults: [
    {
      name: '/repo/src/features/dice/dice.test.ts',
      status: 'passed',
      assertionResults: [
        { ancestorTitles: ['roll'], title: 'stays in range', status: 'passed' },
        { ancestorTitles: ['roll'], title: 'sums dice', status: 'passed' },
      ],
    },
    {
      name: '/repo/src/features/initiative/InitiativeView.test.tsx',
      status: 'failed',
      assertionResults: [
        { ancestorTitles: ['InitiativeView'], title: 'renders rows', status: 'passed' },
        {
          ancestorTitles: ['InitiativeView', 'damage'],
          title: 'lowers HP',
          status: 'failed',
          failureMessages: ['\u001b[31mAssertionError: expected 5 to be 3\u001b[39m\n    at stack'],
        },
      ],
    },
    {
      name: '/repo/src/features/party/partyFiles.test.ts',
      status: 'failed',
      message: 'Failed to load url ./missing',
      assertionResults: [],
    },
  ],
};

describe('areaOf', () => {
  it('groups by feature or app folder', () => {
    expect(areaOf('src/features/stat-sheet/rest.test.ts')).toBe('src/features/stat-sheet');
    expect(areaOf('src/app/pwa/pwa.test.tsx')).toBe('src/app/pwa');
    expect(areaOf('src/types/dataFile.test.ts')).toBe('src/types');
    expect(areaOf('desktop/updateCore.test.mjs')).toBe('desktop');
    expect(areaOf('scripts\\iconFormats.test.mjs')).toBe('scripts');
  });
});

describe('suiteOf', () => {
  it('puts component tests in the voluntary suite', () => {
    expect(suiteOf('src/features/dice/DiceRoller.test.tsx')).toBe('voluntary');
    expect(suiteOf('src/features/dice/dice.test.ts')).toBe('mandatory');
    expect(suiteOf('desktop/updateCore.test.mjs')).toBe('mandatory');
  });
});

describe('summarize', () => {
  it('counts tests and failures per area, broken areas first', () => {
    const summary = summarize(report, root);
    expect(summary.total).toBe(5);
    expect(summary.failed).toBe(2);
    expect(summary.areas.map((a) => a.name)).toEqual(['Initiative', 'Party', 'Dice Roller']);
    expect(summary.areas[0].failures[0]).toEqual({
      file: 'src/features/initiative/InitiativeView.test.tsx',
      suite: 'voluntary',
      test: 'InitiativeView › damage › lowers HP',
      message: 'AssertionError: expected 5 to be 3',
    });
  });

  it('reports a test file that did not load', () => {
    const party = summarize(report, root).areas.find((a) => a.name === 'Party');
    expect(party?.failures[0].test).toBe('(the test file did not run)');
    expect(party?.failures[0].message).toBe('Failed to load url ./missing');
  });
});

describe('toMarkdown', () => {
  it('names the broken features and lists the failing tests', () => {
    const md = toMarkdown(summarize(report, root));
    expect(md).toContain('## Voluntary tests: 2 of 5 tests failed');
    expect(md).toContain('**Broken:** Initiative, Party');
    expect(md).toContain('| ✅ Dice Roller | 2 | 0 |');
    expect(md).toContain('### Initiative');
    expect(md).toContain('(mandatory suite)');
  });

  it('says so when everything passed', () => {
    const md = toMarkdown(summarize({ testResults: [report.testResults[0]] }, root));
    expect(md).toContain('## Voluntary tests: all 2 tests passed');
    expect(md).not.toContain('###');
  });
});
