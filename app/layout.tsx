import type { Metadata, Viewport } from "next"

// Font: Gaegu, a hand-drawn Latin face, with jf open-huninn (Huninn), a
// round CJK face. Only Gaegu's Latin subset loads, so full-width punctuation
// falls through to Huninn. Huninn is split by unicode-range, and the
// browser fetches only the slices a page uses.
import "@fontsource/gaegu/latin-400.css"
import "@fontsource/gaegu/latin-700.css"
import "@fontsource/huninn/400.css"
import "./globals.css"

export const metadata: Metadata = {
  metadataBase: new URL("https://xmax.zyx.tw"),
  title: "Christmas Tree",
  description: "Write a sticky note and stick it on the tree.",
  twitter: { card: "summary_large_image" },
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f8fafc" },
    { media: "(prefers-color-scheme: dark)", color: "#141c3a" },
  ],
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  )
}
