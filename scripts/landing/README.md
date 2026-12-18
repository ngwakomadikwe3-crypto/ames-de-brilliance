# Landing hero rings

The hero on `/` is a live ring in the app's own 3D viewer, on the app's own silk. Each silk has its own ring (cut, diamond
colour, metal): the looks are in `src/lib/landing-backgrounds.ts`.

1. Build the models: `node --experimental-strip-types --import ./scripts/ts-resolve.mjs scripts/landing/build-rings.mjs`
2. Start the dev server on port 3100 and take the matching stills (shown first, and wherever 3D cannot run):
   `python3 scripts/landing/ring_stills.py`
3. `npm run test:landing`
