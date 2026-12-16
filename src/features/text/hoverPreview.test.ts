import { describe, expect, it } from 'vitest';
import { previewAttributes, previewOf, previewPosition } from './hoverPreview';

describe('previewAttributes', () => {
  it('describes notes, data files and library entries', () => {
    expect(previewAttributes({ file: 'a/Note.md', heading: 'H' })).toEqual({
      'data-preview-file': 'a/Note.md',
      'data-preview-heading': 'H',
    });
    expect(previewAttributes({ file: 'goblin.json' })['data-preview-file']).toBe('goblin.json');
    expect(previewAttributes({ library: 'library:spell/Fireball' })).toEqual({
      'data-preview-library': 'library:spell/Fireball',
    });
  });
  it('has no preview for pictures, other files or nothing', () => {
    expect(previewAttributes({ file: 'map.png' })).toEqual({});
    expect(previewAttributes({ file: 'notes.txt' })).toEqual({});
    expect(previewAttributes(null)).toEqual({});
  });
});

describe('previewOf', () => {
  it('reads the attributes of the link or of a parent', () => {
    document.body.innerHTML = '<a data-preview-file="x.md" data-preview-heading="H"><b id="in">x</b></a>';
    expect(previewOf(document.getElementById('in'))).toEqual({ file: 'x.md', heading: 'H' });
    document.body.innerHTML = '<span data-preview-library="library:spell/A">a</span>';
    expect(previewOf(document.body.firstElementChild)).toEqual({ library: 'library:spell/A' });
    expect(previewOf(document.body)).toBeNull();
  });
});

describe('previewPosition', () => {
  const view = { width: 1000, height: 700 };
  const size = { width: 300, height: 200 };
  it('sits right and below the pointer', () => {
    expect(previewPosition({ x: 100, y: 100 }, size, view)).toEqual({ left: 114, top: 120 });
  });
  it('flips to the other side near the edges', () => {
    const p = previewPosition({ x: 900, y: 650 }, size, view);
    expect(p.left).toBeLessThan(900);
    expect(p.top).toBeLessThan(650);
  });
});
