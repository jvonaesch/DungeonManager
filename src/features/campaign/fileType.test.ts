import { describe, expect, it } from 'vitest';
import { fileTypeIcon, fileTypeLabel } from './fileType';

describe('fileType', () => {
  it('picks the icon and the name of a data file type, and a plain file for anything else', () => {
    expect(fileTypeIcon('statSheet')).toBe('user');
    expect(fileTypeIcon('initiative')).toBe('sword');
    expect(fileTypeIcon('party')).toBe('users');
    expect(fileTypeIcon('tables')).toBe('table');
    expect(fileTypeIcon('item')).toBe('chest');
    expect(fileTypeIcon(null)).toBe('file');
    expect(fileTypeIcon(undefined)).toBe('file');
    expect(fileTypeLabel('statSheet')).toBe('Stat Sheet');
    expect(fileTypeLabel(null)).toBe('File');
  });
});
