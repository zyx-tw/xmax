import { ImageResponse } from "next/og"

// The home screen icon: the tree on snow white, since iOS fills
// transparent corners with black.
export const size = { width: 180, height: 180 }
export const contentType = "image/png"

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#f8fafc",
          fontSize: 128,
        }}
      >
        🎄
      </div>
    ),
    size
  )
}
