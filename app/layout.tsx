import type { Metadata, Viewport } from "next"

// Gaegu writes the Latin letters by hand; jf open-huninn (Huninn) writes
// the Chinese in a soft round hand. Gaegu loads only its Latin subset, so
// Chinese punctuation falls through to Huninn. Huninn comes in small
// slices, and the browser fetches only the ones a page uses.
import "@fontsource/gaegu/latin-400.css"
import "@fontsource/gaegu/latin-700.css"
import "@fontsource/huninn/400.css"
import "./globals.css"

export const metadata: Metadata = {
  title: "Christmas Tree",
  description: "Write a sticky note and stick it on the tree.",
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
