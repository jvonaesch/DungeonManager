import type { SVGProps } from 'react';
import { icons, type IconName } from './icons';

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  name: IconName;
  /** Rendered width and height in px. Defaults to 18. */
  size?: number;
  /** Accessible label. Without it the icon is decorative and hidden from screen readers. */
  label?: string;
}

/** Renders an icon from the built-in set. See docs/ui/Icons.md */
export function Icon({ name, size = 18, label, ...rest }: IconProps) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.25}
      strokeLinecap="round"
      strokeLinejoin="round"
      role={label ? 'img' : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      focusable="false"
      {...rest}
    >
      {icons[name]}
    </svg>
  );
}
