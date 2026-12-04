"use client"

import { Dialog } from "@base-ui/react/dialog"
import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react"

import { freeSpot, project, type Scene } from "../lib/scene"
import { diorama } from "../lib/diorama"
import { paperOf, tiltOf } from "../lib/paper"
import { cn } from "../lib/utils"

type Note = {
  id: number
  name: string
  text: string
  theta: number
  h: number
  createdAt: string
}

const NAME_KEY = "xmas-name"
// One full turn every 30 seconds while nobody touches the tree.
const AUTO_TURN_S = 30
const IDLE_MS = 3000

const mod = (a: number, n: number) => ((a % n) + n) % n

// The frame that turns a note to face the camera.
const frameOf = (note: Note, n: number) => mod((note.theta + 90) / (360 / n), n)

// The tree's lights, lit at night: scattered over the surface by the golden
// angle, so they never line up.
const LIGHTS = Array.from({ length: 44 }, (_, i) => ({
  theta: (i * 137.508) % 360,
  h: 0.1 + (0.74 * (i + 0.5)) / 44,
  color: ["#ffd36b", "#ff7a6b", "#8dffa8", "#7fc8ff"][i % 4],
  delay: `${-((i * 0.37) % 2.4)}s`,
}))

export function Tree({
  scene,
  initial,
  openId,
}: {
  scene: Scene
  initial: Note[]
  openId?: number
}) {
  const n = scene.frames
  const canvas = useRef<HTMLCanvasElement>(null)
  const first = initial.find((note) => note.id === openId) ?? null
  const [frame, setFrame] = useState(() => (first ? frameOf(first, n) : 0))
  const pos = useRef(first ? frameOf(first, n) : 0)
  const vel = useRef(0)
  const [ready, setReady] = useState(false)
  const [notes, setNotes] = useState<Note[]>(initial)
  const [open, setOpen] = useState<Note | null>(first)
  const [writing, setWriting] = useState(false)
  const [fresh, setFresh] = useState<number | null>(null)
  const lastTouch = useRef(0)
  const target = useRef<number | null>(null)
  const drag = useRef<{
    x: number
    start: number
    moved: boolean
    lastX: number
    lastT: number
  } | null>(null)
  const dragged = useRef(false)
  const paused = writing || open !== null
  const pausedRef = useRef(paused)
  useEffect(() => {
    pausedRef.current = paused
  }, [paused])
  const [progress, setProgress] = useState(0)
  const [failed, setFailed] = useState(false)
  const dark = useDark()
  const night = useRef<((on: boolean) => void) | null>(null)
  const darkRef = useRef(dark)

  // Night follows the system theme, live.
  useEffect(() => {
    darkRef.current = dark
    night.current?.(dark)
  }, [dark])

  // An open note has its own address, to share; closing it goes home.
  const opened = useRef(false)
  useEffect(() => {
    if (!opened.current && !open) return
    opened.current = true
    history.replaceState(null, "", open ? `/n/${open.id}` : "/")
  }, [open])

  // Load the diorama, then one loop moves the tree and draws it.
  useEffect(() => {
    let raf = 0
    let stop = false
    const auto = n / AUTO_TURN_S
    diorama(canvas.current!, scene, setProgress)
      .then(({ draw, night: setNight }) => {
        if (stop) return
        night.current = setNight
        setNight(darkRef.current)
        setReady(true)
        let last = performance.now()
        let drawn = -1
        const tick = (now: number) => {
          const dt = Math.min((now - last) / 1000, 0.05)
          last = now
          if (!drag.current) {
            if (target.current !== null) {
              const diff = mod(target.current - pos.current + n / 2, n) - n / 2
              if (Math.abs(diff) < 0.02) {
                pos.current = target.current
                target.current = null
                vel.current = 0
              } else pos.current += diff * Math.min(1, dt * 6)
            } else {
              const idle =
                !pausedRef.current &&
                performance.now() - lastTouch.current > IDLE_MS
              const goal = idle ? auto : 0
              // Inertia after a drag eases back to the idle turn.
              vel.current += (goal - vel.current) * Math.min(1, dt * 1.5)
              pos.current += vel.current * dt
            }
          }
          const p = mod(pos.current, n)
          if (Math.abs(p - drawn) > 0.0005) {
            drawn = p
            draw(p)
            setFrame(p)
          }
          raf = requestAnimationFrame(tick)
        }
        raf = requestAnimationFrame(tick)
      })
      .catch(() => !stop && setFailed(true))
    return () => {
      stop = true
      cancelAnimationFrame(raf)
    }
  }, [n, scene])

  const load = useCallback(async () => {
    const res = await fetch("/api/notes", { cache: "no-store" }).catch(
      () => null
    )
    if (res?.ok) setNotes((await res.json()).notes)
  }, [])

  useEffect(() => {
    const id = setInterval(load, 20000)
    return () => clearInterval(id)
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
      start: pos.current,
      moved: false,
      lastX: e.clientX,
      lastT: e.timeStamp,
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
      const perPx = (n * 0.8) / width
      pos.current = d.start - dx * perPx
      const dtS = (e.timeStamp - d.lastT) / 1000
      if (dtS > 0) vel.current = (-(e.clientX - d.lastX) * perPx) / dtS
      d.lastX = e.clientX
      d.lastT = e.timeStamp
      lastTouch.current = performance.now()
    }
  }
  function onPointerUp(e: React.PointerEvent) {
    const d = drag.current
    // A pause before letting go means no fling.
    if (d && e.timeStamp - d.lastT > 80) vel.current = 0
    vel.current = Math.max(-n, Math.min(n, vel.current))
    drag.current = null
    lastTouch.current = performance.now()
  }

  const goTo = useCallback(
    (note: Note) => {
      target.current = frameOf(note, n)
      lastTouch.current = performance.now()
    },
    [n]
  )

  async function post(name: string, text: string) {
    const spot = freeSpot(scene, Math.round(frame), notes)
    const res = await fetch("/api/notes", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name, text, ...spot }),
    }).catch(() => null)
    if (!res) return "Couldn’t post. Try again."
    if (res.status === 429) return "Too fast. Wait a moment."
    if (!res.ok) return "Couldn’t post. Try again."
    const { note } = (await res.json()) as { note: Note }
    setNotes((all) => [...all, note])
    setFresh(note.id)
    goTo(note)
    // Once it is on the tree, open it, with its link to share.
    setTimeout(() => setOpen(note), 900)
    return null
  }

  return (
    <>
      <div className="snow" aria-hidden="true" />
      <main className="relative flex h-dvh flex-col items-center justify-center gap-2 overflow-hidden pt-4 pb-2">
        <h1 className="sr-only">Christmas Tree</h1>
        <Countdown />
        {/* On a phone the view crops into the tree so notes stay big enough to tap. */}
        <div
          className="stage-crop relative isolate aspect-[4/5] w-full cursor-grab overflow-hidden select-none active:cursor-grabbing sm:aspect-square sm:w-[min(92vw,calc(100dvh-11rem))] sm:overflow-visible"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerCancel={onPointerUp}
        >
          <div className="@container absolute top-0 left-1/2 aspect-square w-[170%] -translate-x-1/2 sm:top-[-4%] sm:w-[128%]">
            <canvas
              ref={canvas}
              width={scene.res}
              height={scene.res}
              className={cn(
                "absolute inset-0 size-full transition-opacity duration-500",
                !ready && "opacity-0"
              )}
              aria-label="Christmas tree"
              role="img"
            />
            {!ready && (
              <div
                role="status"
                className="absolute inset-x-0 top-[38%] flex flex-col items-center gap-3 text-lg"
              >
                {failed ? (
                  <>
                    <p>Couldn’t load the tree.</p>
                    <button
                      type="button"
                      onClick={() => location.reload()}
                      className="font-bold underline underline-offset-4"
                    >
                      Try again
                    </button>
                  </>
                ) : (
                  <>
                    <span className="text-4xl motion-safe:animate-spin [animation-duration:3s]">
                      ❄️
                    </span>
                    <span className="sr-only">Loading</span>
                    <span className="h-1.5 w-32 overflow-hidden rounded-full bg-[var(--ink)]/10">
                      <span
                        className="block h-full rounded-full bg-[var(--ink)]/60 transition-[width] duration-200"
                        style={{ width: `${Math.round(progress * 100)}%` }}
                      />
                    </span>
                  </>
                )}
              </div>
            )}
            {ready &&
              dark &&
              LIGHTS.map((light, i) => {
                const p = project(scene, light.theta, light.h, frame)
                const vis = Math.min(Math.max((p.facing - 0.05) / 0.25, 0), 1)
                if (vis <= 0) return null
                return (
                  <span
                    key={i}
                    aria-hidden="true"
                    className="light"
                    style={
                      {
                        left: `${p.x * 100}%`,
                        top: `${p.y * 100}%`,
                        zIndex: Math.round(p.facing * 100) - 1,
                        opacity: vis,
                        width: `${(1.3 * 22) / p.depth}cqw`,
                        "--light": light.color,
                        animationDelay: light.delay,
                      } as React.CSSProperties
                    }
                  />
                )
              })}
            {ready &&
              placed.map(({ note, p }) => {
                const vis = Math.min(Math.max((p.facing - 0.08) / 0.3, 0), 1)
                if (vis <= 0) return null
                const scale = (22 / p.depth) * (0.55 + 0.45 * p.facing)
                return (
                  <button
                    key={note.id}
                    type="button"
                    aria-label={`Note from ${note.name}`}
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
                          "--paper": paperOf(note.id),
                          transform: `scale(${scale}) scaleX(${0.4 + 0.6 * p.facing}) rotate(${tiltOf(note.id)}deg)`,
                        } as React.CSSProperties
                      }
                    >
                      <span className="sticky block size-[3.6cqw] min-h-4 min-w-4" />
                    </span>
                  </button>
                )
              })}
            {ready && scene.star && (
              <button
                type="button"
                aria-label="Write a note"
                onClick={() => {
                  if (!dragged.current) setWriting(true)
                }}
                className="absolute z-[150] cursor-pointer rounded-full"
                style={starBox(scene.star)}
              >
                <span
                  aria-hidden="true"
                  className="point absolute top-1/2 right-full mr-1 text-[4.5cqw] leading-none"
                >
                  👉
                </span>
              </button>
            )}
          </div>
        </div>

        <NoteStrip notes={notes} onOpen={setOpen} onFocus={goTo} />
      </main>

      <Write
        open={writing}
        onOpenChange={setWriting}
        onPost={post}
        color={paperOf(Math.max(0, ...notes.map((n) => n.id)) + 1)}
      />

      <Sheet
        open={open !== null}
        onOpenChange={(o) => !o && setOpen(null)}
        label={open ? `Note from ${open.name}` : "Note"}
      >
        {open && (
          <>
            <BigNote color={paperOf(open.id)}>
              <p className="min-h-0 flex-1 overflow-y-auto text-2xl leading-relaxed break-words whitespace-pre-wrap">
                {open.text}
              </p>
              <p className="mt-4 text-right text-lg font-bold">{open.name}</p>
            </BigNote>
            <Share note={open} />
          </>
        )}
      </Sheet>
    </>
  )
}

