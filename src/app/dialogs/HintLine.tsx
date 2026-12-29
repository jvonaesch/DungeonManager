import type { ReactNode } from 'react';
import { Reveal } from './Reveal';

/**
 * The shared parent of the hint lines that appear in a card or row after something happened (*Rolled k* of a random
 * table, the concentration save, the death save and the damage-fail hints of the initiative): full width, they open up
 * in height only (the text keeps its size, nothing scrolls) when they appear and close again when they go, with motion
 * enabled. Pass the content only while there is something to say (`show` turns the line on and off); the last content is
 * kept while it closes. New hints use this component, not `Reveal` directly. See docs/ui/Popup.md#Smooth resizing
 */
export function HintLine({ show, children }: { show: boolean; children: ReactNode }) {
  return (
    <Reveal show={show} block>
      {children}
    </Reveal>
  );
}
