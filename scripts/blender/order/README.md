# AMES Order Templates: custom-by-order jewellery in Blender + JewelCraft

You build every piece from an **order spec**: the piece, the UK/SA ring size, the stone, the prongs and the metal.
The spec is the template. To change an order, change the spec and build again; never edit the mesh by hand.
Stones, prongs and seats come from **JewelCraft** (free, GPL). The shanks, galleries, halos, bails and signet faces are
swept from millimetre profiles. Every build is checked for casting and exported as a watertight STL with an order sheet.

Works in **Blender 4.5 or newer** (built and tested on 5.3) with **JewelCraft 3.0+**.

## 1. Install (once)

1. In Blender, go to **Edit > Preferences > Get Extensions**, search **JewelCraft** and click Install.
   (Offline: drag `jewelcraft-3.0.1.zip` onto Blender.)
2. Drag **`ames_order-1.0.0.zip`** onto Blender, or use Preferences > Add-ons > ▾ > Install from Disk.
3. Open the 3D view sidebar (**N**) and select the **AMES Order** tab.

The first build sets the scene to millimetres for you (Metric, Unit Scale **0.001**, Length **mm**, Mass **g**).
This is the setting JewelCraft expects: in a metre-scale scene its prongs come out thousands of millimetres wide.

## 2. Making an order (in Blender)

1. In the AMES Order panel, pick the piece, metal, size, stone, prongs and shank.
2. Click **Build piece**. The panel shows **READY for the caster** or **FIX BEFORE SENDING**, with the reasons.
3. Fill in Order and Export folder, then click **Export for caster**. You get:
   - `order-cast.stl`: the metal only, in mm, one watertight solid, re-read and verified after writing;
   - `order-post-solder.stl` (studs only): the post, to be soldered rather than cast;
   - `order-preview.glb`: the metal with stones, for showing the client or the app;
   - `order.txt` and `order.json`: the order sheet (size, inner diameter, weight in your metal and every other,
     resin weight, carats, check results, sprue hint, the rules used);
   - `order.blend`: the editable build;
   - `order-photo.png` (with `--photo`, or **Studio photo** ticked): a studio photograph on a transparent
     background, made with the AMES photo studio (Cycles, the same light tent as the app).

### Render and manufacturing geometry

One order, one shape, in two states of work. The casting *is* the ring the app shows, before the bench has finished it:

- **Manufacturing** (the default, what goes to the caster): the claws stand straight up past the stone for the setter to
  cut, fold and file; collars keep a full wall and a straight lip; halo rims are 0.15 mm fuller each side to polish back;
  signet rims are eased inside. Nothing is bright-cut. Every casting check must pass.
- **Render** (`"render": true`, what the app shows): the piece as it leaves the setter: fine claw tips over the girdle,
  thinned collars, bright-cut grooves along every pavé row and round every halo.

`cast_matches_app.py OUT_DIR [R1 R5 ...]` proves it for the rings: it builds both for every choice in the shop, runs the
casting checks, reads the STL back, and fails if a stone sits anywhere else. With `--weights` it writes the casting's
weight into each published model. Run it after any change to a ring's shape, and rebuild the published models too.

### Cathedral shoulders and pavé

- `"cathedral": true` (solitaire and halo): the band rises in two arches into the head (RhinoArtisan's Advanced
  Cathedral). On a halo the arches tuck under the frame's outer edge and the halo stones turn half a stone so the arches
  land between seats.
- `"pave_shoulders": true` with `"pave": {"melee": 1.2, "arc_deg": 190}`: a row of melee down each shoulder, clear of
  the head, and beyond the arches' feet when there is a cathedral.
- Bands take a row of diamonds with `"row": {"melee": 1.5, "arc_deg": 40}` (five) or `78` (nine).
- Signets take stones with `"signet": {"stones": {"centre": 6.0, "halo": 1.4}}` (or `"border"`).

### The finish

Every template is built for a finished look, not a clay model:

