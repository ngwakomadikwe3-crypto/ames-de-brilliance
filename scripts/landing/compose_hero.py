"""Compose the landing hero film: the app's emerald silk (its CSS gradient, drawn by Chrome) moving on a seamless
loop, with the engine-rendered turntable frames of the pavé solitaire placed on it.
compose_hero.py <frames_dir> <out_dir> <wide|tall> [emerald|burgundy|sapphire|dark|white]
Emerald is the app's CSS silk drawn by Chrome; the others are the app's satin photographs (public/satin-*.webp),
drifting slowly on the same seamless loop. FIRST=1 composes frame 0 only (the poster)."""
import asyncio, math, os, sys, glob
from PIL import Image, ImageFilter
from playwright.async_api import async_playwright

frames_dir, out_dir, kind = sys.argv[1], sys.argv[2], sys.argv[3]
BG = sys.argv[4] if len(sys.argv) > 4 else 'emerald'
first_only = os.environ.get('FIRST') == '1'
GLOW = {'emerald': (140, 220, 196, 46), 'sapphire': (150, 190, 255, 40), 'burgundy': (235, 150, 175, 34), 'dark': (210, 210, 220, 26), 'white': (255, 255, 255, 0)}[BG]
W, H = (1920, 1080) if kind == 'wide' else (1080, 1920)
N = 384; T = N  # one loop = one full turn
os.makedirs(out_dir, exist_ok=True)

SILK = """
radial-gradient(ellipse 76% 150% at -13% -28%, transparent 58%, #001d1ace 64%, #073d36e8 67%, #3f9b83c4 69%, #164e46d9 71%, transparent 75%),
radial-gradient(ellipse 97% 122% at 105% 114%, #082924 15%, #0c453c 30%, #1d7765 34%, #358a75 35%, #125549 37%, #042420 42%, transparent 52%),
radial-gradient(ellipse 96% 152% at -15% -22%, #041f1b 34%, #105248 48%, #287461 51%, #07392f 54%, #011f1b 60%, #0c463c 65%, #2e8270 68%, #104f43 71%, #031f1c 82%)
"""
HTML = f"""<!doctype html><html><body style="margin:0;background:#061d19;overflow:hidden">
<div id="s" style="position:fixed;inset:-3%;background-image:{SILK};background-repeat:no-repeat;background-size:113% 114%,118% 118%,110% 114%"></div>
</body></html>"""
FROM = [(18, 30), (72, 65), (44, 48)]; TO = [(78, 53), (24, 32), (56, 52)]

async def silk_frames(idx):
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
    pg = await b.new_page(viewport={'width': W, 'height': H})
    await pg.set_content(HTML)
    for i in idx:
      s = (1 - math.cos(2 * math.pi * i / T)) / 2
      pos = ', '.join(f'{a[0] + (c[0] - a[0]) * s:.3f}% {a[1] + (c[1] - a[1]) * s:.3f}%' for a, c in zip(FROM, TO))
      tx, ty = -0.7 + 1.4 * s, 0.4 * s
      await pg.evaluate(f"document.getElementById('s').style.backgroundPosition='{pos}';document.getElementById('s').style.transform='translate3d({tx}%,{ty}%,0)'")
      await pg.screenshot(path=f'{out_dir}/silk-{i:04d}.png')
    await b.close()

SATIN = None
def satin_frame(i):
  # the satin photograph, covering the frame with room to drift, moved along a closed loop
  global SATIN
  if SATIN is None:
    here = os.path.dirname(os.path.abspath(__file__))
    img = Image.open(os.path.join(here, '..', '..', 'public', f'satin-{BG}.webp')).convert('RGB')
    scale = max(W * 1.14 / img.width, H * 1.14 / img.height)
    SATIN = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.2))
  a = 2 * math.pi * i / T
  ox = (SATIN.width - W) / 2 * (1 + 0.8 * math.sin(a)); oy = (SATIN.height - H) / 2 * (1 + 0.6 * math.sin(2 * a + 0.7))
  return SATIN.crop((round(ox), round(oy), round(ox) + W, round(oy) + H)).convert('RGBA')

def place(i):
  bg = Image.open(f'{out_dir}/silk-{i:04d}.png').convert('RGBA') if BG == 'emerald' else satin_frame(i)
  ring = Image.open(f'{frames_dir}/f{i:04d}.png').convert('RGBA')
  # the piece floats a little, twice a loop, like the app's floating piece
  bob = 7 * math.sin(4 * math.pi * i / T)
  if kind == 'wide':
    size = 1060; cx, cy = 1330, 560
  else:
    size = 1160; cx, cy = 540, 640
  ring = ring.resize((size, size), Image.LANCZOS)
  # a soft pool of light under the stone, so the piece sits on the silk
  glow = Image.new('RGBA', (W, H), (0, 0, 0, 0))
  g = Image.new('L', (int(size * 1.3), int(size * 1.3)), 0)
  from PIL import ImageDraw
  m = int(size * .25); ImageDraw.Draw(g).ellipse((m, m, g.width - m, g.height - m), fill=GLOW[3])
  g = g.filter(ImageFilter.GaussianBlur(size * .12))
  glow.paste(GLOW[:3] + (255,), (int(cx - g.width / 2), int(cy - g.height / 2 - 30)), g)
  bg.alpha_composite(glow)
  bg.alpha_composite(ring, (int(cx - size / 2), int(cy - size / 2 + bob)))
  bg.convert('RGB').save(f'{out_dir}/c{i:04d}.png')

if __name__ == '__main__':
  idx = [0] if first_only else list(range(N))
  todo = [i for i in idx if not os.path.exists(f'{out_dir}/silk-{i:04d}.png')]
  if todo and BG == 'emerald': asyncio.run(silk_frames(todo))
  for i in idx:
    if os.path.exists(f'{frames_dir}/f{i:04d}.png') and not os.path.exists(f'{out_dir}/c{i:04d}.png'): place(i)
  print('done', kind, len(glob.glob(f'{out_dir}/c*.png')))
