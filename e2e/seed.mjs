// Puts sample notes on a running dev server, so the tree and the row have
// something to show: node e2e/seed.mjs [url]
// It does nothing when the tree already has notes.
const url = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "")
const WISHES = [
  ["Emma", "May your Christmas be filled with little moments of joy! 🎄"],
  ["Liam", "Wishing you warmth, laughter, and wonderful memories. ✨"],
  ["Olivia", "May hope shine brightly in your heart this Christmas! ⭐"],
  ["Noah", "Sending you peace, love, and a little Christmas magic. 🎁"],
  ["Ava", "May your heart find joy in giving and receiving love. ❤️"],
  ["Lucas", "Keep dreaming, keep smiling, and have a merry Christmas! ❄️"],
  ["Mia", "Take a breath, slow down, and enjoy the wonder of Christmas. ☕"],
  ["Ethan", "All I want for Christmas is… more cookies! 🍪"],
]

const { notes } = await (await fetch(`${url}/api/notes`)).json()
if (notes.length) {
  console.log(`${notes.length} notes already on the tree; nothing to do`)
  process.exit(0)
}
for (const [i, [name, text]] of WISHES.entries()) {
  const res = await fetch(`${url}/api/notes`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      name,
      text,
      theta: (i * 47) % 360,
      h: 0.2 + (i % 6) * 0.1,
    }),
  })
  if (!res.ok) throw new Error(`POST ${res.status}: ${await res.text()}`)
}
console.log(`${WISHES.length} notes on the tree`)
