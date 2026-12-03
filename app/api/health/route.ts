import { ping } from "@/lib/notes"

export const dynamic = "force-dynamic"

export function GET() {
  ping()
  return new Response("ok", { headers: { "cache-control": "no-store" } })
}
