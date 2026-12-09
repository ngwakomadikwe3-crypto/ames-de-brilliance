# black-background render -> RGBA cut-out, cropped to the piece with margin, 900x900 webp.
# The piece's silhouette is found by flooding the black backdrop in from the edges (so the hole of a ring is cut out),
# and everything inside it stays fully opaque with its real colour: the dark reflections that give polished metal its
# depth are kept. (The old "brightness is opacity" cut made dark metal see-through, so pieces looked pale on the silk.)
import sys, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
src, out = sys.argv[1], sys.argv[2]
floor = float(sys.argv[3]) if len(sys.argv) > 3 else 0.06    # backdrop level (raise for renders with a soft glow)
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
m = a.max(axis=2)
dark = m < floor
lab, n = ndimage.label(dark)
sizes = ndimage.sum(dark, lab, range(1, n + 1))
edge = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
# backdrop: dark regions touching the frame, or big enough to be the hole of a ring or the space between claws;
# small dark patches inside the piece are reflections in the metal and stay
big = {i + 1 for i, sz in enumerate(sizes) if sz > 0.0012 * m.size}
bg = np.isin(lab, sorted(edge | big))
bg = ndimage.binary_opening(bg, iterations=2)
# the soft floor shadow under a piece: grow the backdrop into the dim pixels next to it (not into the metal)
bg = ndimage.binary_dilation(bg, iterations=90, mask=bg | (m < floor * 3.2))
solid = ndimage.binary_closing(~bg, iterations=1)
# soft edge: a 1.2 px feather, plus brightness fading for anti-aliased edge pixels against black
alpha = np.asarray(Image.fromarray((solid * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255
edge_px = (alpha > 0) & (alpha < 1)
alpha = np.where(edge_px, np.maximum(alpha * np.clip(m / 0.12, 0.35, 1), 0), alpha)
rgb = np.where(alpha[..., None] > 0, a, 0)
img = Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), 'RGBA')
ys, xs = np.nonzero(alpha > 0.06)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); side = int(max(x1 - x0, y1 - y0) * 1.03)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0)); canvas.paste(img.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)), (0, 0))
canvas.resize((900, 900), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