- **Metal:** polished yellow, white or rose gold, platinum or silver, picked by the order's metal. Shanks have
  softly rounded edges (no knife edges to file off after casting); bands have a comfort-fit, rounded section.
- **Stones:** refracting diamond (or the coloured stone named in the order) with real dispersion.
- **Heads:** prongs rise from a smooth oval base ring that sits on the shank, so there is no sliver to clean up.
- **Studs:** the head sits on a solder pad; the post (`order-post-solder.stl`) is soldered to the pad.
- **Pendants:** the bail is joined to the base ring by a short 0.8 mm link at the point with the most room
  between prongs, so it never touches a stone.

## 3. Making orders from a terminal (batch)

```
blender -b --python order_build.py -- specs/solitaire.json out/ client-0412
blender -b --python order_build.py -- specs/solitaire.json out/ client-0412 --photo   # plus a studio photograph
blender -b --python order_batch.py -- specs/solitaire.json out/ --sizes H,J,L,N,P,R,T,V
blender -b --python order_batch.py -- specs/halo.json out/ --orders orders-example.csv
```

`summary.csv` lists every order with its weight, thinnest wall, prong size and READY / NO. The exit code is 2 if
any order failed, so a script can stop before anything goes to the caster.

## 4. The templates

| piece | what it builds | spec keys |
|---|---|---|
| `solitaire` | centre stone in claw/round prongs, two-rail gallery, cathedral basket legs onto the shank | `stone`, `prongs`, `shank` |
| `halo` | the solitaire head plus a halo of bead-set melee on a frame, held by two straight posts at 3 and 9 o'clock (optional pavé shoulders) | `halo.melee`, `pave_shoulders` |
| `pave_band` | one row of bead-set melee over the top of the band (`arc_deg` 360 = eternity) | `pave.melee`, `pave.arc_deg` |
| `band` | plain band: comfort / D / flat / knife profile | `shank` |
| `signet` | oval / round / cushion face, flat top, engraving, hollow open back | `signet` |
| `pendant` | stone in a gallery facing front, closed bail for the chain | `pendant.bail_inner` |
| `stud` | stone in a gallery; the post is exported separately for soldering | `stud` |

The shank `width` and `thickness` are `[at 6 o'clock, at 12 o'clock]` in mm, eased between with a cosine.
Stones use JewelCraft's cut and stone names (ROUND, OVAL, PEAR, CUSHION, PRINCESS, EMERALD …; DIAMOND, SAPPHIRE …).
For fancy cuts, `size` is the length and `width` is optional.

### Prongs by stone shape

| cut | prong layout | seat |
|---|---|---|
| round, oval | the order's prong count (4 or 6), each prong moved onto the stone's real outline with 30% overlap | notched in CAD by JewelCraft's cutter (the notch lips are reported as notes) |
| princess, cushion, asscher, radiant, square, octagon, marquise | the order's count, at JewelCraft's corner positions | claws left whole: the setter burrs the seats at the bench (the normal practice for fancy shapes) |
| pear, emerald, heart, trillion, baguette | JewelCraft's own preset layout for the shape (the order's count is noted but not forced) | claws left whole |

The gallery rails follow wherever the prongs actually stand: an ellipse fitted through them on round and oval stones,
and a rounded loop through them on other shapes. On rings, the lower rail is the head's **base ring**: prong + 0.5 mm
thick, so the prong ends and the basket legs both start inside it. The two rails are always at least 0.35 mm apart; a
shallow stone gets one rail.

### What has been validated

Every combination below was built and passed every check (watertight STL re-read, one piece, no wall under 0.45 mm):
- **Rings:** 7 example orders; one solitaire in sizes F to Z+3; three client orders in a CSV; 34 random orders across
  sizes G to Z+2, 3–10 mm stones, 4 and 6 prongs, all 12 metals, and round, oval, princess, cushion, marquise,
  radiant, asscher, emerald and pear cuts. Plus 5 pavé bands (1.0–1.8 mm melee, 90° to full eternity, comfort / D /
  flat) and 4 signets (oval, round and cushion faces, solid and hollow, with and without engraving).