/** Whether the system theme is dark, kept up to date. */
function useDark() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const q = matchMedia("(prefers-color-scheme: dark)")
    const update = () => setDark(q.matches)
    update()
    q.addEventListener("change", update)
    return () => q.removeEventListener("change", update)
  }, [])
  return dark
}

/** Days to Christmas, by the visitor's own clock. */
function Countdown() {
  const [line, setLine] = useState<string | null>(null)
  useEffect(() => {
    const show = () => {
      const now = new Date()
      const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
      const y = now.getFullYear()
      if (now.getMonth() === 11 && now.getDate() === 25)
        return setLine("Merry Christmas! 🎄")
      if (now.getMonth() === 11 && now.getDate() > 25)
        return setLine("Happy holidays! ✨")
      const next = new Date(y, 11, 25)
      const days = Math.round((next.getTime() - today.getTime()) / 86400000)
      setLine(days === 1 ? "Christmas Eve! 🎅" : `${days} days to Christmas`)
    }
    show()
    const id = setInterval(show, 60000)
    return () => clearInterval(id)
  }, [])
  return (
    <p
      className={cn(
        "pointer-events-none absolute inset-x-0 top-[max(1.25rem,env(safe-area-inset-top))] z-[160] text-center text-3xl font-bold transition-opacity duration-500",
        !line && "opacity-0"
      )}
    >
      {line ?? "\u00a0"}
    </p>
  )
}

