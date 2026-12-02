#!/usr/bin/env bash
# Rebuild the Make it yours necklace, bracelet and bangle styles (scripts/blender/create_house_chains.py), packed like
# the other design GLBs. Needs the bpy module (Blender as a Python module). Output is committed.
set -euo pipefail
out=public/ames-engine/ames-house-styles/web; tmp=$(mktemp -d); mkdir -p "$out"
build() { python3 scripts/blender/create_house_chains.py "$1" "$2" "$tmp/$1-$2.glb" > /dev/null 2>&1; node scripts/pack-design-glb.mjs "$tmp/$1-$2.glb" "$out/$1-$2.glb" > /dev/null; echo "$1 $2"; }
for style in bracelet-tennis bracelet-prong bracelet-bezel bracelet-delicate bangle-claw bangle-channel; do
  for shape in round princess pear; do build "$style" "$shape"; done
done
for style in bangle-pave bangle-fancy necklace-prong necklace-rubover necklace-bowtie necklace-illusion necklace-cluster; do build "$style" round; done
rm -rf "$tmp"
