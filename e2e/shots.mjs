// Screenshots of the page for review: light and dark, desktop and phone.
//   bun run shots [url] [out_prefix]
// It uses the Chromium that .codex/setup.sh installs; CHROME points it at
// another one.
// It writes <prefix>-<l|d><d|p>-{home,wheel,write}.jpg: home, the row
// after a scroll (desktop only), and the write dialog. A headless browser
// needs the SwiftShader flags below for WebGL.
import { chromium } from "playwright-core"

const url = process.argv[2] ?? "http://localhost:3000/"
const prefix = process.argv[3] ?? "/tmp/xmax"
const browser = await chromium.launch({
  executablePath: process.env.CHROME,
  args: ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"],
})

for (const scheme of ["light", "dark"])
  for (const [width, height, kind] of [
    [1600, 900, "d"],
    [390, 844, "p"],
  ]) {
    const tag = scheme[0] + kind
    const page = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: 2,
      colorScheme: scheme,
    })
    await page.goto(url, { waitUntil: "networkidle" })
    await page.waitForFunction(
      () => document.querySelector("canvas:not(.opacity-0)"),
      null,
      { timeout: 30000 }
    )
    await page.waitForTimeout(800)
    const shot = (name) =>
      page.screenshot({ path: `${prefix}-${tag}-${name}.jpg`, quality: 80 })
    await shot("home")
    // The page must never scroll; the row takes the wheel instead.
    const scrolls = await page.evaluate(
      () => document.documentElement.scrollHeight > innerHeight
    )
    if (kind === "d") {
      for (let i = 0; i < 12; i++) {
        await page.mouse.wheel(0, 400)
        await page.waitForTimeout(30)
      }
      await page.waitForTimeout(700)
      await shot("wheel")
    }
    await page.getByRole("button", { name: "Write a note" }).click()
    await page.getByLabel("Message").fill("Merry Christmas! 🎄")
    await page.waitForTimeout(400)
    await shot("write")
    const lights = await page.locator(".light").count()
    console.log(tag, JSON.stringify({ scrolls, lights }))
    await page.close()
  }
await browser.close()
