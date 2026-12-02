#!/usr/bin/env bash
# Rebuild the Make it yours wedding bands (scripts/blender/create_wedding_bands.py): every style and width, packed
# like the other design GLBs. Needs the bpy module (Blender as a Python module). Output is committed.
set -euo pipefail
out=public/ames-engine/ames-wedding-bands/web; tmp=$(mktemp -d); mkdir -p "$out"
for style in women-diamond-set women-vintage women-gemstone men-diamond-set men-gemstone; do
  for width in 2 2.5 3 4 5; do
    python3 scripts/blender/create_wedding_bands.py "$style" "$width" "$tmp/$style-$width.glb" > /dev/null
    node scripts/pack-design-glb.mjs "$tmp/$style-$width.glb" "$out/$style-$width.glb" > /dev/null
    echo "$style $width mm"
  done
done
rm -rf "$tmp"
