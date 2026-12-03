// The diorama drawn live with three.js. Blender bakes all the lighting into
// two textures (render/scene.py, bake mode), so the page draws it unlit:
// cheap on any phone, and any angle is one frame away.
import {
  BackSide,
  CanvasTexture,
  LinearFilter,
  Group,
  Mesh,
  MeshBasicMaterial,
  NoToneMapping,
  PerspectiveCamera,
  Scene as ThreeScene,
  SRGBColorSpace,
  Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three"
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js"

import type { Scene } from "./scene"

const FILES = ["/3d/scene.glb", "/3d/atlas.webp", "/3d/ground.webp"]

// Fetch every file, counting bytes as they arrive, for the loading bar.
async function fetchAll(onProgress: (f: number) => void) {
  const got = new Array(FILES.length).fill(0)
  const total = new Array(FILES.length).fill(0)
  const report = () => {
    const t = total.reduce((a, b) => a + b, 0)
    if (t) onProgress(got.reduce((a, b) => a + b, 0) / t)
  }
  return Promise.all(
    FILES.map(async (url, i) => {
      const res = await fetch(url)
      if (!res.ok || !res.body) throw new Error(`${url}: ${res.status}`)
      total[i] = Number(res.headers.get("content-length")) || 1
      const reader = res.body.getReader()
      const parts: Uint8Array[] = []
      for (;;) {
        const { done, value } = await reader.read()
        if (done) break
        parts.push(value)
        got[i] += value.length
        report()
      }
      got[i] = total[i]
      report()
      return new Blob(parts as BlobPart[])
    })
  )
}

async function texture(blob: Blob) {
  const img = new Image()
  img.src = URL.createObjectURL(blob)
  await img.decode()
  const t = new Texture(img)
  // glTF UVs start at the top left.
  t.flipY = false
  t.colorSpace = SRGBColorSpace
  // The atlas packs thousands of small islands; mipmaps would blend the
  // gaps between them into the faces as light seams.
  t.generateMipmaps = false
  t.minFilter = LinearFilter
  t.needsUpdate = true
  return t
}

// The ground fades into the page with distance from the axis: a small
// radial ramp, drawn here, used as the ground's alpha.
function fadeMap([from, to, reach]: number[]) {
  const size = 256
  const c = document.createElement("canvas")
  c.width = c.height = size
  const ctx = c.getContext("2d")!
  const img = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const r =
        Math.hypot((x + 0.5) / size - 0.5, (y + 0.5) / size - 0.5) * 2 * reach
      const t = Math.min(Math.max((r - from) / (to - from), 0), 1)
      const v = 255 * (1 - t * t * t * (t * (t * 6 - 15) + 10))
      const i = 4 * (y * size + x)
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v
      img.data[i + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  return new CanvasTexture(c)
}

export async function diorama(
  canvas: HTMLCanvasElement,
  scene: Scene,
  onProgress: (f: number) => void
) {
  const [glb, atlasBlob, groundBlob] = await fetchAll(onProgress)
  const [gltf, atlas, ground] = await Promise.all([
    new GLTFLoader().parseAsync(await glb.arrayBuffer(), ""),
    texture(atlasBlob),
    texture(groundBlob),
  ])

  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.outputColorSpace = SRGBColorSpace
  renderer.toneMapping = NoToneMapping

  // Blender is Z up, three is Y up: (x, y, z) becomes (x, z, -y).
  const yUp = (v: number[]) => new Vector3(v[0], v[2], -v[1])
  const m = scene.matrix
  const fov = (2 * Math.atan(scene.sensor / 2 / scene.lens) * 180) / Math.PI
  const camera = new PerspectiveCamera(fov, 1, 0.5, 200)
  camera.position.copy(yUp(scene.location))
  // A Blender camera looks down its local -Z, with local +Y up.
  camera.up.copy(yUp([m[0][1], m[1][1], m[2][1]]))
  camera.lookAt(
    camera.position.clone().add(yUp([-m[0][2], -m[1][2], -m[2][2]]))
  )

  const size2 = { value: new Vector2(1, 1) }
  const world = new ThreeScene()
  const turn = new Group()
  const starTurn = new Group()
  world.add(turn)
  turn.add(starTurn)
  const lit = new MeshBasicMaterial({ map: atlas })
  // The star keeps its own copy, so it stays bright when the night dims
  // the rest.
  const starLit = new MeshBasicMaterial({ map: atlas })
  const dimmed: MeshBasicMaterial[] = [lit]
  gltf.scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    if (o.name === "ground") {
      const mat = new MeshBasicMaterial({
        map: ground,
        alphaMap: fadeMap(scene.field ?? [7.5, 16, 18]),
        transparent: true,
        depthWrite: false,
      })
      // Also fade toward the edge of the picture, so the field never meets
      // the canvas border. Done in the shader: a CSS mask on a canvas that
      // redraws every frame costs the compositor a frame in ten.
      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uSize = size2
        shader.fragmentShader = shader.fragmentShader
          .replace("void main() {", "uniform vec2 uSize;\nvoid main() {")
          .replace(
            "#include <alphamap_fragment>",
            `#include <alphamap_fragment>
            vec2 q = (gl_FragCoord.xy / uSize - vec2(0.5, 0.44)) / vec2(0.5, 0.46);
            diffuseColor.a *= 1.0 - smoothstep(0.72, 1.0, length(q));`
          )
      }
      o.material = mat
      dimmed.push(mat)
      o.renderOrder = -1
      turn.add(o.clone())
    } else if (o.name === "star") {
      o.material = starLit
      // The outline: a dark copy, a little larger, just behind the star.
      const line = o.clone()
      line.material = new MeshBasicMaterial({ color: 0x2a1a0d, side: BackSide })
      const box =
        o.geometry.boundingBox ??
        (o.geometry.computeBoundingBox(), o.geometry.boundingBox!)
      const c = box.getCenter(new Vector3())
      line.geometry = o.geometry.clone()
      line.geometry.translate(-c.x, -c.y, -c.z)
      line.geometry.scale(1.16, 1.16, 1.6)
      line.geometry.translate(c.x, c.y, c.z - 0.04)
      starTurn.add(o.clone(), line)
    } else {
      o.material = lit
      turn.add(o.clone())
    }
  })

  let size = 0
  let last = -1
  const draw = (pos: number) => {
    last = pos
    const w = canvas.clientWidth
    if (w && w !== size) {
      size = w
      renderer.setSize(w, w, false)
      renderer.getDrawingBufferSize(size2.value)
    }
    const a = (-2 * Math.PI * pos) / scene.frames
    turn.rotation.y = a
    // The star turns back, so it always faces the camera.
    starTurn.rotation.y = -a
    renderer.render(world, camera)
  }
  // At night the tree takes a cool, dim light, so its lights glow.
  const night = (on: boolean) => {
    for (const m of dimmed) m.color.set(on ? 0x8a93b8 : 0xffffff)
    if (last >= 0) draw(last)
  }
  return { draw, night }
}
