"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { BottomCorners, cornerLink, LegalLinks, TopCorners } from "./corners"
import { Button } from "./ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "./ui/dialog"
import { Input } from "./ui/input"
import { Label } from "./ui/label"
import { Textarea } from "./ui/textarea"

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

const PAPER = ["#fde68a", "#fbcfe8", "#bbf7d0", "#bae6fd", "#ddd6fe", "#fed7aa"]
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
      <TopCorners
        fade
        nav={
          <button
            type="button"
            className={cornerLink}
            onClick={() => setListing(true)}
          >
            全部 {notes.length}
          </button>
        }
      />
      <main className="flex min-h-svh flex-col items-center justify-center gap-6 px-(--gutter) pt-16 pb-20">
        <h1 className="sr-only">聖誕樹</h1>
        {/* On a phone the view crops into the tree so notes stay big enough to tap. */}
        <div
          className="stage-crop relative isolate aspect-[4/5] w-[calc(100%+2*var(--gutter))] cursor-grab touch-pan-y overflow-hidden select-none active:cursor-grabbing sm:aspect-square sm:w-[min(100%,calc(100svh-11rem))] sm:overflow-visible"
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
                "absolute inset-0 size-full transition-opacity duration-500",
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
                      note.id === fresh &&
                        "motion-safe:animate-in motion-safe:duration-500 motion-safe:fade-in motion-safe:zoom-in-150"
                    )}
                    style={{
                      left: `${p.x * 100}%`,
                      top: `${p.y * 100}%`,
                      zIndex: Math.round(p.facing * 100),
                      opacity: vis,
                    }}
                  >
                    <span
                      className="block size-[3.4cqw] min-h-3.5 min-w-3.5 shadow-[0_2px_3px_rgb(0_0_0/0.25)]"
                      style={{
                        background: paperOf(note.name),
                        transform: `scale(${scale}) scaleX(${0.4 + 0.6 * p.facing}) rotate(${tiltOf(note.id)}deg)`,
                      }}
                    />
                  </button>
                )
              })}
          </div>
        </div>
        <Button onClick={() => setWriting(true)}>寫便利貼</Button>
      </main>
      <BottomCorners fade links={<LegalLinks />} />

      <Write open={writing} onOpenChange={setWriting} onPost={post} />

      <Dialog open={open !== null} onOpenChange={(o) => !o && setOpen(null)}>
        <DialogContent>
          {open && (
            <>
              <DialogHeader>
                <DialogTitle>{open.name}</DialogTitle>
                <DialogDescription>
                  {new Date(open.createdAt).toLocaleString("zh-TW", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  })}
                </DialogDescription>
              </DialogHeader>
              <p
                className="p-5 text-body break-words whitespace-pre-wrap text-neutral-900"
                style={{ background: paperOf(open.name) }}
              >
                {open.text}
              </p>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={listing} onOpenChange={setListing}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>全部便利貼</DialogTitle>
          </DialogHeader>
          {notes.length === 0 ? (
            <p className="text-muted-foreground">還沒有便利貼</p>
          ) : (
            <ul className="-mx-2 flex flex-col">
              {[...notes].reverse().map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    className="flex w-full items-start gap-3 px-2 py-2 text-left hover:bg-muted"
                    onClick={() => {
                      setListing(false)
                      goTo(note)
                      setTimeout(() => setOpen(note), 700)
                    }}
                  >
                    <span
                      className="mt-1.5 size-3 shrink-0"
                      style={{ background: paperOf(note.name) }}
                    />
                    <span className="min-w-0">
                      <span className="block text-muted-foreground">
                        {note.name}
                      </span>
                      <span className="block truncate">{note.text}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </DialogContent>
      </Dialog>
    </>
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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>寫便利貼</DialogTitle>
        </DialogHeader>
        <form id="write" onSubmit={submit} className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <Label htmlFor="name">暱稱</Label>
            <Input
              id="name"
              value={name}
              maxLength={20}
              required
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="text">內容</Label>
            <Textarea
              id="text"
              value={text}
              maxLength={140}
              rows={4}
              required
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          {error && <p className="text-destructive">{error}</p>}
        </form>
        <DialogFooter>
          <Button
            type="submit"
            form="write"
            disabled={busy || !name.trim() || !text.trim()}
          >
            貼上
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
