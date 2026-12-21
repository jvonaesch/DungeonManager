import type { SVGProps } from 'react';
import { icons } from './icons';
import { extensionIcon, type AnyIconName } from './extensionIcons';

interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'name'> {
  /** A built-in icon, or an extension's as `<extension id>.<name>`. */
  name: AnyIconName;
  /** Rendered width and height in px. Defaults to 18. */
  size?: number;
  /** Accessible label. Without it the icon is decorative and hidden from screen readers. */
  label?: string;
}

/** Renders an icon from the built-in set or an extension's (empty when it is unknown). See docs/ui/Icons.md */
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
      {name in icons ? icons[name as keyof typeof icons] : extensionIcon(name)}
    </svg>
  );
}
