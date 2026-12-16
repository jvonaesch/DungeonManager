import { useState } from 'react';
import { spendText, type UseCode } from './useCode';
import { useSpender } from './useContext';

/** A spending code in rendered markdown: a button inside a stat sheet, bold text elsewhere. */
export function UseButton({ use }: { use: UseCode }) {
  const spend = useSpender();
  const [note, setNote] = useState('');
  if (!spend) return <strong>{spendText(use)}</strong>;
  return (
    <button
      type="button"
      className={`text__use${note ? ' text__use--failed' : ''}`}
      title={note || `Spend ${spendText(use)}`}
      onClick={() => {
        const error = spend(use);
        setNote(error ?? '');
        if (error) window.setTimeout(() => setNote(''), 2500);
      }}
    >
      {spendText(use)}
    </button>
  );
}
