"""The photographs' lids carry no baked-in lettering: the app sets its own wordmark over them, in its own fonts, so the
two can never differ (owner, 22 Dec 2026: "that lettering by the case does not match with the app"). Lifts the letters
off the satin: its colour across the lid is a smooth surface, fitted from the satin round the letters, with the satin's own
fine grain laid back over it. Run once on photographs made before 22 Dec 2026; later ones export a plain lid
(export.mjs, ames-qa-plain-lid).   python3 scripts/collection-photos/unletter.py public/collections/photos/*-{stands,open}-*.webp"""
import sys, cv2, numpy as np
from PIL import Image
X0, X1, Y0, Y1 = 330, 1170, 232, 474                    # satin only, in the 1500 px frame
LINES = ((425, 262, 1080, 366), (395, 396, 1105, 440))   # the two lines of letters
for f in sys.argv[1:]:
    if '-close-' in f: continue
    im = np.array(Image.open(f).convert('RGBA')); assert im.shape[:2] == (1500, 1500), f
    box = im[Y0:Y1, X0:X1, :3].astype(np.float64); h, w = box.shape[:2]
    mask = np.zeros((h, w), np.uint8)
    for x0, y0, x1, y1 in LINES: mask[y0 - Y0:y1 - Y0, x0 - X0:x1 - X0] = 1
    yy, xx = np.mgrid[0:h, 0:w]; u, v = xx / w * 2 - 1, yy / h * 2 - 1
    A = np.stack([u ** i * v ** j for i in range(6) for j in range(6 - i)], -1); free = mask == 0
    fit = np.stack([A @ np.linalg.lstsq(A[free], box[..., c][free], rcond=None)[0] for c in range(3)], -1)
    grain = box - cv2.GaussianBlur(box, (0, 0), 6); strip = grain[2:28]; tiled = np.concatenate([strip, strip[::-1]] * (h // 52 + 2))[:h]   # the satin above the letters
    soft = cv2.GaussianBlur(mask.astype(np.float64), (0, 0), 4)[..., None]; soft = np.where(mask[..., None], 1, soft * 2).clip(0, 1)
    im[Y0:Y1, X0:X1, :3] = (box * (1 - soft) + (fit + tiled) * soft).clip(0, 255).round().astype(np.uint8)
    Image.fromarray(im).save(f, quality=90, method=6); print(f.split('/')[-1], 'rms off the satin %.2f' % np.sqrt(((fit - box)[free] ** 2).mean()))
