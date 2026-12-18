import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach, beforeAll, expect } from 'vitest';

// Testing Library only cleans up automatically when test globals are enabled; we import them explicitly instead.
afterEach(() => cleanup());

// jsdom lacks ResizeObserver, which the tile layout (dockview) needs.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// The built-in game systems and extensions (D&D 5e, Draw Steel), as main.tsx registers them, for the component tests
// (`*.test.tsx`). Loaded in a hook, after the test file was collected: a static import here would load the stores
// before the test file's `vi.mock` applies. Logic tests skip it (their stores fall back to D&D 5e); one that needs the
// registry imports `src/extensions` itself.
beforeAll(async () => {
  if (expect.getState().testPath?.endsWith('.test.tsx')) await import('../extensions');
});
