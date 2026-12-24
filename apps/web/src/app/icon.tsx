import { ImageResponse } from "next/og";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          background: "#0b1220",
          color: "#ffffff",
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 52,
          fontWeight: 800,
          letterSpacing: "-0.06em",
        }}
      >
        TI
      </div>
    ),
    { width: 64, height: 64 }
  );
}
