# Phones HOUSEofAMES supports

Set 22 December 2026. This is the standard: new features are built to it, and it changes only on the owner's say.
`src/lib/device-level.ts` enforces it, `scripts/test-device-level.mjs` holds the phones below to their level. Change all three together.

The browser must be Chrome 111+ or Safari 16.4+ (what Next.js 16 supports). 3 GB of memory or more is assumed.

| Level | What the customer gets | Phones |
|---|---|---|
| **1. Full** | Everything: live 3D at best quality, zoom, and the light-traced Photograph | **iPhone** 11 and newer, SE (2020 and 2022), on iOS 17+. **Samsung** Galaxy S21 and newer; A55 and A56; Z Flip3 / Z Fold3 and newer. **Google** Pixel 6 and newer |
| **2. Standard** | Live 3D and zoom at a lighter setting; house collections as photographs. No Photograph button | **Samsung** Galaxy A26, A34, A35, A36, A53, A54, A73. **iPhone** 8, 8 Plus and X (iOS 16.4+) |
| **3. Pictures** | Whole shop and Chat; collections as photographs or pictures. Single pieces still turn in 3D, slower | **Samsung** Galaxy A16 and below. **Tecno** Spark and Pop, and other phones with a Mali-G57 or smaller chip |
| **Not supported** | May not open | iPhone 7 and older, any phone whose browser is older than the versions above |

Phones not named (Huawei, Xiaomi, Tecno Camon and Phantom, others) are placed by their graphics chip, by the same rule.

A website cannot read a phone's model. Android gives the graphics chip; iPhones give only the iOS version. So an iPhone XS or
XR on iOS 17+ is also given level 1, though it is not on the list we promise.

## Test on real phones before promising the list

One phone from each line: iPhone 11, Galaxy A55, Galaxy A54, Galaxy A16 or a Tecno Spark. For each: open a collection in 3D and turn
it for 30 seconds; zoom into the hair pin; on level 1, take a Photograph. It passes if turning stays smooth, nothing reloads,
and the Photograph finishes within 45 seconds without grain. A phone that fails moves down one level.
