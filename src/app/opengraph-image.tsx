import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "Manastu Space Secret Santa: find out who you're Secret Santa for";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OG() {
  const logo = await readFile(join(process.cwd(), "public", "brand", "manastu-logo-white.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%", height: "100%", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
          background: "radial-gradient(ellipse at top, #183256 0%, #080E2B 50%, #02041A 100%)", color: "white", fontFamily: "sans-serif",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} width={300} height={150} alt="" />
        <div style={{ display: "flex", position: "relative", width: 140, height: 130, marginTop: 30 }}>
          <div style={{ position: "absolute", left: 10, top: 34, width: 120, height: 96, background: "#D7263D", borderRadius: 10 }} />
          <div style={{ position: "absolute", left: 0, top: 14, width: 140, height: 30, background: "#E23A4F", borderRadius: 8 }} />
          <div style={{ position: "absolute", left: 58, top: 14, width: 24, height: 116, background: "#F2C14E" }} />
          <div style={{ position: "absolute", left: 30, top: -10, width: 36, height: 28, border: "8px solid #F2C14E", borderRadius: 20 }} />
          <div style={{ position: "absolute", left: 74, top: -10, width: 36, height: 28, border: "8px solid #F2C14E", borderRadius: 20 }} />
        </div>
        <div style={{ fontSize: 64, fontWeight: 800, marginTop: 16 }}>Find out who you&apos;re</div>
        <div style={{ fontSize: 64, fontWeight: 800, color: "#F2C14E" }}>Secret Santa for!</div>
        <div style={{ fontSize: 28, marginTop: 24, color: "#C9D1E0" }}>Secret Santa Mission · Open your gift among the stars</div>
      </div>
    ),
    size,
  );
}
