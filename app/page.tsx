import { Tree } from "@/components/tree"
import { listNotes } from "@/lib/notes"
import scene from "@/public/scene.json"

// The notes come with the page, so the row is there on the first paint.
export const dynamic = "force-dynamic"

export default function Page() {
  // node:sqlite rows have a null prototype, which React will not pass on.
  const initial = listNotes().map((note) => ({ ...note }))
  return <Tree scene={scene} initial={initial} />
}
