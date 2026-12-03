// Geometry of the pre-rendered turntable, exported by render/scene.py.
// A note lives on the tree surface at (theta, h): theta in degrees around the
// trunk in tree space, h as a fraction of the tree height.

export type Scene = {
  res: number
  frames: number
  lens: number
  sensor: number
  location: number[]
  matrix: number[][]
  treeHeight: number
  thetas: number[]
  hs: number[]
  radius: (number | null)[][]
  // The star's box in the picture: [left, top, right, bottom] as fractions.
  star?: number[]
  // The ground fades out between [from, to] from the axis; it reaches [2].
  field?: number[]
}

export type Projected = {
  x: number // 0..1 of the image width
  y: number // 0..1 of the image height
  facing: number // -1 back .. 1 straight at the camera
  depth: number
}

export const H_MIN = 0.16
export const H_MAX = 0.8

// The camera sits on -Y, so the side of the tree that faces it in frame i is
// theta = -90 + i * 360 / frames.
export function frontTheta(scene: Scene, frame: number) {
  return -90 + (frame * 360) / scene.frames
}

function radiusAt(scene: Scene, theta: number, h: number) {
  const { thetas, hs, radius } = scene
  const step = thetas[1] - thetas[0]
  const t = (((theta % 360) + 360) % 360) / step
  const t0 = Math.floor(t) % thetas.length
  const t1 = (t0 + 1) % thetas.length
  const ft = t - Math.floor(t)
  const hStep = hs[1] - hs[0]
  const hi = Math.min(Math.max((h - hs[0]) / hStep, 0), hs.length - 1.001)
  const h0 = Math.floor(hi)
  const fh = hi - h0
  const get = (r: number, c: number) => radius[r][c] ?? 0
  const a = get(h0, t0) * (1 - ft) + get(h0, t1) * ft
  const b = get(h0 + 1, t0) * (1 - ft) + get(h0 + 1, t1) * ft
  return a * (1 - fh) + b * fh
}

export function project(
  scene: Scene,
  theta: number,
  h: number,
  frame: number
): Projected {
  const phi = ((theta - (frame * 360) / scene.frames) * Math.PI) / 180
  const r = radiusAt(scene, theta, h) + 0.04
  const p = [r * Math.cos(phi), r * Math.sin(phi), h * scene.treeHeight]
  const m = scene.matrix
  const c = [m[0][3], m[1][3], m[2][3]]
  const d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]]
  // camera space = R^T * d, where R's columns are the camera axes
  const cx = m[0][0] * d[0] + m[1][0] * d[1] + m[2][0] * d[2]
  const cy = m[0][1] * d[0] + m[1][1] * d[1] + m[2][1] * d[2]
  const cz = m[0][2] * d[0] + m[1][2] * d[1] + m[2][2] * d[2]
  const k = scene.lens / scene.sensor
  const depth = -cz
  const len = Math.hypot(d[0], d[1], d[2])
  const facing = -(Math.cos(phi) * d[0] + Math.sin(phi) * d[1]) / len
  return { x: 0.5 + (k * cx) / depth, y: 0.5 - (k * cy) / depth, facing, depth }
}

// A free spot on the side that faces the camera now: the candidate farthest
// from every note already on the tree.
export function freeSpot(
  scene: Scene,
  frame: number,
  taken: { theta: number; h: number }[]
) {
  const front = frontTheta(scene, frame)
  let best = { theta: front, h: 0.45 }
  let bestScore = -1
  for (let i = 0; i < 40; i++) {
    const theta = front + (Math.random() * 2 - 1) * 40
    const h = H_MIN + Math.random() * (H_MAX - H_MIN)
    let score = Infinity
    for (const n of taken) {
      const dt = Math.abs(((((theta - n.theta) % 360) + 540) % 360) - 180) / 40
      const dh = (h - n.h) / 0.08
      score = Math.min(score, dt * dt + dh * dh)
    }
    if (score > bestScore) {
      bestScore = score
      best = { theta: ((theta % 360) + 360) % 360, h }
    }
  }
  return best
}
