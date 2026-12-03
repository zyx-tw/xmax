# xmax

A Christmas tree at xmax.zyx.tw where anyone writes a sticky note, signs it with a nickname and sticks it on the tree. Press the star to write. The tree turns as you drag it, and every note opens to be read.

## Features

- A low-poly snow field with the tree, a toy train, heaps of presents, a snowman and a reindeer, pre-rendered as a 120-frame turntable, so it runs on any phone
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

It writes `f00.png` to `f119.png` and `scene.json` (camera and the tree's radius at each angle and height). Convert the frames to AVIF (quality 50; WebP bands the soft alpha of the fading field) into `public/frames/` and copy `scene.json` to `public/`.

## Deploy

ci builds the image in the pull request; a merge to main ships it to VM 117 through land (`.github/workflows/release.yml`). The stack lives in `/opt/xmax` with `compose.yaml` and `.env` (see `.env.example`).

## Credits

- 3D models: [Holiday Kit](https://kenney.nl/assets/holiday-kit) by Kenney, CC0.
