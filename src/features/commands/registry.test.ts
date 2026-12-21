import { afterEach, describe, expect, it, vi } from 'vitest';
import { listCommands, registerCommand, unregisterCommand, unregisterCommandsOf } from './registry';
import * as host from '../../extensions/external/hostApi';

afterEach(() => {
  for (const c of listCommands()) unregisterCommand(c.id);
});

describe('command registry', () => {
  it('registers, replaces and removes commands', () => {
    const off = registerCommand({ id: 'a.one', title: 'One', run: () => {} });
    registerCommand({ id: 'a.one', title: 'One again', run: () => {} });
    expect(listCommands().map((c) => c.title)).toEqual(['One again']);
    off();
    expect(listCommands()).toEqual([]);
    expect(unregisterCommand('a.one')).toBe(false);
  });

  it('lists only commands whose condition holds', () => {
    registerCommand({ id: 'x.no', title: 'No', when: () => false, run: () => {} });
    registerCommand({
      id: 'x.boom',
      title: 'Boom',
      when: () => {
        throw new Error('x');
      },
      run: () => {},
    });
    registerCommand({ id: 'x.yes', title: 'Yes', when: () => true, run: () => {} });
    expect(listCommands().map((c) => c.id)).toEqual(['x.yes']);
  });

  it('removes the commands of an extension by prefix', () => {
    registerCommand({ id: 'ext.a', title: 'A', run: () => {} });
    registerCommand({ id: 'extra.b', title: 'B', run: () => {} });
    unregisterCommandsOf('ext');
    expect(listCommands().map((c) => c.id)).toEqual(['extra.b']);
  });

  it('is part of the host API for extensions', () => {
    const run = vi.fn();
    host.registerCommand({ id: 'h.cmd', title: 'Hosted', run });
    expect(listCommands().map((c) => c.id)).toContain('h.cmd');
  });
});
