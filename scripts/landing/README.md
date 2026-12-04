# Landing hero film

The hero film on `/` is the pavé solitaire turned in the app's own 3D engine, set on the app's emerald silk.

1. Start the dev server (port 3100), then render one full turn as transparent frames through the finish lab:
   `python3 scripts/landing/turnframes.py /tmp/ring /ames-engine/demo-pave-solitaire/web/solitaire-v4.glb 384`
   (split the range across processes with the start/end arguments: `... 384 three_quarter 0 192`).
2. Compose them on the silk, wide and tall:
   `python3 scripts/landing/compose_hero.py /tmp/ring /tmp/hw wide` and `... /tmp/ht tall`
3. Encode (24 fps, 16 s, seamless loop):
   `ffmpeg -framerate 24 -i /tmp/hw/c%04d.png -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -an public/landing/hero-wide.mp4`
   `ffmpeg -framerate 24 -i /tmp/ht/c%04d.png -vf scale=720:1280 -c:v libx264 -preset slow -crf 26 -pix_fmt yuv420p -movflags +faststart -an public/landing/hero-tall.mp4`
4. Posters are frame 0: `hero-wide.webp` (1920×1080) and `hero-tall.webp` (720×1280).
