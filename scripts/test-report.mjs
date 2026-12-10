// Turns a Vitest JSON report into a summary of which features broke, grouped by area of the app.
// Used by the Voluntary tests workflow (.github/workflows/voluntary-tests.yml), see docs/setup/Tooling.md#Test suites
//   node scripts/test-report.mjs test-results/voluntary.json
// Writes Markdown to $GITHUB_STEP_SUMMARY when set (the run's summary page), otherwise to the console.
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Readable names for the folders that hold tests. Folders not listed here show their path. */
export const AREA_NAMES = {
  'src/features/campaign': 'Campaign folders & file tree',
  'src/features/dice': 'Dice Roller',
  'src/features/documents': 'Documents, saving & undo',
  'src/features/initiative': 'Initiative',
  'src/features/library': 'Library',
  'src/features/party': 'Party',
  'src/features/settings': 'Settings',
  'src/features/srd': 'SRD import',
  'src/features/stat-sheet': 'Stat Sheet',
  'src/features/workspace': 'Tiles & tabs',
  'src/app/dialogs': 'Dialogs',
  'src/app/layout': 'Window layout',
  'src/app/pwa': 'Offline app & updates',
  'src/types': 'Data file formats',
  desktop: 'Desktop app',
  scripts: 'Build & release scripts',
};

/** The area folder of a test file: src/features/<x>, src/app/<x>, or the first folder. */
export function areaOf(file) {
  const parts = file.replace(/\\/g, '/').split('/');
  const src = parts.indexOf('src');
  if (src >= 0 && (parts[src + 1] === 'features' || parts[src + 1] === 'app') && parts.length > src + 3) {
    return parts.slice(src, src + 3).join('/');
  }
  if (src >= 0) return parts.slice(src, src + 2).join('/');
  return parts.length > 1 ? parts[0] : '(root)';
}

/** The suite a test file belongs to (see the test projects in vite.config.ts). */
export function suiteOf(file) {
  return file.endsWith('.tsx') ? 'voluntary' : 'mandatory';
}

function relative(file, root) {
  const normal = file.replace(/\\/g, '/');
  const base = root.replace(/\\/g, '/').replace(/\/?$/, '/');
  return normal.startsWith(base) ? normal.slice(base.length) : normal;
}

function firstLine(text) {
  const line = (text ?? '').split('\n').find((l) => l.trim() !== '') ?? '';
  // Strip terminal colour codes and keep the line short.
  // eslint-disable-next-line no-control-regex
  const clean = line.replace(/\u001b\[[0-9;]*m/g, '').trim();
  return clean.length > 160 ? `${clean.slice(0, 157)}…` : clean;
}

/**
 * Groups a Vitest JSON report (`--reporter=json`) by area.
 * @returns {{ total: number, failed: number, areas: { area: string, name: string, total: number, failed: number,
 *   failures: { file: string, suite: string, test: string, message: string }[] }[] }}
 */
export function summarize(report, root = '') {
  const areas = new Map();
  for (const fileResult of report.testResults ?? []) {
    const file = relative(fileResult.name, root);
    const area = areaOf(file);
    if (!areas.has(area)) {
      areas.set(area, { area, name: AREA_NAMES[area] ?? area, total: 0, failed: 0, failures: [] });
    }
    const entry = areas.get(area);
    const tests = fileResult.assertionResults ?? [];
    for (const test of tests) {
      entry.total += 1;
      if (test.status === 'failed') {
        entry.failed += 1;
        entry.failures.push({
          file,
          suite: suiteOf(file),
          test: [...(test.ancestorTitles ?? []), test.title].join(' › '),
          message: firstLine((test.failureMessages ?? [])[0]),
        });
      }
    }
    // A file that fails to load (syntax error, missing import) has no test results, only a message.
    if (fileResult.status === 'failed' && !tests.some((t) => t.status === 'failed')) {
      entry.total += 1;
      entry.failed += 1;
      entry.failures.push({
        file,
        suite: suiteOf(file),
        test: '(the test file did not run)',
        message: firstLine(fileResult.message),
      });
    }
  }
  const list = [...areas.values()].sort((a, b) => b.failed - a.failed || a.name.localeCompare(b.name));
  return {
    total: list.reduce((sum, a) => sum + a.total, 0),
    failed: list.reduce((sum, a) => sum + a.failed, 0),
    areas: list,
  };
}

/** Markdown for the run's summary page. */
export function toMarkdown(summary) {
  const lines = [];
  if (summary.failed === 0) {
    lines.push(`## Voluntary tests: all ${summary.total} tests passed`, '');
  } else {
    const broken = summary.areas.filter((a) => a.failed > 0).map((a) => a.name);
    lines.push(`## Voluntary tests: ${summary.failed} of ${summary.total} tests failed`, '');
    lines.push(`**Broken:** ${broken.join(', ')}`, '');
  }
  lines.push('| Area | Tests | Failed |', '| --- | ---: | ---: |');
  for (const a of summary.areas) {
    lines.push(`| ${a.failed > 0 ? '❌' : '✅'} ${a.name} | ${a.total} | ${a.failed} |`);
  }
  for (const a of summary.areas.filter((x) => x.failed > 0)) {
    lines.push('', `### ${a.name}`, '');
    for (const f of a.failures) {
      const where = f.suite === 'mandatory' ? ' (mandatory suite)' : '';
      lines.push(`- \`${f.file}\`${where}: ${f.test}${f.message ? `  \n  ${f.message}` : ''}`);
    }
  }
  return `${lines.join('\n')}\n`;
}

// Command line: node scripts/test-report.mjs <vitest json report>
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const input = process.argv[2] ?? 'test-results/voluntary.json';
  if (!existsSync(input)) {
    console.error(`No test report at ${input}: the tests did not run (see the step before).`);
    process.exit(1);
  }
  const markdown = toMarkdown(summarize(JSON.parse(readFileSync(input, 'utf8')), process.cwd()));
  if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, markdown);
  console.log(markdown);
}
