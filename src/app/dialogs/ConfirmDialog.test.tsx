import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeAll, describe, expect, it } from 'vitest';
import { ConfirmDialog } from './ConfirmDialog';
import { confirm } from './confirmStore';

describe('ConfirmDialog', () => {
  beforeAll(() => {
    // jsdom lacks showModal(); like a browser, focus the first button so the test sees the override.
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.open = true;
      this.querySelector('button')?.focus();
    };
  });

  it('focuses the confirm button, so Enter confirms a deletion', async () => {
    render(<ConfirmDialog />);
    let answer: Promise<boolean> = Promise.resolve(false);
    act(() => {
      answer = confirm({ title: 'Delete file?', message: 'Gone for good.', confirmLabel: 'Delete', danger: true });
    });
    expect(screen.getByRole('button', { name: 'Delete', hidden: true })).toHaveFocus();
    // Enter on a focused submit button submits its form.
    fireEvent.submit(document.activeElement as HTMLButtonElement);
    await expect(answer).resolves.toBe(true);
  });

  it('takes the focus back when the window regains it, e.g. after a file picker', () => {
    render(
      <>
        <button type="button">Import extension…</button>
        <ConfirmDialog />
      </>,
    );
    act(() => {
      void confirm({ title: 'Import Draw Steel?', message: 'Only trusted sources.', confirmLabel: 'Import' });
    });
    // The browser restores the focus to the button that opened the file picker.
    screen.getByRole('button', { name: 'Import extension…' }).focus();
    fireEvent.focus(window);
    expect(screen.getByRole('button', { name: 'Import', hidden: true })).toHaveFocus();
    act(() => fireEvent.click(screen.getByRole('button', { name: 'Cancel', hidden: true })));
  });

  it('answers no on Cancel', async () => {
    render(<ConfirmDialog />);
    let answer: Promise<boolean> = Promise.resolve(true);
    act(() => {
      answer = confirm({ title: 'Delete file?', message: 'Gone for good.', confirmLabel: 'Delete', danger: true });
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel', hidden: true }));
    await expect(answer).resolves.toBe(false);
  });
});