/** Shares a note's link: the share sheet on a phone, the clipboard elsewhere. */
function Share({ note }: { note: Note }) {
  const [copied, setCopied] = useState(false)
  async function share() {
    const url = `${location.origin}/n/${note.id}`
    if (navigator.share) {
      await navigator
        .share({ url, title: `A note from ${note.name}` })
        .catch(() => {})
      return
    }
    await navigator.clipboard.writeText(url)
    setCopied(true)
    setTimeout(() => setCopied(false), 1600)
  }
  return (
    <div className="mt-6 flex items-center justify-center gap-3">
      <button
        type="button"
        onClick={share}
        aria-label="Share"
        title="Share"
        className="p-2 text-5xl leading-none outline-none transition-transform hover:scale-110 active:scale-95"
      >
        🔗
      </button>
      {copied && (
        <p role="status" className="text-xl font-bold">
          Link copied
        </p>
      )}
    </div>
  )
}

/** A modal with no window chrome: the content floats on a dim night. */
function Sheet({
  open,
  onOpenChange,
  label,
  children,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  label: string
  children: React.ReactNode
}) {
  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-[200] bg-[var(--backdrop)] backdrop-blur-sm transition-opacity duration-200 data-[ending-style]:opacity-0 data-[starting-style]:opacity-0" />
        <Dialog.Popup
          aria-label={label}
          className="fixed top-1/2 left-1/2 z-[201] w-[min(92vw,26rem)] -translate-x-1/2 -translate-y-1/2 outline-none"
        >
          <Dialog.Title className="sr-only">{label}</Dialog.Title>
          {children}
          <Dialog.Close
            aria-label="Close"
            className="absolute -top-14 right-0 p-2 text-2xl leading-none transition-transform hover:scale-110 active:scale-95"
          >
            ❌
          </Dialog.Close>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

/** A full-size sticky note, the paper you read and write on. */
function BigNote({
  color,
  children,
}: {
  color: string
  children: React.ReactNode
}) {
  return (
    <div
      className="sticky-wrap pop"
      style={{ "--paper": color } as React.CSSProperties}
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
  color,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  onPost: (name: string, text: string) => Promise<string | null>
  color: string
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
    <Sheet open={open} onOpenChange={onOpenChange} label="Write a note">
      <form onSubmit={submit}>
        <BigNote color={color}>
          <label htmlFor="text" className="sr-only">
            Message
          </label>
          <textarea
            id="text"
            value={text}
            maxLength={140}
            required
            autoFocus
            onChange={(e) => setText(e.target.value)}
            className="min-h-0 w-full flex-1 resize-none bg-transparent text-2xl leading-relaxed outline-none placeholder:text-[#3a2a1a]/35"
            placeholder="Your message"
          />
          <div className="mt-4 flex items-baseline justify-end gap-2 text-lg">
            <label htmlFor="name" className="text-[#3a2a1a]/55">
              From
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
          {error && <p className="text-lg text-[var(--error)]">{error}</p>}
          <button
            type="submit"
            disabled={busy || !name.trim() || !text.trim()}
            aria-label="Stick it"
            title="Stick it"
            className="p-2 text-5xl leading-none transition-transform hover:scale-110 active:scale-95 disabled:opacity-35 disabled:grayscale"
          >
            📌
          </button>
        </div>
      </form>
    </Sheet>
  )
}

/** The star's button, a little larger than the star so it is easy to hit. */
function starBox([l, t, r, b]: number[]): React.CSSProperties {
  const pad = 0.25 * (r - l)
  return {
    left: `${(l - pad) * 100}%`,
    top: `${(t - pad) * 100}%`,
    width: `${(r - l + 2 * pad) * 100}%`,
    height: `${(b - t + 2 * pad) * 100}%`,
  }
}

/**
 * The notes as a row along the bottom. The row loops: it lays the notes out
 * enough times to fill a few screens on each side and, once a scroll
 * settles, jumps back into the middle copy. The wheel scrolls it from
 * anywhere on the page. The note in the center, or under the mouse, turns
 * the tree to it.
 */
const CARD = 132 // w-28 plus gap-5, in px

// The row only changes with the notes, not with every frame of the tree.
const NoteStrip = memo(function NoteStrip({
  notes,
  onOpen,
  onFocus,
}: {
  notes: Note[]
  onOpen: (note: Note) => void
  onFocus: (note: Note) => void
}) {
  const row = useRef<HTMLDivElement>(null)
  // Keep the bottom strip compact while leaving every note on the tree.
  // Notes are stored oldest-first, so take the newest ten and show them newest-first.
  const shown = useMemo(() => notes.slice(-10).reverse(), [notes])
  const n = shown.length
  const loops = n > 1
  const [screen, setScreen] = useState(1600)
  useEffect(() => {
    const fit = () => setScreen(window.innerWidth)
    fit()
    window.addEventListener("resize", fit)
    return () => window.removeEventListener("resize", fit)
  }, [])
  // Copies on each side of the middle one: three screens of notes.
  const side = loops ? Math.ceil((3 * screen) / (CARD * n)) + 1 : 0
  const copies = 2 * side + 1
  const settle = useRef<ReturnType<typeof setTimeout> | null>(null)
  const jumping = useRef(false)

  const copyWidth = useCallback(() => {
    const el = row.current
    if (!el || !loops) return 0
    const cards = el.children
    return (
      (cards[n] as HTMLElement).offsetLeft -
      (cards[0] as HTMLElement).offsetLeft
    )
  }, [loops, n])

  const jump = useCallback((left: number) => {
    const el = row.current!
    jumping.current = true
    el.scrollLeft = left
    requestAnimationFrame(() => (jumping.current = false))
  }, [])

  // Start in the middle copy, and stay there when notes come and go.
  useEffect(() => {
    if (loops) jump(copyWidth() * side)
  }, [loops, n, side, copyWidth, jump])

  // A vertical wheel anywhere scrolls the row. Snapping is off while the
  // wheel turns, or each small step would snap back.
  useEffect(() => {
    const onWheel = (e: WheelEvent) => {
      const el = row.current
      if (!el || document.querySelector("[role=dialog]")) return
      if (Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      e.preventDefault()
      el.style.scrollSnapType = "none"
      el.scrollLeft += e.deltaY
    }
    window.addEventListener("wheel", onWheel, { passive: false })
    return () => window.removeEventListener("wheel", onWheel)
  }, [])

  function onScroll() {
    if (jumping.current) return
    if (settle.current) clearTimeout(settle.current)
    settle.current = setTimeout(() => {
      const el = row.current
      if (!el) return
      if (el.style.scrollSnapType) {
        el.style.scrollSnapType = ""
        return // snapping back on fires one more scroll, handled then
      }
      const best = Math.round(el.scrollLeft / CARD)
      const i = Math.min(Math.max(best, 0), n * copies - 1)
      onFocus(shown[i % n])
      if (!loops) return
      const copy = Math.floor(i / n)
      if (copy !== side) jump(el.scrollLeft + (side - copy) * copyWidth())
    }, 140)
  }

  if (n === 0) return null
  return (
    <div
      ref={row}
      onScroll={onScroll}
      className="flex w-full shrink-0 snap-x snap-mandatory gap-5 overflow-x-auto px-[calc(50%-3.5rem)] pt-3 pb-6 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      {Array.from({ length: n * copies }, (_, i) => {
        const note = shown[i % n]
        const hidden = loops && Math.floor(i / n) !== side
        return (
          <button
            key={i}
            type="button"
            aria-label={`Note from ${note.name}`}
            aria-hidden={hidden || undefined}
            tabIndex={hidden ? -1 : undefined}
            onClick={() => onOpen(note)}
            onPointerEnter={(e) => e.pointerType === "mouse" && onFocus(note)}
            className="sticky-wrap block w-28 shrink-0 snap-center transition-transform hover:scale-105 active:scale-95"
            style={
              {
                "--paper": paperOf(note.id),
                "--lift": "6px",
                transform: `rotate(${tiltOf(note.id) / 3}deg)`,
              } as React.CSSProperties
            }
          >
            <span className="sticky flex aspect-square flex-col p-2.5 text-left">
              <span className="line-clamp-3 text-base leading-snug break-words">
                {note.text}
              </span>
              <span className="mt-auto truncate text-right text-sm font-bold">
                {note.name}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
})
