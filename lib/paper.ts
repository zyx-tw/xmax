// The colors of the paper, shared by the page and the link preview.
export const PAPER = [
  "#ffe66d",
  "#ffb3c7",
  "#b8f2a0",
  "#9fd8ff",
  "#ffc27a",
  "#d9c2ff",
]

const mod = (a: number, n: number) => ((a % n) + n) % n

// Each note takes the next color in turn, so neighbours differ.
export function paperOf(id: number) {
  return PAPER[mod(id, PAPER.length)]
}

export function tiltOf(id: number) {
  return ((id * 47) % 17) - 8
}
