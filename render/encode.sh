#!/usr/bin/env bash
# Turn the rendered frames into the turntable video the page plays.
# The video is opaque H.264, which every browser decodes: the top half is
# the color premultiplied by alpha, the bottom half is the alpha as gray.
# lib/turntable.ts joins them again. A keyframe every 12 frames keeps a
# seek short when the tree is dragged.
#   render/encode.sh <frames dir> <out dir>
set -euo pipefail
src=$1 out=$2
mkdir -p "$out"
ffmpeg -v error -y -framerate 24 -i "$src/f%03d.png" \
  -filter_complex "[0:v]format=rgba,split[a][b];[a]premultiply=inplace=1,format=rgb24[c];[b]alphaextract,format=gray,format=rgb24[m];[c][m]vstack,format=yuv420p" \
  -c:v libx264 -preset slow -crf "${CRF:-23}" -g 12 -bf 0 -movflags +faststart -tag:v avc1 \
  "$out/tree.mp4"
# The first frame, shown until the video draws (and kept when WebGL is off).
# sharp keeps the alpha; ffmpeg's AVIF drops it. Run from the repo root.
node -e 'require("sharp")(process.argv[1]).avif({ quality: 50 }).toFile(process.argv[2])' \
  "$src/f000.png" "$out/poster.avif"
ls -l "$out"
