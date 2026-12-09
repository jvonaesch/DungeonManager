import { useEffect, useState } from 'react';

/** A short message (e.g. what a rest restored) that clears itself after a few seconds. */
export function useTimedNote(ms = 5000): [string | null, (note: string) => void] {
  const [note, setNote] = useState<{ text: string; at: number } | null>(null);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), ms);
    return () => clearTimeout(timer);
  }, [note, ms]);
  return [note?.text ?? null, (text) => setNote({ text, at: Date.now() })];
}
