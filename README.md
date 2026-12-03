# xmax

A Christmas tree at xmax.zyx.tw where anyone writes a sticky note, signs it with a nickname and sticks it on the tree. Press the star to write. The tree turns as you drag it, and every note opens to be read.

## Features

- A low-poly snow field with the tree, a toy train, heaps of presents, a snowman and a reindeer, with its lighting baked in Blender and drawn live with three.js, so any phone turns it at full frame rate
- The field fades out toward the edge of the picture, into a page that follows the system light or dark theme
- Notes placed on the tree surface: each keeps an angle and a height, and the page projects it onto the frame shown
- A nickname remembered in the browser, no sign-in
- Every note in a looping row along the bottom; the note that settles in the center turns the tree to it, and a tap opens it
- At most 10 notes a minute from one address
- The owner deletes a note with `DELETE /api/notes?id=<id>` and the `XMAX_TOKEN` bearer token

## Development

```sh
bun install
bun run dev
```

Notes go to `data/xmas.db` (`DATA_DIR` moves it).

## The tree

`render/scene.py` builds the scene in Blender from the Kenney Holiday Kit and renders the turntable:

```sh
blender -b --factory-startup --python render/scene.py -- full <out>
```

The `bake` mode bakes the lighting instead, for the page:

```sh
FRAMES=360 blender -b --factory-startup --python render/scene.py -- bake <out>
```

It joins the props into one mesh, bakes them and the star into `atlas.png` and the ground into `ground.png`, and exports `scene.glb` with only geometry and the bake UVs. Convert both images to WebP (quality 85) into `public/3d/` with `scene.glb`, and copy `scene.json` to `public/`. `lib/diorama.ts` draws it unlit, fades the ground into the page and turns the star back so it always faces the camera; the notes are placed from `scene.json` as before.

## Deploy

ci builds the image in the pull request; a merge to main ships it to VM 117 through land (`.github/workflows/release.yml`). The stack lives in `/opt/xmax` with `compose.yaml` and `.env` (see `.env.example`).

## Credits

- 3D models: [Holiday Kit](https://kenney.nl/assets/holiday-kit) by Kenney, CC0.
