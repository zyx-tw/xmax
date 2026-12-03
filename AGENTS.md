<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Working on xmax

How this site is built and checked. The README has the commands.

## Loop

1. Run `bun run dev` and change the code; the page hot reloads.
2. Run `bun run typecheck && bun run lint`.
3. Run `bun run shots` and look at the pictures, light and dark, desktop and phone.
4. Open a pull request. CI builds the image and runs `deploy/smoke.sh`; a squash merge ships it.
5. Check the live site after the deploy, not only CI.

## Keep it smooth

- Do not add a CSS `mask` or `filter` on the canvas: it redraws every frame, and a mask on it made the compositor drop about 1 frame in 10. Fade in the shader (`lib/diorama.ts`) instead. The phone crop (`.stage-crop`) is the one mask left; it measured clean, so measure again if you change it.
- The tree loop sets React state once a frame. Anything that does not move with the tree stays out of that render: keep `NoteStrip` memoized and its callbacks stable.
- Animate with `transform`, `scale` or `opacity` only. A CSS animation overrides an inline style of the same property, so do not animate a property the loop sets inline.
- Measure frame times on a real GPU; SwiftShader in headless Chromium is only for pictures.

## Scene

- Never edit `public/3d/` or `public/scene.json` by hand. Bake with `render/scene.py` and copy with `bun run publish-bake`.
- `scene.json` `frames` is the unit of the page's turn; changing it changes every note's position.

## Look and copy

- The UI is English and follows the system theme. No `components/ui/`, no corner links.
- Gaegu draws Latin, Huninn draws CJK. Only Gaegu's Latin subset loads, so full-width punctuation falls through to Huninn.
- Site copy uses no em dashes and no middle dots (U+00B7).
- Link previews (`app/opengraph-image.jpg`, `app/n/[id]/opengraph-image.tsx`) are 1200x630. The note preview reads woff files listed in `outputFileTracingIncludes` in `next.config.ts`; the smoke test fetches it.
