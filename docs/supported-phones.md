# Phones HOUSEofAMES supports

Set 22 December 2026. This is the standard: new features are built to it, and it changes only on the owner's say.
`src/lib/device-level.ts` enforces it, `scripts/test-device-level.mjs` holds the phones below to their level. Change all three together.

The browser must be Chrome 111+ or Safari 16.4+ (what Next.js 16 supports). 3 GB of memory or more is assumed.

**High-end phones only (owner's decision, 22 December 2026).** The shop opens on:

- **iPhone** 11 and newer, SE (2020 and 2022), on iOS 17+
- **Samsung** Galaxy S21 and newer; A55 and A56; Z Flip3 / Z Fold3 and newer
- **Google** Pixel 6 and newer
- other phones with an equal or better graphics chip, and computers

Any other phone sees a page saying so, with the House's WhatsApp. A customer's account, cart, orders and quotes, the legal
pages, sign-in and the staff and jeweller workspaces still open on any phone (`src/lib/phone-gate.ts`).

Examples of phones turned away: Galaxy A54, A53, A36, A35, A34, A26, A16 and below; Tecno Spark and Pop; iPhone X and older.
A phone whose chip the app does not recognise is let in: it is most likely newer than this list.

A website cannot read a phone's model. Android gives the graphics chip; iPhones give only the iOS version. So an iPhone XS or
XR on iOS 17+ is also let in, though it is not on the list we promise.

## Test on real phones before promising the list

iPhone 11 and Galaxy A55 are the weakest phones let in, so they decide the line. On each: turn a collection for 30 seconds, zoom into
the hair pin, take a Photograph. It passes if turning stays smooth, nothing reloads, and the Photograph finishes within 45 seconds
without grain. If one fails, the line moves up. Also open the shop on a Galaxy A54 or a Tecno Spark: it must show the page above.
