import { addNote, listNotes, NAME_MAX, TEXT_MAX } from "@/lib/notes"

export const dynamic = "force-dynamic"

export function GET() {
  return Response.json({ notes: listNotes() })
}

// One note per client every 15 seconds keeps the tree from being flooded.
const last = new Map<string, number>()
const GAP_MS = 15_000

function clean(value: unknown, max: number) {
  if (typeof value !== "string") return ""
  return value.replace(/\s+/g, " ").trim().slice(0, max)
}

export async function POST(request: Request) {
  const body = await request.json().catch(() => null)
  const name = clean(body?.name, NAME_MAX)
  const text = clean(body?.text, TEXT_MAX)
  const theta = Number(body?.theta)
  const h = Number(body?.h)
  if (!name || !text) {
    return Response.json(
      { error: "Name and text are required." },
      { status: 400 }
    )
  }
  if (!Number.isFinite(theta) || !Number.isFinite(h) || h < 0.1 || h > 0.9) {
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
  if (now - (last.get(ip) ?? 0) < GAP_MS) {
    return Response.json(
      { error: "Wait a few seconds before the next note." },
      { status: 429 }
    )
  }
  last.set(ip, now)
  if (last.size > 10_000) last.clear()
  const note = addNote({ name, text, theta: ((theta % 360) + 360) % 360, h })
  return Response.json({ note }, { status: 201 })
}
