import { mkdirSync } from "node:fs"
import path from "node:path"
import { DatabaseSync } from "node:sqlite"

export type Note = {
  id: number
  name: string
  text: string
  theta: number
  h: number
  createdAt: string
}

export const NAME_MAX = 20
export const TEXT_MAX = 140

let db: DatabaseSync | undefined

function open() {
  if (db) return db
  const dir = process.env.DATA_DIR ?? path.join(process.cwd(), "data")
  mkdirSync(dir, { recursive: true })
  db = new DatabaseSync(path.join(dir, "xmas.db"))
  db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS notes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      text TEXT NOT NULL,
      theta REAL NOT NULL,
      h REAL NOT NULL,
      created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
    );
  `)
  return db
}

export function listNotes(): Note[] {
  return open()
    .prepare(
      "SELECT id, name, text, theta, h, created_at AS createdAt FROM notes ORDER BY id"
    )
    .all() as Note[]
}

export function addNote(n: Omit<Note, "id" | "createdAt">): Note {
  return open()
    .prepare(
      "INSERT INTO notes (name, text, theta, h) VALUES (?, ?, ?, ?) RETURNING id, name, text, theta, h, created_at AS createdAt"
    )
    .get(n.name, n.text, n.theta, n.h) as Note
}

export function deleteNote(id: number) {
  return open().prepare("DELETE FROM notes WHERE id = ?").run(id).changes > 0
}

export function ping() {
  open().prepare("SELECT 1").get()
}

export function getNote(id: number): Note | undefined {
  const row = open()
    .prepare(
      "SELECT id, name, text, theta, h, created_at AS createdAt FROM notes WHERE id = ?"
    )
    .get(id) as Note | undefined
  // node:sqlite rows have a null prototype, which React will not pass on.
  return row && { ...row }
}
