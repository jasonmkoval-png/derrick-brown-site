/**
 * The DB logo: white DB on black with basketball seams behind it.
 * Same artwork as app/icon.svg (the browser-tab icon) and the logo files in Drive.
 * The letters are drawn as shapes, so the logo looks the same without the font loaded.
 */
export const DB_ICON_LETTERS =
  "M131 352.6V162Q131 160.6 132 159.6Q133 158.6 134.4 158.6H185.4Q211.1 158.6 226.6 173.5Q242.1 188.5 242.1 213.3V301.3Q242.1 326.1 226.6 341.1Q211.1 356 185.4 356H134.4Q133 356 132 355Q131 354 131 352.6ZM172.2 321.9 184.9 321.6Q192.5 321.3 197.3 315.1Q202.1 308.9 202.4 298.8V215.8Q202.4 205.1 197.6 198.9Q192.8 192.7 184.6 192.7H172.2Q170.8 192.7 170.8 194.1V320.5Q170.8 321.9 172.2 321.9ZM325.9 356H272.6Q271.2 356 270.2 355Q269.3 354 269.3 352.6V162Q269.3 160.6 270.2 159.6Q271.2 158.6 272.6 158.6H319.7Q347.9 158.6 363.9 172.1Q379.8 185.7 379.8 212.5Q379.8 240.4 360.6 253.1Q359.5 253.9 360.3 254.8Q382.6 270.6 382.6 301.6Q382.6 327.8 366.8 341.9Q351 356 325.9 356ZM309 194.1V238.4Q309 239.8 310.4 239.8H320.6Q330.2 239.8 335.5 233.8Q340.9 227.7 340.9 216.7Q340.9 205.1 335.7 198.9Q330.4 192.7 320.6 192.7H310.4Q309 192.7 309 194.1ZM342.9 295.7Q342.9 283.2 337.5 275.9Q332.1 268.6 323.1 268.6H310.4Q309 268.6 309 270V320.2Q309 321.6 310.4 321.6H322.8Q332.1 321.6 337.5 314.8Q342.9 308.1 342.9 295.7Z";

export const DB_ICON_SEAMS = ["M256 0V512M0 256H132M380 256H512", "M22 0Q198 256 22 512", "M490 0Q314 256 490 512"];

export function DbIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 512 512" aria-hidden="true" focusable="false" className={className}>
      <rect width="512" height="512" fill="#000" />
      <g fill="none" stroke="#555" strokeWidth={24}>
        {DB_ICON_SEAMS.map((p) => (
          <path key={p} d={p} />
        ))}
      </g>
      <path fill="#fff" d={DB_ICON_LETTERS} />
    </svg>
  );
}
