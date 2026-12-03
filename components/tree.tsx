"use client"

import { Dialog } from "@base-ui/react/dialog"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { freeSpot, project, type Scene } from "../lib/scene"
import { cn } from "../lib/utils"

type Note = {
  id: number
  name: string
  text: string
  theta: number
  h: number
  createdAt: string
}

const PAPER = ["#ffe66d", "#ffb3c7", "#b8f2a0", "#9fd8ff", "#ffc27a", "#d9c2ff"]
const NAME_KEY = "xmas-name"
const AUTO_MS = 260
const IDLE_MS = 4000

function paperOf(name: string) {
  let h = 0
  for (const c of name) h = (h * 31 + c.codePointAt(0)!) >>> 0
  return PAPER[h % PAPER.length]
}

function tiltOf(id: number) {
  return ((id * 47) % 17) - 8
}

const mod = (a: number, n: number) => ((a % n) + n) % n

export function Tree({ scene }: { scene: Scene }) {
  const n = scene.frames
  const canvas = useRef<HTMLCanvasElement>(null)
  const images = useRef<HTMLImageElement[]>([])
  const [frame, setFrame] = useState(0)
  const frameRef = useRef(0)
  const [ready, setReady] = useState(false)
  const [notes, setNotes] = useState<Note[]>([])
  const [open, setOpen] = useState<Note | null>(null)
  const [writing, setWriting] = useState(false)
  const [listing, setListing] = useState(false)
  const [fresh, setFresh] = useState<number | null>(null)
  const lastTouch = useRef(0)
  const target = useRef<number | null>(null)
  const drag = useRef<{
    x: number
    start: number
    moved: boolean
    v: number
    t: number
  } | null>(null)
  const dragged = useRef(false)

  const show = useCallback(
    (f: number) => {
      const i = mod(Math.round(f), n)
      frameRef.current = f
      setFrame(i)
    },
    [n]
  )

  // Load every frame once; draw the current one on the canvas.
  useEffect(() => {
    let loaded = 0
    images.current = Array.from({ length: n }, (_, i) => {
      const img = new Image()
      img.decoding = "async"
      img.src = `/frames/f${String(i).padStart(2, "0")}.webp`
      img.onload = () => {
        loaded++
        if (i === 0 || loaded === n) setReady((r) => r || i === 0)
      }
      return img
    })
  }, [n])

  useEffect(() => {
    const c = canvas.current
    const img = images.current[frame]
    if (!c || !img?.complete || !img.naturalWidth) return
    const ctx = c.getContext("2d")!
    ctx.clearRect(0, 0, c.width, c.height)
    ctx.drawImage(img, 0, 0, c.width, c.height)
  }, [frame, ready])

  // Slow turn when nobody touches the tree; ease to a note when asked.
  const paused = writing || listing || open !== null
  useEffect(() => {
    let tick = 0
    const id = setInterval(() => {
      tick++
      if (drag.current) return
      if (target.current !== null) {
        const cur = frameRef.current
        const diff = mod(target.current - cur + n / 2, n) - n / 2
        if (Math.abs(diff) < 0.6) {
          show(target.current)
          target.current = null
        } else show(cur + Math.sign(diff) * Math.max(1, Math.abs(diff) * 0.25))
        return
      }
      if (paused || tick % 4 || Date.now() - lastTouch.current < IDLE_MS) return
      show(frameRef.current + 1)
    }, AUTO_MS / 4)
    return () => clearInterval(id)
  }, [paused, n, show])

  const load = useCallback(async () => {
    const res = await fetch("/api/notes", { cache: "no-store" }).catch(
      () => null
    )
    if (res?.ok) setNotes((await res.json()).notes)
  }, [])

  useEffect(() => {
    const first = setTimeout(load, 0)
    const id = setInterval(load, 20000)
    return () => {
      clearTimeout(first)
      clearInterval(id)
    }
  }, [load])

  const placed = useMemo(
    () =>
      notes.map((note) => ({
        note,
        p: project(scene, note.theta, note.h, frame),
      })),
    [notes, scene, frame]
  )

  function onPointerDown(e: React.PointerEvent) {
    drag.current = {
      x: e.clientX,
      start: frameRef.current,
      moved: false,
      v: 0,
      t: e.timeStamp,
    }
    dragged.current = false
    target.current = null
  }
  function onPointerMove(e: React.PointerEvent) {
    const d = drag.current
    if (!d) return
    const dx = e.clientX - d.x
    if (!d.moved && Math.abs(dx) > 6) {
      d.moved = true
      dragged.current = true
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    }
    if (d.moved) {
      const width = (e.currentTarget as HTMLElement).clientWidth
      show(d.start - (dx / width) * n * 0.8)
      lastTouch.current = Date.now()
    }
  }
  function onPointerUp() {
    drag.current = null
    lastTouch.current = Date.now()
  }

  function goTo(note: Note) {
    target.current = mod(Math.round((note.theta + 90) / (360 / n)), n)
    lastTouch.current = Date.now()
  }

  async function post(name: string, text: string) {
    const spot = freeSpot(scene, frame, notes)
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, text, ...spot }),
    }).catch(() => null)
    if (!res) return "貼不上去，再試一次"
    if (res.status === 429) return "貼太快了，等幾秒再貼"
    if (!res.ok) return "貼不上去，再試一次"
    const { note } = (await res.json()) as { note: Note }
    setNotes((all) => [...all, note])
    setFresh(note.id)
    goTo(note)
    return null
  }

  return (
    <>
      <div className="snow" aria-hidden="true" />
      <main className="relative flex min-h-svh flex-col items-center justify-center gap-5 pt-6 pb-10">
        <h1 className="sr-only">聖誕樹</h1>
        {/* On a phone the view crops into the tree so notes stay big enough to tap. */}
        <div
          className="stage-crop relative isolate aspect-[4/5] w-full cursor-grab overflow-hidden select-none active:cursor-grabbing sm:aspect-square sm:w-[min(92vw,calc(100svh-9rem))] sm:overflow-visible"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="@container absolute top-0 left-1/2 aspect-square w-[170%] -translate-x-1/2 sm:w-full">
            <canvas
              ref={canvas}
              width={scene.res}
              height={scene.res}
              className={cn(
                "absolute inset-0 size-full transition-opacity duration-700",
                ready ? "opacity-100" : "opacity-0"
              )}
              aria-label="聖誕樹"
              role="img"
            />
            {ready &&
              placed.map(({ note, p }) => {
                const vis = Math.min(Math.max((p.facing - 0.08) / 0.3, 0), 1)
                if (vis <= 0) return null
                const scale = (22 / p.depth) * (0.55 + 0.45 * p.facing)
                return (
                  <button
                    key={note.id}
                    type="button"
                    aria-label={`${note.name} 的便利貼`}
                    onClick={() => {
                      if (dragged.current) return
                      setOpen(note)
                    }}
                    className={cn(
                      "absolute -translate-x-1/2 -translate-y-1/2 p-2 outline-offset-0",
                      note.id === fresh && "note-fresh"
                    )}
                    style={{
                      left: `${p.x * 100}%`,
                      top: `${p.y * 100}%`,
                      zIndex: Math.round(p.facing * 100),
                      opacity: vis,
                    }}
                  >
                    <span
                      className="sticky-wrap block"
                      style={
                        {
                          "--paper": paperOf(note.name),
                          transform: `scale(${scale}) scaleX(${0.4 + 0.6 * p.facing}) rotate(${tiltOf(note.id)}deg)`,
                        } as React.CSSProperties
                      }
                    >
                      <span className="sticky block size-[3.6cqw] min-h-4 min-w-4" />
                    </span>
                  </button>
                )
              })}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="sticky-wrap -rotate-2 transition-transform hover:-rotate-1 hover:scale-105 active:scale-95"
            style={{ "--paper": PAPER[0] } as React.CSSProperties}
          >
            <span className="sticky block px-6 pt-4 pb-5 text-xl font-bold">
              寫一張便利貼
            </span>
          </button>
          <button
            type="button"
            onClick={() => setListing(true)}
            className="text-lg text-[#fff8ec]/80 underline decoration-[#fff8ec]/30 underline-offset-4 hover:text-[#fff8ec]"
          >
            看全部 {notes.length} 張
          </button>
        </div>
      </main>

      <Write open={writing} onOpenChange={setWriting} onPost={post} />

      <Sheet
        open={open !== null}
        onOpenChange={(o) => !o && setOpen(null)}
        label={open ? `${open.name} 的便利貼` : "便利貼"}
      >
        {open && (
          <BigNote color={paperOf(open.name)} tilt={tiltOf(open.id) / 3}>
            <p className="min-h-0 flex-1 overflow-y-auto text-2xl leading-relaxed break-words whitespace-pre-wrap">
              {open.text}
            </p>
            <p className="mt-4 flex items-baseline justify-between pr-[10%] text-lg">
              <span className="text-[#3a2a1a]/55">
                {new Date(open.createdAt).toLocaleDateString("zh-TW", {
                  month: "long",
                  day: "numeric",
                })}
              </span>
              <span className="font-bold">{open.name}</span>
            </p>
          </BigNote>
        )}
      </Sheet>

      <Sheet open={listing} onOpenChange={setListing} label="全部便利貼" wide>
        {notes.length === 0 ? (
          <p className="text-center text-xl">樹上還沒有便利貼</p>
        ) : (
          <ul className="grid max-h-[80svh] grid-cols-2 gap-5 overflow-y-auto p-4 sm:grid-cols-3 lg:grid-cols-4">
            {[...notes].reverse().map((note) => (
              <li key={note.id}>
                <button
                  type="button"
                  className="sticky-wrap block w-full transition-transform hover:scale-105"
                  style={
                    {
                      "--paper": paperOf(note.name),
                      transform: `rotate(${tiltOf(note.id) / 3}deg)`,
                    } as React.CSSProperties
                  }
                  onClick={() => {
                    setListing(false)
                    goTo(note)
                    setTimeout(() => setOpen(note), 700)
                  }}
                >
                  <span className="sticky flex aspect-square flex-col p-3 text-left">
                    <span className="line-clamp-4 flex-1 text-base leading-snug break-words">
                      {note.text}
                    </span>
                    <span className="truncate pr-[14%] text-right text-sm font-bold">
                      {note.name}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </Sheet>
    </>
  )
}

/** A modal with no window chrome: the content floats on a dim night. */
function Sheet({
  open,
  onOpenChange,
  label,
  wide = false,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  wide?: boolean
  children: React.ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[200] bg-[#0b1430]/70 backdrop-blur-sm transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          aria-label={label}
          className={cn(
            "fixed top-1/2 left-1/2 z-[201] w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 outline-none",
            wide && "w-[min(94vw,56rem)]"
          )}
        >
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          {children}
          <Dialog.Close className="absolute -top-12 right-0 px-2 py-1 text-lg text-[#fff8ec]/80 hover:text-[#fff8ec]">
            關閉
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A full-size sticky note, the paper you read and write on. */
function BigNote({
  color,
  tilt,
  children,
}: {
  color: string
  tilt: number
  children: React.ReactNode
}) {
  return (
    <div
      className="sticky-wrap pop"
      style={
        {
          "--paper": color,
          "--tilt": `${tilt}deg`,
          transform: `rotate(${tilt}deg)`,
        } as React.CSSProperties
      }
    >
      <div className="sticky flex aspect-square flex-col px-7 pt-9 pb-8">
        {children}
      </div>
    </div>
  )
}

function Write({
  open,
  onOpenChange,
  onPost,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPost: (name: string, text: string) => Promise<string | null>
}) {
  // The dialog body only mounts on the client, so reading storage here is safe.
  const [name, setName] = useState(() =>
    typeof window === "undefined" ? "" : (localStorage.getItem(NAME_KEY) ?? "")
  )
  const [text, setText] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim() || !text.trim()) return
    setBusy(true)
    setError(null)
    localStorage.setItem(NAME_KEY, name.trim())
    const err = await onPost(name.trim(), text.trim())
    setBusy(false)
    if (err) return setError(err)
    setText("")
    onOpenChange(false)
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange} label="寫一張便利貼">
      <form onSubmit={submit}>
        <BigNote color={paperOf(name.trim() || "?")} tilt={-1.5}>
          <label htmlFor="text" className="sr-only">
            內容
          </label>
          <textarea
            id="text"
            value={text}
            maxLength={140}
            required
            autoFocus
            onChange={(e) => setText(e.target.value)}
            className="min-h-0 w-full flex-1 resize-none bg-transparent text-2xl leading-relaxed outline-none placeholder:text-[#3a2a1a]/35"
            placeholder="想說的話"
          />
          <div className="mt-4 flex items-baseline justify-end gap-2 pr-[10%] text-lg">
            <label htmlFor="name" className="text-[#3a2a1a]/55">
              署名
            </label>
            <input
              id="name"
              value={name}
              maxLength={20}
              required
              onChange={(e) => setName(e.target.value)}
              className="w-36 border-b border-[#3a2a1a]/30 bg-transparent text-right font-bold outline-none focus:border-[#3a2a1a]/70"
            />
          </div>
        </BigNote>
        <div className="mt-6 flex items-center justify-center gap-4">
          {error && <p className="text-lg text-[#ffb3c7]">{error}</p>}
          <button
            type="submit"
            disabled={busy || !name.trim() || !text.trim()}
            className="rounded-full bg-[#c8102e] px-7 py-2.5 text-xl font-bold text-white shadow-lg transition hover:bg-[#e01e3c] active:scale-95 disabled:opacity-40"
          >
            貼到樹上
          </button>
        </div>
      </form>
    </Sheet>
  )
}
