#!/bin/bash
# The Kids and Seniors ranges' own designs (22 Dec 2026): build, check for casting, pack, pair the earrings, add their
# backs, and build the two watches. BLENDER_PY: a Python with bpy, JewelCraft and shapely.   scripts/build-generations.sh
set -euo pipefail; cd "$(dirname "$0")/.."; PY=${BLENDER_PY:-/tmp/bpy13/bin/python}; D=public/atelier/designs; tmp=$(mktemp -d)
"$PY" scripts/blender/order/generations_to_app.py "$@" 2>&1 | grep -E "^wrote|^FAIL" || true
[ $# -gt 0 ] || for w in easy:S18:S18-easy-read-watch first:K17:K17-first-watch; do IFS=: read -r v c f <<< "$w"; mkdir -p "$D/$c"
  AMES_WATCH=$v "$PY" scripts/blender/create_w2_square_boutique.py "$D/$c/$f.glb" > /dev/null 2>&1; done
for c in ${@:-K9 K10 K11 K12 K13 K14 K15 K16 K17 S10 S11 S12 S13 S14 S15 S16 S17 S18}; do f=$(ls $D/$c/*.glb)
  node scripts/pack-design-glb.mjs "$f" "$tmp/x.glb" > /dev/null; mv "$tmp/x.glb" "$f"
  case $c in K10|K15|S10) node scripts/pair-earrings.mjs "$f";; esac; done
node scripts/earrings/add-backs.mjs; rm -rf "$tmp"
