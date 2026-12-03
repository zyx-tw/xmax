---
id: native-form-controls
engine: grep
files: ["**/*.{tsx,jsx}"]
exclude: ["components/ui/**", "**/components/ui/**", "**/*.test.*"]
pattern: "<(select|textarea)\\b"
requires: "components/ui"
source: shared rule native-form-controls; xmax keeps no design system (Loki, 2026-12-03: not ui.zyx.tw)
---

This site has no `components/ui/`: its notes are styled paper, not the
design system's controls. The rule applies again only if the repo adds
`components/ui/`.

## Bad

A repo with `components/ui/textarea.tsx` that writes `<textarea>` by hand.

## Good

This repo's note body, a native `<textarea>` styled as the paper itself.
