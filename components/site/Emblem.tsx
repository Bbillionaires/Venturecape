/**
 * Original VentureCape emblem: a stylised flowing cape forming a "V",
 * with a gold gradient. Purely vector — no third-party marks.
 */
export function Emblem({ className = "h-10 w-10", title }: { className?: string; title?: string }) {
  const id = "vc-emblem-grad";
  return (
    <svg
      viewBox="0 0 64 64"
      className={className}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#F5D77A" />
          <stop offset="45%" stopColor="#D4AF37" />
          <stop offset="70%" stopColor="#FFF3C4" />
          <stop offset="100%" stopColor="#A8862A" />
        </linearGradient>
      </defs>
      {/* cape silhouette */}
      <path
        d="M6 8 C 18 12, 26 12, 32 10 C 38 12, 46 12, 58 8 C 54 24, 46 42, 32 58 C 18 42, 10 24, 6 8 Z"
        fill="#101C30"
        stroke={`url(#${id})`}
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* V mark */}
      <path
        d="M17 17 L32 47 L47 17 L40 17 L32 34 L24 17 Z"
        fill={`url(#${id})`}
      />
      {/* cape fold highlights */}
      <path d="M10 12 C 16 26, 22 36, 30 50" fill="none" stroke="#F5D77A" strokeOpacity="0.35" strokeWidth="1" />
      <path d="M54 12 C 48 26, 42 36, 34 50" fill="none" stroke="#F5D77A" strokeOpacity="0.35" strokeWidth="1" />
    </svg>
  );
}
