// Puts sample notes on a running dev server, so the tree and the row have
// something to show: node e2e/seed.mjs [url]
// It does nothing when the tree already has notes.
const url = (process.argv[2] ?? "http://localhost:3000").replace(/\/$/, "")
const WISHES = [
  ["Emma", "Merry Christmas and a happy new year! 🎄"],
  ["Liam", "Wishing you a cozy holiday full of joy."],
  ["Olivia", "May all your wishes come true ✨"],
  ["Noah", "Peace, love and lots of cookies 🍪"],
  ["Ava", "Thank you for a wonderful year!"],
  ["Lucas", "Let it snow, let it snow ❄️"],
  ["Mia", "Eat well, sleep well, and rest well this holiday."],
  ["Ethan", "Ho ho ho! Santa, I've been good this year 🎅"],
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
