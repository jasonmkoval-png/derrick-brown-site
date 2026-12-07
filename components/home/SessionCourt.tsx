/**
 * The hero's moment: one half court drawn like a coach's whiteboard, with a
 * session plan marked on it. The three stations are the training pillars
 * (Feet, Hands, Mind). Coach's notation: solid line = cut, dashed = pass.
 * Drawn for a portrait panel; the baseline sits at the top.
 */
const STATIONS = [
  { n: "01", label: "Feet", x: 330, y: 230, tx: 346, anchor: "start" },
  { n: "02", label: "Hands", x: 92, y: 262, tx: 92, anchor: "middle", below: true },
  { n: "03", label: "Mind", x: 250, y: 330, tx: 266, anchor: "start" },
] as const;

export function SessionCourt({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 500 620"
      preserveAspectRatio="xMidYMin meet"
      className={className}
      role="img"
      aria-label="Half-court session plan with three stations: footwork at the elbow, shooting on the wing, decisions at the top of the key"
    >
      <defs>
        <marker id="arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M1 1 9 5 1 9" fill="none" className="stroke-fg" strokeWidth="1.5" />
        </marker>
      </defs>

      {/* Court lines */}
      <g fill="none" className="stroke-fg/30" strokeWidth="1.25">
        <path d="M20 40h460M20 40v432M480 40v432M20 472h460" />
        <rect x="170" y="40" width="160" height="190" />
        <path d="M190 230a60 60 0 0 0 120 0" />
        <path d="M190 230a60 60 0 0 1 120 0" strokeDasharray="6 7" />
        <path d="M210 92a40 40 0 0 0 80 0" />
        <path d="M50 40v120A211 211 0 0 0 450 160V40" />
        <path d="M195 472a55 55 0 0 1 110 0" />
        {/* lane hash marks */}
        <path d="M162 100h8M162 130h8M162 160h8M330 100h8M330 130h8M330 160h8" />
      </g>
      {/* Backboard and rim */}
      <g fill="none" className="stroke-fg/60">
        <path d="M222 78h56" strokeWidth="2" />
        <circle cx="250" cy="92" r="9" strokeWidth="1.5" />
      </g>

      {/* The plan: cut from the top to the elbow, pass out to the wing */}
      <g fill="none" className="stroke-fg" strokeWidth="1.5" strokeLinecap="round">
        <path d="M264 322C298 306 324 284 330 252" markerEnd="url(#arrow)" />
        <path d="M310 236C240 258 170 270 114 266" strokeDasharray="5 6" markerEnd="url(#arrow)" />
      </g>

      {/* Stations */}
      {STATIONS.map((s) => (
        <g key={s.n}>
          <circle cx={s.x} cy={s.y} r="14" className="fill-fg" />
          <text
            x={s.x}
            y={s.y + 4}
            textAnchor="middle"
            className="num fill-canvas"
            fontSize="11"
            fontWeight="500"
          >
            {s.n}
          </text>
          <text
            x={"below" in s ? s.x : s.tx + 6}
            y={"below" in s ? s.y + 34 : s.y + 5}
            textAnchor={s.anchor}
            className="num fill-fg"
            fontSize="13"
          >
            {s.label}
          </text>
        </g>
      ))}
    </svg>
  );
}
