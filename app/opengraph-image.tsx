import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

// Link-preview image for social media and messages (all pages).
// TODO: once Derrick has photos, consider a photo background here.

export const alt = "Coach Derrick: basketball skills training in Boise & Meridian, Idaho";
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
          background: "radial-gradient(ellipse at 75% 15%, #1b2534 0%, #07090c 65%)",
          color: "#f4f2ed",
          fontFamily: "Barlow Condensed",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              width: 64,
              height: 64,
              border: "2px solid #e3bc74",
              color: "#e3bc74",
              fontSize: 34,
            }}
          >
            CD
          </div>
          <div style={{ display: "flex", fontSize: 40, letterSpacing: 2, textTransform: "uppercase" }}>
            Coach&nbsp;<span style={{ color: "#e3bc74" }}>Derrick</span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ display: "flex", fontSize: 124, lineHeight: 0.95, textTransform: "uppercase" }}>
            Build your game
          </div>
          <div style={{ display: "flex", fontSize: 124, lineHeight: 0.95, textTransform: "uppercase", color: "#e3bc74" }}>
            from the ground up
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            fontSize: 30,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#aab3bf",
            borderTop: "1px solid rgba(255,255,255,0.16)",
            paddingTop: 28,
          }}
        >
          <span>Skills training · Boise &amp; Meridian, Idaho</span>
          <span style={{ color: "#e3bc74" }}>Feet · Hands · Mind</span>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [{ name: "Barlow Condensed", data: display, style: "normal", weight: 700 }],
    },
  );
}
