// Copy a bake into the page: node render/publish.mjs <bake_out>
// The textures become WebP (quality 85); the GLB and scene.json go as they are.
import { copyFile, mkdir, stat } from "node:fs/promises"
import { join } from "node:path"
import sharp from "sharp"

const from = process.argv[2]
if (!from) {
  console.error("usage: node render/publish.mjs <bake_out>")
  process.exit(1)
}
const root = new URL("..", import.meta.url).pathname
const to = join(root, "public/3d")
await mkdir(to, { recursive: true })

for (const name of ["atlas", "ground"]) {
  await sharp(join(from, `${name}.png`))
    .webp({ quality: 85 })
    .toFile(join(to, `${name}.webp`))
}
await copyFile(join(from, "scene.glb"), join(to, "scene.glb"))
await copyFile(join(from, "scene.json"), join(root, "public/scene.json"))

for (const f of [
  "3d/atlas.webp",
  "3d/ground.webp",
  "3d/scene.glb",
  "scene.json",
]) {
  const { size } = await stat(join(root, "public", f))
  console.log(`${(size / 1024).toFixed(0).padStart(6)} KB  public/${f}`)
}
