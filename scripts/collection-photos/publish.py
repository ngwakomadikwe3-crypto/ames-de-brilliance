"""Publish a work dir's renders into public/collections/photos: PNG to WebP, and the hotspot JSON (with close-up regions)."""
import glob, os, shutil, sys
from PIL import Image
work = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ames-photo/out'
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'collections', 'photos'); os.makedirs(out, exist_ok=True)
for p in sorted(glob.glob(f'{work}/*.png')):
    name = os.path.basename(p)[:-4]; im = Image.open(p).convert('RGBA')
    # close-ups are mostly transparent (the case is held out): lossless alpha edges, the jewellery at high quality
    im.save(f'{out}/{name}.webp', 'WEBP', quality=88 if '-close-' in name else 86, method=6, exact=False)
    print(name, os.path.getsize(f'{out}/{name}.webp') // 1024, 'KB')
for j in glob.glob(f'{work}/*.json'): shutil.copy(j, out)
