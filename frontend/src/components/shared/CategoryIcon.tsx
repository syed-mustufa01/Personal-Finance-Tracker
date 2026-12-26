import { createElement } from 'react';
import { iconFor } from '@/lib/icons';
import { categoryFill } from '@/lib/color';
import { cn } from '@/lib/utils';

export function CategoryIcon({ icon, color, className }: { icon: string; color: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn('grid size-9 shrink-0 place-items-center rounded-md [&_svg]:size-[1.125rem]', className)}
      // The user's color, softened for the field and lifted in dark mode so any choice stays readable.
      style={{ backgroundColor: `color-mix(in oklab, ${color} 15%, var(--card))`, color: `color-mix(in oklab, ${categoryFill(color)} 78%, var(--foreground))` }}
    >
      {createElement(iconFor(icon))}
    </span>
  );
}

export const ColorDot = ({ color, className }: { color: string; className?: string }) => (
  <span aria-hidden className={cn('size-2.5 shrink-0 rounded-[3px]', className)} style={{ backgroundColor: categoryFill(color) }} />
);
