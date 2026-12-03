import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

// The image shown when a link to the site is shared (X, WhatsApp, iMessage...).
// Kept to the logo and name on purpose: X lays the page title over the bottom of
// large image cards, so anything more is clutter. Rendered once at build time.

export const dynamic = "force-static";

export async function GET() {
  const logo = await readFile(join(process.cwd(), "public/logo.jpg"));
  const src = `data:image/jpeg;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#101113" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 36, marginTop: -40 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={src} width={168} height={168} style={{ borderRadius: 40 }} alt="" />
          <div style={{ fontSize: 92, fontWeight: 600, color: "#eceef0", letterSpacing: "-0.04em" }}>ViralExchange</div>
        </div>
      </div>
    ),
    { width: 1200, height: 630, headers: { "Cache-Control": "public, max-age=86400" } },
  );
}
