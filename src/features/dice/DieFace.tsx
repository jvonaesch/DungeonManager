import type { DieSides } from './dice';

/**
 * Pictogram of one die with its value in the middle. Drawn in the style of the
 * icon set (flat outline, `currentColor`). See docs/ui/Dice Roller.md#Pictograms
 */
const outlines: Record<DieSides, string> = {
  4: 'M32 6 59 54H5Z',
  6: 'M14 8h36a6 6 0 0 1 6 6v36a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V14a6 6 0 0 1 6-6Z',
  8: 'M32 4 58 32 32 60 6 32Z',
  10: 'M32 4 58 28 32 60 6 28Z',
  12: 'M32 4 59 24 49 56H15L5 24Z',
  20: 'M32 3 57 17.5v29L32 61 7 46.5v-29Z',
  100: 'M32 4 58 28 32 60 6 28Z',
};

// Where the number sits so it fits inside each shape.
const textY: Record<DieSides, number> = { 4: 40, 6: 32, 8: 32, 10: 28, 12: 33, 20: 32, 100: 28 };

export function DieFace({
  sides,
  value,
  size = 64,
  className,
}: {
  sides: DieSides;
  value?: number;
  size?: number;
  className?: string;
}) {
  const text = value === undefined ? `d${sides}` : String(value);
  const fontSize = value === undefined ? 19 : text.length > 2 ? 17 : text.length > 1 ? 21 : 24;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      stroke="currentColor"
      strokeWidth={3}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={outlines[sides]} />
      <text
        x="32"
        y={textY[sides]}
        className="die__value"
        fontSize={fontSize}
        textAnchor="middle"
        dominantBaseline="central"
        stroke="none"
        fill="currentColor"
      >
        {text}
      </text>
    </svg>
  );
}
