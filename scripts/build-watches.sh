#!/usr/bin/env bash
# The house watches, built in Blender: W1 The Classic Pavé, W2 The Square Boutique and the AMES iced watch (W2's
# case and parts, AMES_WATCH=iced). Shared parts: scripts/blender/ames_watch_parts.py (tapered bracelet, end links,
# the AMES mark, the date wheel, two-tone hands, the engraved screw-down back and clasp).
#   bash scripts/build-watches.sh            (then the tiles and poster: see scripts/blender/render_watch_poster.py
#                                              or capture the engine with /dev/finish-lab?bare=1)
set -euo pipefail
tmp=$(mktemp -d)
python3 scripts/blender/create_w1_classic_pave.py "$tmp/W1.glb" > /dev/null 2>&1
python3 scripts/blender/create_w2_square_boutique.py "$tmp/W2.glb" > /dev/null 2>&1
AMES_WATCH=iced python3 scripts/blender/create_w2_square_boutique.py "$tmp/ICED.glb" > /dev/null 2>&1
# the Gemstones catalogue's case shapes: the rectangle and a slimmer, taller rectangle, white, set by ?gem=
AMES_WATCH=rect python3 scripts/blender/create_w2_square_boutique.py "$tmp/RECT.glb" > /dev/null 2>&1
AMES_WATCH=slim python3 scripts/blender/create_w2_square_boutique.py "$tmp/SLIM.glb" > /dev/null 2>&1
# the made-to-order watches of Dec 2026: the same case parts in four new shapes (NEW in the script)
for w in oval:W3:W3-oval-watch cushion:W4:W4-emerald-cushion-watch deco:W5:W5-deco-watch snow:W6:W6-snow-watch; do
  IFS=: read -r v c f <<< "$w"; mkdir -p "public/atelier/designs/$c"
  AMES_WATCH=$v python3 scripts/blender/create_w2_square_boutique.py "$tmp/$c.glb" > /dev/null 2>&1
  node scripts/pack-design-glb.mjs "$tmp/$c.glb" "public/atelier/designs/$c/$f.glb" > /dev/null
done
node scripts/finish-watch-gems.mjs "$tmp/ICED.glb" > /dev/null
node scripts/pack-design-glb.mjs "$tmp/W1.glb" public/atelier/designs/W1/W1-classic-pave-watch.glb > /dev/null
node scripts/pack-design-glb.mjs "$tmp/W2.glb" public/atelier/designs/W2/W2-square-boutique-watch.glb > /dev/null
node scripts/pack-design-glb.mjs "$tmp/ICED.glb" public/ames-engine/ames-iced-watch/web/watch-iced-v2.glb > /dev/null
node scripts/pack-design-glb.mjs "$tmp/RECT.glb" public/ames-engine/ames-iced-watch/web/watch-gem-rect-v2.glb > /dev/null
node scripts/pack-design-glb.mjs "$tmp/SLIM.glb" public/ames-engine/ames-iced-watch/web/watch-gem-slim-v2.glb > /dev/null
# case backs satin, not mirror (a mirror back read as dark glass)
node scripts/finish-watch-backs.mjs > /dev/null
ls -la public/atelier/designs/W1/W1-classic-pave-watch.glb public/atelier/designs/W2/W2-square-boutique-watch.glb public/ames-engine/ames-iced-watch/web/watch-iced-v2.glb public/ames-engine/ames-iced-watch/web/watch-gem-*.glb | awk '{print $5, $9}'
rm -rf "$tmp"