- **Studs:** 14 of 14 random orders across those cuts.
- **Pendants:** round, oval, princess, cushion, radiant and emerald pass. **Pear, marquise and heart pendants** can
  fail where the bail meets the pointed top. The check catches it, so they are never marked ready; adjust the bail
  position by hand in the .blend.
- **Heart** rings and halos: JewelCraft tilts the lobe prongs, and the check finds thin spots where the legs meet them.
  Treat hearts as a manual job for now.

If an order fails, the order sheet lists the thinnest spots with coordinates in mm. Open the .blend and look there:
the parts are in the *AMES Order* collection, each joined by its own live Boolean.

## 5. Why resizing never distorts anything

- **The shank is a profile swept around the finger circle.** Its width and thickness are absolute mm. A new size only
  changes the circle's radius; nothing is scaled. In tests, sizes H to V keep 1.1 mm prongs and the same stone and
  head; only the shank metal changes (3.13 g at H, 3.97 g at V in 18K).
- **The head is built at the stone, not scaled from the ring.** It sits 0.3 mm above the shank top, so the culet
  never touches it and stays well clear of the finger. Its basket legs land inside the shank's width at any size.
- **Booleans stay live.** The **Metal** object carries one Boolean modifier per part (union) and per seat cutter
  (difference), using the **Manifold** solver: from watertight inputs it always gives a watertight result. Turn a
  modifier off to inspect a part. The parts and JewelCraft cutters are kept in the *AMES Order* collection.
- **Don't scale a finished ring for a new size**, and don't edit the Metal mesh directly. Change the spec and build
  again; the head, prongs and seats are rebuilt at their true sizes.

## 6. Casting rules: STLs to an outside caster (resin print → investment cast)

These are the defaults in `ames_order/rules.py`. If your caster's sheet differs, change them there.

| rule | gold | silver / platinum | why |
|---|---|---|---|
| thinnest structural wall (gallery, frame, bail) | 0.8 mm | 1.0 mm | thinner sections cool before they fill |
| hard minimum anywhere | 0.45 mm | 0.45 mm | below this the metal does not reach |
| ring shank thickness (thinnest point) | 1.4 mm | 1.6 mm | strength and wear; at 6 o'clock it also takes the sprue |
| ring shank width | 1.8 mm or more | 1.8 mm or more | |
| claw prong diameter | 0.8 mm (2.5 mm stone), 0.9 (4), 1.0 (5), 1.1 (6.5), 1.3 (8+) | +0.1 mm | the setter needs metal to fold; thin claws snap |
| metal above the girdle on prongs | 0.8 mm or more | 0.8 mm or more | enough for the setter to bend over the crown |
| shared beads (melee) | 0.6 mm | 0.65 mm | JewelCraft's 0.53 mm default is too fine for most outside casters |
| girdle to girdle (pavé, halo) | 0.2 mm | 0.2 mm | room for the beads and the setter's graver |
| metal between seat holes at the surface | 0.3 mm | 0.3 mm | pavé shank width = melee + 0.6 mm or more |
| seat clearance (girdle) | 0.05 mm radial | 0.05 mm radial | stones drop in without forcing; the setter fits the rest |
| culet to finger | 0.5 mm or more | 0.5 mm or more | stones never touch the skin |
| engraving | 0.4 mm deep, lines 0.3 mm or more | | shallower engraving polishes away |
| signet back wall | 1.15 mm (1.0 + 0.15 for polish) | | lighter, cools evenly: fewer shrink voids |

**Sprues and finishing:**
- Leave the sprue to the caster. The sheet gives a hint: on rings, 6 o'clock on the outside. Keep sprues off prongs,
  seats and engraving.
- Expect about 0.05–0.1 mm of loss to polishing on visible surfaces. The wall minimums above already allow for it,
  which is why the check warns below 0.8 mm and only fails below 0.45 mm.
