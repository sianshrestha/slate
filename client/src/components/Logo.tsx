/**
 * The Slate logo, drawn inline so that slab and word follow the theme.
 *
 * @packageDocumentation
 */
import { useId } from 'react';

/** The word "slate". It is a fixed drawing and is never set in a font. */
const WORD =
  'M78.27 46.49C83.37 46.49 87.02 43.95 87.02 39.93C87.02 36.9 85.13 35.1 81.05 34.24L77.34 33.48C75.62 33.11 74.6 32.35 74.6 31.12C74.6 29.71 75.93 28.62 78.1 28.62C80.34 28.62 81.85 29.96 81.89 31.8H86.52C86.4 27.56 82.98 24.93 77.98 24.93C72.94 24.93 69.68 27.48 69.68 31.27C69.68 34.4 71.75 36.41 75.7 37.23L79.21 37.95C80.95 38.32 82.02 39.05 82.02 40.3C82.02 41.76 80.58 42.8 78.2 42.8C75.73 42.8 74.29 41.64 74.07 39.63H69.21C69.52 44.07 73.25 46.49 78.27 46.49Z M93.9 16.9H88.98V46H93.9Z M103.17 46.33C106.53 46.33 108.27 44.93 109.24 43.09H109.32V46H114.16V31.94C114.16 27.64 110.98 24.96 105.61 24.96C100.22 24.96 96.86 27.68 96.63 31.78H101.37C101.51 30.04 103.11 28.79 105.51 28.79C107.88 28.79 109.28 30.04 109.28 31.8V31.96C109.28 33.36 107.97 33.42 104.15 33.85C99.89 34.3 96.04 35.45 96.04 40.14C96.04 44.26 99.07 46.33 103.17 46.33ZM104.38 42.68C102.23 42.68 100.84 41.72 100.84 40.1C100.84 38.23 102.64 37.46 104.75 37.15C106.78 36.84 108.7 36.53 109.3 36.14V38.36C109.3 40.77 107.6 42.68 104.38 42.68Z M128 25.38H123.8V19.75H118.86V25.38H115.26V29.34H118.86V40.8C118.86 44.34 120.83 46 125.03 46H128V42.04H125.89C124.29 42.04 123.8 41.55 123.8 40.08V29.34H128Z M138.81 46.47C143.63 46.47 147.46 43.68 148.24 39.63H143.63C143.06 41.39 141.4 42.58 138.92 42.58C135.6 42.58 133.69 40.34 133.57 36.98H148.49V35.63C148.49 29.3 144.55 24.91 138.61 24.91C132.83 24.91 128.75 29.44 128.75 35.71C128.75 41.96 132.61 46.47 138.81 46.47ZM133.61 33.58C133.94 30.63 135.84 28.81 138.69 28.81C141.54 28.81 143.45 30.63 143.77 33.58Z';

/** Properties of {@link Logo}. */
export interface LogoProps {
  /** `mark` is the clapperboard alone, for phones; `full` adds the word. */
  variant: 'mark' | 'full';
  /** Class names, at least a height. */
  className?: string;
}

/**
 * The logo. It is decoration for screen readers: the link or heading around it carries the name.
 *
 * @param props - Variant and class names.
 * @returns The drawing.
 */
export function Logo(props: LogoProps) {
  const { variant, className } = props;
  // Two logos on one page must not share the clip path's ID.
  const bar = useId();
  return (
    <svg
      viewBox={variant === 'full' ? '6 14 143 36' : '6 14 52 36'}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <clipPath id={bar}>
        <rect x="6" y="14" width="52" height="14" rx="3" />
      </clipPath>
      <g clipPath={`url(#${bar})`}>
        <rect x="6" y="14" width="52" height="14" className="fill-sun-night" />
        <path d="M18 14h14l-9 14H9z" className="fill-sun-blue" />
        <path d="M32 14h14l-9 14H23z" className="fill-golden" />
        <path d="M46 14h14l-9 14H37z" className="fill-logo-day" />
      </g>
      <rect x="6" y="32" width="52" height="18" rx="3" className="fill-text" />
      {variant === 'full' && <path d={WORD} className="fill-text" />}
    </svg>
  );
}
