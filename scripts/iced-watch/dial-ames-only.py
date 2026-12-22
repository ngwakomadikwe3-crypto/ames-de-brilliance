"""The iced watch's dial read the longer, withdrawn name: the owner had that name removed from HOUSEofAMES altogether
(18 Dec 2026) and the jewellery is AMES. The second line is covered with the dial seen from the other side of its
centre: the sunburst is symmetric there, so its rays run on unbroken. For the relief (a normal map) the borrowed patch's
slopes are turned the other way too, as a half turn turns them.
  python3 scripts/iced-watch/dial-ames-only.py dial.jpeg out.jpeg
  python3 scripts/iced-watch/dial-ames-only.py relief.png out.png relief"""
import sys, cv2, numpy as np
im = cv2.imread(sys.argv[1]); h, w = im.shape[:2]; relief = len(sys.argv) > 3 and sys.argv[3] == 'relief'
x0, x1, y0, y1 = int(w * .37), int(w * .63), int(h * .39), int(h * .445)      # the "DE BRILLIANTE" line under the name
turned = cv2.rotate(im, cv2.ROTATE_180)
if relief: turned[..., 1] = 255 - turned[..., 1]; turned[..., 2] = 255 - turned[..., 2]   # BGR: green is y, red is x
weight = np.zeros((h, w), np.float32); weight[y0:y1, x0:x1] = 1
weight = cv2.GaussianBlur(weight, (0, 0), 3)[..., None]
out = (im * (1 - weight) + turned * weight).round().clip(0, 255).astype(np.uint8)
cv2.imwrite(sys.argv[2], out, [cv2.IMWRITE_JPEG_QUALITY, 92] if sys.argv[2].endswith(('.jpg', '.jpeg')) else [])
print('covered', x1 - x0, 'x', y1 - y0, 'px')
