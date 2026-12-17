import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { LOGO_BALL, LOGO_FRAME, LOGO_GRADIENT, LOGO_LETTERS, LOGO_SILVER, LOGO_VIEWBOX } from "@/components/layout/logo-art";
import { SITE } from "@/lib/site";

/** The logo as an image the generator can draw. */
const { x, y, width, height } = LOGO_VIEWBOX;
const { x1, y1, x2, y2, stops } = LOGO_GRADIENT;
const LOGO_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}"><defs><linearGradient id="g" gradientUnits="userSpaceOnUse" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}">${stops.map((s) => `<stop offset="${s.offset}" stop-color="${s.color}"/>`).join("")}</linearGradient></defs><path fill="url(#g)" fill-rule="evenodd" d="${LOGO_BALL}"/><path fill="${LOGO_SILVER}" d="${LOGO_FRAME}"/><path fill="#fff" fill-rule="evenodd" d="${LOGO_LETTERS}"/></svg>`,
)}`;

// Link-preview image for social media and messages (all pages).
// TODO: once Derrick has photos, consider a photo background here.

export const alt = `${SITE.name}: skills training in Boise, Meridian & Kuna, Idaho`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Barlow Condensed Bold, SIL Open Font License (assets/fonts/OFL.txt). Cached, so the image is built once. */
async function loadDisplayFont(): Promise<ArrayBuffer> {
  "use cache";
  const file = await readFile(join(process.cwd(), "assets/fonts/BarlowCondensed-Bold.ttf"));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;
}

export default async function OpengraphImage() {
  const display = await loadDisplayFont();

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 80px",
          background: "#000000",
          color: "#ffffff",
          fontFamily: "Barlow Condensed",
        }}
      >
        <div style={{ display: "flex" }}>
          <img src={LOGO_DATA_URI} width={565} height={252} alt="" />
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 128, lineHeight: 0.95, textTransform: "uppercase" }}>
            Elevate your game.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 30,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: LOGO_SILVER,
            borderTop: "1px solid rgba(188,188,190,0.5)",
            paddingTop: 28,
          }}
        >
          <span>Skills training · Boise, Meridian &amp; Kuna</span>
          <span style={{ color: "#ffffff" }}>Book online</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Barlow Condensed", data: display, style: "normal", weight: 700 }],
    },
  );
}
