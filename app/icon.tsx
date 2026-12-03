import { ImageResponse } from "next/og"

// The tab icon: a Christmas tree emoji.
export const size = { width: 64, height: 64 }
export const contentType = "image/png"

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontSize: 56,
        }}
      >
        🎄
      </div>
    ),
    size
  )
}