- **Don't pre-scale for shrinkage** (about 1–2 %) unless your caster asks; most compensate in their own process.

**Common casting defects and how the templates avoid them:**
- **Porosity / shrink voids** come from thick masses fed by thin sections. That's why signets are hollowed and
  prongs and legs grow from the gallery rather than from a solid block.
- **Misruns / unfilled tips** come from sections under 0.45 mm. They're checked on every build.
- **Trapped investment / bubbles** form in sealed pockets. The galleries are open underneath and the signet back is
  open.
- **Distortion of thin rings**: keep the shank 1.4 mm or thicker. The shank is raised automatically if you ask for
  less.
- **Thin skins over the finger**: pavé light holes go right through to the inside of the ring, never stopping short.
- **Knife-thin junctions**: no two parts meet at a graze. Prongs and legs start buried in the base ring, halo posts
  join the frame's outer wall, and each piece of a JewelCraft prong is welded and unioned separately.

## 7. What the checks do

The same checks as Blender's 3D-Print Toolbox, run from code so they can stop a batch:

- **Watertight:** no non-manifold or open edges. The written STL is re-read at exact positions, as a slicer would.
- **One piece:** every part is attached. A floating bail link or post would cast loose.
- **No self-intersections.**
- **Wall thickness:** rays are cast inward from up to 6,000 faces.
  - **Fails** below 0.45 mm.
  - **Warns** below the structural minimum. The order sheet names the three thinnest spots in mm; they're normally
    claw tips.
  - **Reports as notes:** knife edges between melee seats (normal for bead setting) and the sharp corners inside
    engraved letters.
- **Culet to finger, and stone spacing.**
- **Weight** in all 12 alloys, the resin weight, and total carats (JewelCraft's carat formulas).

The Boolean solver can leave a few zero-volume points where two surfaces touch. They hold no metal, so they're
removed before the checks and the export. Boolean output can also hold edges a millionth of a millimetre long,
which a 32-bit STL can't store. The export collapses them (the smallest collapse that keeps the mesh watertight),
splits the faces into triangles, then re-reads the written file at exact positions. The order sheet reports what the
caster will actually receive.

## 8. Troubleshooting

| symptom | cause | fix |
|---|---|---|
| prongs thousands of mm wide | scene not in mm | build once (it sets units) or set Unit Scale 0.001, mm |
| "JewelCraft is not installed" | add-on off after a factory reset | Preferences > Add-ons > enable JewelCraft |
| gem add fails: "failed to open gems.blend" | a git clone of JewelCraft without its LFS files | install the release from Get Extensions, not the repository |
| not watertight after editing | a part was edited with overlapping shells | rebuild from the spec; put extra parts in *Metal parts* as closed meshes |
| a seat cuts the shank | a JewelCraft cutter's light hole is longer than the space under the stone | the head cutter has no hole by design; for pavé, holes go through by design |
| "separate pieces" | a part doesn't reach the body | move it so it overlaps by 0.3 mm or more, not just touching |
| engraving left off | the font doesn't form a closed solid | choose a different font, or engrave by hand or laser after casting |

## Files

- `ames_order/`: the add-on (also importable from scripts): `rules.py` (sizes, metals, casting limits),
  `jc.py` (JewelCraft bridge), `geom.py` (mm profiles), `pieces.py` (templates), `checks.py`, `export.py`, `ui.py`
- `order_build.py`, `order_batch.py`: command line
- `specs/*.json`: one example per template; `orders-example.csv`: batch input
- `cast_matches_app.py`: every ring in the shop, casting against finished; writes the weights
- `test_order.py`: builds every example and fails unless all are ready for the caster
- `ames_photo_studio.py` and `jewellery-tent-v2.hdr` (in the download, next to this folder): the studio photograph

JewelCraft © Mikhail Rachinskiy, GPL-3.0: https://github.com/mrachinskiy/jewelcraft
