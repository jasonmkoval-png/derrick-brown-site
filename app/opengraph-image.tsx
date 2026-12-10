import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { DB_ICON_LETTERS, DB_ICON_SEAMS } from "@/components/layout/DbIcon";

/** The DB logo as an image the generator can draw. */
const DB_ICON_DATA_URI = `data:image/svg+xml;utf8,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><rect width="512" height="512" fill="#000"/><g fill="none" stroke="#555" stroke-width="24">${DB_ICON_SEAMS.map((d) => `<path d="${d}"/>`).join("")}</g><path fill="#fff" d="${DB_ICON_LETTERS}"/></svg>`,
)}`;

// Link-preview image for social media and messages (all pages).
// TODO: once Derrick has photos, consider a photo background here.

export const alt = "Derrick Brown Basketball: skills training in Boise, Meridian & Kuna, Idaho";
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
          padding: "72px 80px",
          background: "#0a0a0a",
          color: "#fafafa",
          fontFamily: "Barlow Condensed",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <img src={DB_ICON_DATA_URI} width={72} height={72} alt="" style={{ border: "2px solid #fafafa" }} />
          <div style={{ display: "flex", fontSize: 40, letterSpacing: 2, textTransform: "uppercase" }}>
            Derrick Brown Basketball
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 148, lineHeight: 0.95, textTransform: "uppercase" }}>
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
            color: "#b4b4b4",
            borderTop: "1px solid rgba(255,255,255,0.16)",
            paddingTop: 28,
          }}
        >
          <span>Skills training · Boise, Meridian &amp; Kuna</span>
          <span style={{ color: "#fafafa" }}>Book online</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Barlow Condensed", data: display, style: "normal", weight: 700 }],
    },
  );
}
