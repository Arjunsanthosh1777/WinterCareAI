export function SnowflakeLogo({
  className = 'w-7 h-7',
  color = 'currentColor',
}: {
  className?: string;
  color?: string;
}) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <path
        d="M18 3v30M5.01 10.5l25.98 15M30.99 10.5L5.01 25.5"
        stroke={color}
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <path
        d="M14.5 6.5L18 10l3.5-3.5M14.5 29.5L18 26l3.5 3.5M6.8 14.5l4.5-.8-.8-4.5M29.2 21.5l-4.5.8.8 4.5M29.2 14.5l-4.5-.8.8-4.5M6.8 21.5l4.5.8-.8 4.5"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="18" cy="18" r="2.2" fill={color} />
    </svg>
  );
}
