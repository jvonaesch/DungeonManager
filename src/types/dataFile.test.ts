import { describe, expect, it } from 'vitest';
import { exampleFiles } from '../features/campaign/example';
import { newDataFile, parseDataFile, serializeDataFile } from './dataFile';

describe('parseDataFile', () => {
  it('accepts every file of the example campaign', () => {
    const entries = Object.entries(exampleFiles);
    expect(entries.length).toBeGreaterThan(0);
    for (const [path, text] of entries) expect(parseDataFile(text).status, path).toBe('valid');
  });

  it('accepts newly created files', () => {
    expect(parseDataFile(serializeDataFile(newDataFile('statSheet', 'New'))).status).toBe('valid');
    expect(parseDataFile(serializeDataFile(newDataFile('initiative', 'Fight'))).status).toBe('valid');
    expect(parseDataFile(serializeDataFile(newDataFile('party', 'Heroes'))).status).toBe('valid');
    const tables = parseDataFile(serializeDataFile(newDataFile('tables', 'Loot')));
    expect(tables.status === 'valid' && tables.type).toBe('tables');
  });

  it('keeps unknown fields so other tools do not lose data', () => {
    const data = { ...newDataFile('initiative', 'Fight'), customField: 42 };
    const parsed = parseDataFile(JSON.stringify(data));
    expect(parsed.status === 'valid' && (parsed.data as Record<string, unknown>).customField).toBe(42);
  });

  it('reports broken JSON, unknown types and schema problems', () => {
    expect(parseDataFile('{').status).toBe('invalid');
    expect(parseDataFile('{"type":"spell"}').status).toBe('unknown');
    const wrong = parseDataFile(JSON.stringify({ ...newDataFile('statSheet', 'X'), xp: 'lots' }));
    expect(wrong.status).toBe('invalid');
    expect(wrong.status === 'invalid' && wrong.errors.join()).toContain('xp');
  });
});
