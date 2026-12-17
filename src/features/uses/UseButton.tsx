import { useState } from 'react';
import { spendText, type UseCode } from './useCode';
import { useSpender } from './useContext';

/** A spending code in rendered markdown: a button inside a stat sheet, bold text elsewhere. */
export function UseButton({ use, text }: { use: UseCode; text?: string }) {
  const api = useSpender();
  const [note, setNote] = useState('');
  if (!api) return <strong>{text ?? spendText(use)}</strong>;
  const spent = api.spent(use);
  const unavailable = api.unavailable?.(use);
  return (
    <button
      type="button"
      className={`text__use${spent ? ' text__use--spent' : ''}${note ? ' text__use--failed' : ''}`}
      disabled={!!unavailable}
      title={unavailable || note || (spent ? `${spendText(use)} is used up` : `Spend ${spendText(use)}`)}
      onClick={() => {
        const error = api.spend(use);
        setNote(error ?? '');
        if (error) window.setTimeout(() => setNote(''), 2500);
      }}
    >
      {text ?? spendText(use)}
    </button>
  );
}
