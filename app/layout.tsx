import type { Metadata, Viewport } from "next"
import { LXGW_WenKai_TC } from "next/font/google"

import "./globals.css"

const hand = LXGW_WenKai_TC({
  weight: ["400", "700"],
  display: "swap",
  preload: false,
  variable: "--font-hand",
})

export const metadata: Metadata = {
  title: "聖誕樹",
  description: "寫一張便利貼，貼到聖誕樹上。",
}

export const viewport: Viewport = {
  themeColor: "#14213d",
}

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-Hant" className={hand.variable}>
      <body>{children}</body>
    </html>
  )
}
