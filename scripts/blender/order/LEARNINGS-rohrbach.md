# What the order templates take from Damien Rohrbach's Blender jewellery series

Notes from the 25 videos of "3D Jewelry design with Damien Rohrbach and Blender" (playlist
PL6Yg5NG3ndsFQ607kA5H-WGhnbjB3YN0E), kept as rules and measurements for `ames_order`. Paraphrased, in our words.

## Working method
- 1 Blender unit = 1 mm. Every stone, wall and claw is modelled at its real size, so the file can be printed and cast.
- Ring size from the size chart's inner diameter (size 8 = 18.2 mm, radius 9.1). A band texture is made on a flat strip
  as long as the circumference (pi x d) and bent round with an Array + Curve modifier. Ours sweeps profiles round the
  same circle (`geom.shank`).
- Two versions of every piece: the casting file (claws taller, about 20 % higher, more metal for the setter) and the
  render file (claws and bezels as they look once set). Ours: `render=False` / `render=True`, both checked.
- Stones become seat cutters (Boolean difference). One cutter per stone, adjusted by hand where the setting is unusual.
- Smooth with subdivision; soften edges with Cycles' bevel node at render time rather than heavy geometric bevels on
  curved parts. Keep the face count down for animation.
- Big rings are hollowed underneath to save weight, keeping the structural minimum everywhere.

## Measurements
- 1 ct round brilliant is about 6.4 to 6.5 mm. 1 ct = 0.2 g.
- Brilliant: 57 or 58 facets; the girdle is about 2 % of the diameter thick and is often faceted.
- Bezel: a wall round the whole stone, at least 0.5 mm thick, reaching below the culet so it protects the whole stone.
  The cast wall stands above the girdle for the setter to push over the crown.
- Claws: 0.7 to 0.8 mm for small stones, thicker at the tip than at the base; claws overlap the gallery ring
  ("belt") they rise from, so it is one solid.
- Every pavé or halo stone needs at least three working claws; shared claws between neighbours; even spacing.
- Halo prongs: two inside and one outside for each stone, or shared beads; half of a halo claw's height is for setting.
- Big centre stones: a bezel with claw tips looks and holds better than a bare bezel.
- Band thickness by eye and by number: 2 mm is a solid everyday band.
- Shank: taper from thick at the top to thinner underneath ("crescendo"), never under the caster's minimum.
- Engraving inside the band, with the karat stamp (14K, 18K).

## Stones and rendering
- IOR: diamond 2.418, dispersion 0.044 (the highest); ruby about 1.76 with low dispersion; tanzanite about 1.69.
- Cuts built: round brilliant, oval, pear, marquise, princess, emerald, Asscher, baguette, trapeze. Real proportions
  matter more than anything else for a believable diamond.
- Studio lighting with HDRI and soft boxes; metal by IOR; textures by displacement maps (not normal maps) on organic
  pieces, with a bump map for fine grain.
- Chains: model one link, array it along a curve; to manufacture, cast one link and join links at the bench.

## What changed in our builder
- New template `bezel` (app: R6 The Bezel): 0.8 mm wall (rules.bezel_wall), cup below the culet, light opening under the
  pavilion, straight opening above the girdle, 0.7 mm cast lip / 0.45 mm set lip.
- Checked against these: claw sizes (rules.prong_diameter), at least three claws per pavé stone (JewelCraft beads),
  render vs casting geometry, cathedral shoulders, bright-cut pavé.
- New templates, each with a casting and a render version that pass the checks, and offered in Make it yours:
  - `three_stone` (R7 The Trilogy): a row of claw heads across the band, side stones 0.65 of the centre, each head
    landing on the band where it sits (`head(follow_shank=True)`); round, oval or cushion centre; pavé shoulders.
  - `toi_et_moi` (R8): two heads side by side; round and round, oval and oval, round and oval; pavé shoulders.
  - `hidden_halo` (R9): melee under the centre girdle in a frame standing on the base ring, broken at each claw so
    the claw passes and holds the end stones; pavé shoulders.
  - `split_solitaire` (R10 The Split Band): the band divides into two arms (a chamfered slot through the top) and
    the legs land on the arms; round or cushion.
- The stone spacing check now measures the real stones when the round-girdle estimate flags a pair (a hidden halo's
  melee sit near the centre stone's centre but clear of its pavilion).
