/**
 * Placeholder artwork: half-court line drawing on a dark gradient.
 * TODO: replace with Derrick's photos (court, ball, training sessions).
 * Purely decorative, so it is hidden from screen readers.
 */
export function CourtArt({ className = "" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`pointer-events-none overflow-hidden ${className}`}>
      <svg
        viewBox="0 0 500 470"
        preserveAspectRatio="xMidYMid slice"
        className="h-full w-full"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.25"
      >
        {/* baseline + sidelines */}
        <path d="M0 20h500M20 20v450M480 20v450" />
        {/* lane */}
        <rect x="170" y="20" width="160" height="190" />
        {/* free-throw circle */}
        <path d="M190 210a60 60 0 0 0 120 0" />
        <path d="M190 210a60 60 0 0 1 120 0" strokeDasharray="8 8" />
        {/* backboard + rim */}
        <path d="M220 60h60" strokeWidth="2" />
        <circle cx="250" cy="72" r="9" />
        {/* restricted area */}
        <path d="M210 72a40 40 0 0 0 80 0" />
        {/* three-point line */}
        <path d="M50 20v120a200 200 0 0 0 400 0V20" />
        {/* half-court circle */}
        <path d="M190 470a60 60 0 0 1 120 0" />
      </svg>
    </div>
  );
}
