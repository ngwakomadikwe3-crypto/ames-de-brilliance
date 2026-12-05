# black-background render -> RGBA cut-out (brightness is opacity), cropped to the piece with margin, 900x900 webp
import sys, numpy as np
from PIL import Image
src, out = sys.argv[1], sys.argv[2]
floor = float(sys.argv[3]) if len(sys.argv) > 3 else 0.07  # raise for renders with a soft backdrop glow
a = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
m = a.max(axis=2)
alpha = np.clip((m - floor) * 1.95, 0, 1)
alpha[m < 0.025] = 0
rgb = np.where(alpha[..., None] > 0, np.clip(a / np.maximum(alpha[..., None], 1e-3), 0, 1), 0)
img = Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), 'RGBA')
ys, xs = np.nonzero(alpha > 0.06)
x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max(); side = int(max(x1 - x0, y1 - y0) * 1.03)
cx, cy = (x0 + x1) // 2, (y0 + y1) // 2
canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0)); canvas.paste(img.crop((cx - side // 2, cy - side // 2, cx + side // 2, cy + side // 2)), (0, 0))
canvas.resize((900, 900), Image.LANCZOS).save(out, 'WEBP', quality=88, method=6)
