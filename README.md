<div align="center">

<h1>xmax</h1>

<p><strong>A shared Christmas tree where anyone sticks a note.</strong></p>

[![CI](https://img.shields.io/github/actions/workflow/status/zyx1121/xmax/ci.yml?branch=main&style=flat-square&label=CI)](https://github.com/zyx1121/xmax/actions)

</div>

![The tree](app/opengraph-image.jpg)

Open [xmax.zyx.tw](https://xmax.zyx.tw), press the star, write a note and sign it with a nickname. The note sticks to the tree for everyone, and its own link shares it.

## Features

- **Turn the tree**: drag it, or let it turn by itself; the scene is baked in Blender and drawn live with three.js, so phones turn it at full frame rate
- **Write a note**: press the star; the nickname is kept in the browser, with no sign-in
- **Read every note**: a looping row along the bottom turns the tree to the note in the center, and a tap opens it
- **Share a note**: each note has its own address, `/n/<id>`, with a preview picture of the note for chat apps
- **See it at night**: the page follows the system theme, and in the dark the tree dims and its lights twinkle
- **Count the days**: the top of the page counts down to Christmas by your own clock

## Quick start

```sh
bun install
bun run dev
```

Open http://localhost:3000 and the tree loads; notes go to `data/xmas.db`.

## Usage

- **Write**: press the star (or the 👉 pointing at it), type, then press 📌.
- **Share**: open a note and press 🔗; a phone opens its share sheet, a desktop copies the link.
- **Delete a note** (owner only): `curl -X DELETE "https://xmax.zyx.tw/api/notes?id=<id>" -H "authorization: Bearer $XMAX_TOKEN"`.

## Configuration

| Key                      | Sets                                                                           | Default                        |
| ------------------------ | ------------------------------------------------------------------------------ | ------------------------------ |
| `XMAX_TOKEN`             | Bearer token that may delete notes, 32+ characters; deleting is off when empty | empty                          |
| `DATA_DIR`               | Directory of the SQLite file `xmas.db`                                         | `data/` (`/data` in the image) |
| `XMAX_VERSION`           | Image tag that `compose.yaml` runs                                             | `latest`                       |
| `XMAX_BIND`, `XMAX_PORT` | Address and port the container publishes                                       | `127.0.0.1`, `3000`            |

## How it works

```mermaid
flowchart LR
  K[Holiday Kit models] --> B[render/scene.py in Blender] --> P[public/3d and scene.json]
  P --> T[lib/diorama.ts with three.js]
  DB[(SQLite notes)] --> API[app/api/notes] --> T
```

Blender bakes all the lighting into two textures, so the page draws the scene unlit and any angle is one frame away. Each note keeps an angle and a height on the tree; `lib/scene.ts` projects it onto the view with the camera from `scene.json`. The server holds only `XMAX_TOKEN`, which deletes notes.

## For AI agents

Facts for coding agents and LLM tools. The rules for changing the code are in [AGENTS.md](AGENTS.md).

- **Summary**: a public Christmas tree web page where visitors stick notes, with share links
- **Type**: web
- **Interfaces**: HTTP `https://xmax.zyx.tw`: `GET`, `POST` and `DELETE /api/notes`, `GET /api/health`, pages `/` and `/n/<id>`
- **Install**: `bun install`
- **Run**: `bun run dev`
- **Verify**: `curl -s localhost:3000/api/health` prints `ok`
- **Config**: `XMAX_TOKEN`, `DATA_DIR`
- **Secrets**: `XMAX_TOKEN` in the server's `/opt/xmax/.env`
- **Limits**: at most 10 notes a minute from one address; 140 characters a note, 20 a name

## Development

```sh
git clone https://github.com/zyx1121/xmax && cd xmax
bun install
bun run typecheck && bun run lint
```

CI runs the typecheck and lint, builds the image in the pull request and runs `deploy/smoke.sh` against it.

### Change it with Codex

[docs/codex.md](docs/codex.md) walks someone who does not write code through changing the site with Codex: set up once, describe the change, merge the pull request. `.codex/setup.sh` prepares the container, and AGENTS.md tells Codex how to work.

### Check the page

`bun run shots [url] [prefix]` drives a headless Chromium (`playwright-core`; set `CHROME` to its path) through light and dark, desktop and phone. It saves the home view, the row after a scroll and the write dialog, and prints whether the page scrolls and how many lights show.

```sh
CHROME=$(which chromium) bun run shots http://localhost:3000/ /tmp/xmax
```

Headless Chromium draws WebGL only with SwiftShader, which the script turns on. To measure frame times, use a real GPU.

### Change the scene

`render/scene.py` builds the diorama from the [Holiday Kit](https://kenney.nl/assets/holiday-kit) GLB files in `render/glb/` (`KIT` moves them) and needs a Blender with an NVIDIA GPU (OptiX).

1. Check the look: `blender -b --factory-startup --python render/scene.py -- preview render/out` renders 4 angles.
2. Bake: `blender -b --factory-startup --python render/scene.py -- bake render/out` writes `atlas.png`, `ground.png`, `scene.glb` and `scene.json`.
3. Publish: `bun run publish-bake render/out` turns the textures into WebP in `public/3d/` and copies the rest.

`BAKE_SAMPLES` (256), `ATLAS` (4096), `FIELD_FROM` and `FIELD_TO` tune the bake.

### Deploy

A merge to main ships the image built in the pull request to VM 117 through land (`.github/workflows/release.yml`); `deploy/carrel-start.sh` points the Compose stack in `/opt/xmax` at the new image.

## Credits

- 3D models: [Holiday Kit](https://kenney.nl/assets/holiday-kit) by Kenney, CC0.
