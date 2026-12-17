import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useRowReorder } from './useRowReorder';

const TYPE = 'application/x-test-thing';

function List({ take }: { take: (type: string, text: string, at: number) => void }) {
  const drag = useRowReorder(2, () => {}, undefined, { types: [TYPE], take });
  return (
    <ul>
      {['a', 'b'].map((name, i) => (
        <li key={name} data-testid={name} className={drag.rowClass(i)} {...drag.rowProps(i)}>
          {name}
        </li>
      ))}
    </ul>
  );
}

/** jsdom's drag events ignore `clientY`, so it is set on the event. */
const drag = (row: HTMLElement, name: 'dragOver' | 'drop', clientY: number) => {
  const event = createEvent[name](row, { dataTransfer: data });
  Object.defineProperty(event, 'clientY', { value: clientY });
  fireEvent(row, event);
};

const data = { types: [TYPE], getData: () => 'payload', dropEffect: '' };

describe('useRowReorder external drops', () => {
  it('show a line and insert before or after the row by the pointer position', () => {
    const take = vi.fn();
    render(<List take={take} />);
    const row = screen.getByTestId('b');
    row.getBoundingClientRect = () => ({ top: 100, height: 20 }) as DOMRect;
    drag(row, 'dragOver', 102);
    expect(row.className).toContain('row--drop-before');
    drag(row, 'dragOver', 118);
    expect(row.className).toContain('row--drop-after');
    drag(row, 'drop', 102);
    expect(take).toHaveBeenCalledWith(TYPE, 'payload', 1);
    expect(row.className).not.toContain('row--drop');
    drag(row, 'drop', 118);
    expect(take).toHaveBeenLastCalledWith(TYPE, 'payload', 2);
  });

  it('tell the section around that the drag left, so its outline goes', () => {
    const left = vi.fn();
    render(
      <div className="card" onDragLeave={left}>
        <List take={() => {}} />
      </div>,
    );
    const row = screen.getByTestId('a');
    row.getBoundingClientRect = () => ({ top: 0, height: 20 }) as DOMRect;
    drag(row, 'drop', 5);
    expect(left).toHaveBeenCalled();
  });

  it('ignore drags of another type', () => {
    const take = vi.fn();
    render(<List take={take} />);
    fireEvent.drop(screen.getByTestId('a'), { dataTransfer: { ...data, types: ['text/plain'] } });
    expect(take).not.toHaveBeenCalled();
  });
});
