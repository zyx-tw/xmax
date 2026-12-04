import { timingSafeEqual } from "node:crypto"

import { addNote, deleteNote, listNotes, NAME_MAX, TEXT_MAX } from "@/lib/notes"
import { freeSpot } from "@/lib/scene"
import scene from "@/public/scene.json"

export const dynamic = "force-dynamic"

export function GET() {
  return Response.json({ notes: listNotes() })
}

// Allow a large group to share one public IP while retaining an abuse limit.
const recent = new Map<string, number[]>()
const WINDOW_MS = 60_000
const PER_WINDOW = 300

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return ""
  return value
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, max)
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const name = clean(body?.name, NAME_MAX).replace(/\n/g, " ")
  const text = clean(body?.text, TEXT_MAX)
  const frame = Number(body?.frame)
  if (!name || !text) {
    return Response.json(
      { error: "Name and text are required." },
      { status: 400 }
    )
  }
  if (!Number.isFinite(frame)) {
    return Response.json(
      { error: "The spot is not on the tree." },
      { status: 400 }
    )
  }
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    request.headers.get("x-real-ip") ??
    "local"
  const now = Date.now()
  const times = (recent.get(ip) ?? []).filter((t) => now - t < WINDOW_MS)
  if (times.length >= PER_WINDOW) {
    return Response.json(
      { error: "Wait a few seconds before the next note." },
      { status: 429 }
    )
  }
  times.push(now)
  recent.set(ip, times)
  if (recent.size > 10_000) recent.clear()
  // Allocate against the latest database state on the server, not a
  // potentially stale note list in each visitor's browser.
  const safeFrame = ((Math.round(frame) % scene.frames) + scene.frames) % scene.frames
  const spot = freeSpot(scene, safeFrame, listNotes())
  const note = addNote({ name, text, ...spot })
  return Response.json({ note }, { status: 201 })
}

function isOwner(request: Request) {
  const token = process.env.XMAX_TOKEN ?? ""
  const given =
    request.headers.get("authorization")?.replace(/^Bearer /, "") ?? ""
  if (token.length < 32 || given.length !== token.length) return false
  return timingSafeEqual(Buffer.from(given), Buffer.from(token))
}

// The owner takes a note off the tree: DELETE /api/notes?id=<id> with the token.
export function DELETE(request: Request) {
  if (!isOwner(request)) {
    return Response.json({ error: "Unauthorized." }, { status: 401 })
  }
  const id = Number(new URL(request.url).searchParams.get("id"))
  if (!Number.isInteger(id) || !deleteNote(id)) {
    return Response.json({ error: "No such note." }, { status: 404 })
  }
  return new Response(null, { status: 204 })
}
