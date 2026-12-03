import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { ImageResponse } from "next/og"

import { getNote } from "@/lib/notes"
import { paperOf } from "@/lib/paper"

// The picture a chat app shows for a shared note: the note itself, big.
export const alt = "A sticky note on the Christmas tree"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

// Gaegu draws the Latin letters and Huninn the rest. The image renderer
// reads woff, not woff2. See outputFileTracingIncludes in next.config.ts.
const files = join(process.cwd(), "node_modules/@fontsource")
const fonts = Promise.all([
  readFile(join(files, "gaegu/files/gaegu-latin-400-normal.woff")),
  readFile(join(files, "gaegu/files/gaegu-latin-700-normal.woff")),
  readFile(join(files, "huninn/files/huninn-chinese-traditional-400-normal.woff")),
])

// The paper's outline: 55% paper, 45% brown, as .sticky does in CSS.
function outline(hex: string) {
  const ink = [0x3a, 0x2a, 0x1a]
  const mix = [1, 3, 5].map((i, k) =>
    Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.55 + ink[k] * 0.45)
  )
  return `rgb(${mix.join(",")})`
}

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const note = getNote(Number((await params).id))
  const [gaegu, gaeguBold, huninn] = await fonts
  const paper = note ? paperOf(note.id) : paperOf(0)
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
          fontFamily: "Gaegu, Huninn",
          color: "#2b2418",
        }}
      >
        <div
          style={{
            width: 500,
            height: 500,
            display: "flex",
            flexDirection: "column",
            padding: "52px 44px 40px",
            background: paper,
            border: `4px solid ${outline(paper)}`,
            boxShadow: "0 24px 40px -16px rgba(0,0,0,0.35)",
            transform: "rotate(-2deg)",
          }}
        >
          <div
            style={{
              flex: 1,
              display: "flex",
              fontSize: 40,
              lineHeight: 1.4,
              overflow: "hidden",
              whiteSpace: "pre-wrap",
            }}
          >
            {note?.text ?? "Merry Christmas! 🎄"}
          </div>
          <div
            style={{
              display: "flex",
              justifyContent: "flex-end",
              fontSize: 34,
              fontWeight: 700,
            }}
          >
            {note?.name ?? ""}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            right: 36,
            bottom: 24,
            fontSize: 30,
            color: "#5b6476",
          }}
        >
          🎄 xmax.zyx.tw
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Gaegu", data: gaegu, weight: 400, style: "normal" },
        { name: "Gaegu", data: gaeguBold, weight: 700, style: "normal" },
        { name: "Huninn", data: huninn, weight: 400, style: "normal" },
      ],
    }
  )
}
