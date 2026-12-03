import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { Tree } from "@/components/tree"
import { getNote, listNotes } from "@/lib/notes"
import scene from "@/public/scene.json"

// One note's own address: the tree, turned to the note, with it open.
export const dynamic = "force-dynamic"

type Props = { params: Promise<{ id: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const note = getNote(Number((await params).id))
  if (!note) return {}
  const title = `A note from ${note.name}`
  return {
    title,
    description: note.text,
    openGraph: { title, description: note.text },
    twitter: { card: "summary_large_image", title, description: note.text },
  }
}

export default async function NotePage({ params }: Props) {
  const id = Number((await params).id)
  const initial = listNotes().map((note) => ({ ...note }))
  if (!initial.some((note) => note.id === id)) redirect("/")
  return <Tree scene={scene} initial={initial} openId={id} />
}
