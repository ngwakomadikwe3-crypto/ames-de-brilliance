#!/bin/bash
# One command for a house collection's photographs: export from the running app, render every case colour in Blender,
# render each piece close up for the zoom, and publish into public/collections/photos.
#   scripts/collection-photos/make.sh [ids] [modes]      e.g.  make.sh the-house-suite stands
# Needs: the app running (npm run dev, BASE below), Blender's Python (BLENDER_PY), Chrome for Playwright.
# Env: BASE (http://127.0.0.1:3100), BLENDER_PY (/tmp/bpy13/bin/python), WORK (/tmp/ames-photo), RES 1500, SPP 40, CLOSE 1100.
set -euo pipefail
cd "$(dirname "$0")/../.."
IDS=${1:-the-house-suite,the-everyday-suite}; MODES=${2:-stands,open}
BASE=${BASE:-http://127.0.0.1:3100}; PY=${BLENDER_PY:-/tmp/bpy13/bin/python}; WORK=${WORK:-/tmp/ames-photo}
RES=${RES:-1500}; SPP=${SPP:-40}; CLOSE=${CLOSE:-1100}; OUT="$WORK/out"; mkdir -p "$OUT"
node scripts/collection-photos/export.mjs "$WORK" "$BASE" "$IDS" "$MODES"
for id in ${IDS//,/ }; do for mode in ${MODES//,/ }; do
  "$PY" scripts/blender/collection_photo.py "$WORK/$id-$mode.glb" "$OUT" --res "$RES" --spp "$SPP" --close "$CLOSE" 2>&1 | grep -E "^the-|^close|Error|Traceback" || true
done; done
python3 scripts/collection-photos/publish.py "$OUT"
echo "published: public/collections/photos"
