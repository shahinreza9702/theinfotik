import { ImageResponse } from "next/og";

export const alt = "The Infotik - Latest News, Analysis and Investigations";

export const size = {
  width: 1200,
  height: 630,
};

export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          alignItems: "center",
          background: "#101828",
          color: "#ffffff",
          padding: "60px",
        }}
      >
        <div
          style={{
            fontSize: 88,
            fontWeight: 800,
            color: "#38bdf8",
          }}
        >
          The Infotik
        </div>

        <div
          style={{
            fontSize: 34,
            marginTop: 24,
            color: "#e2e8f0",
          }}
        >
          Latest News, Analysis &amp; Investigations
        </div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
    }
  );
}
