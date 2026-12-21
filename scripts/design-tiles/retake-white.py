"""The house collections' white gold tiles (tile-white-v1.webp) from the live viewer, cut out with its true transparency, so dark
leather and deep metal stay solid (cutout.py reads opacity from brightness). Dev server on port 3100, then:
  python3 scripts/design-tiles/retake.py W1=/atelier/designs/W1/W1-classic-pave-watch.glb@front ..."""
import asyncio, io, sys
from urllib.parse import quote
from PIL import Image
from playwright.async_api import async_playwright
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    for item in sys.argv[1:]:
      code, rest = item.split('=', 1); glb, preset = rest.rsplit('@', 1)
      pg = await (await b.new_context(viewport={'width': 1000, 'height': 1000}, reduced_motion='reduce')).new_page(); pg.set_default_timeout(300000)
      await pg.route('**/*fontshare*/**', lambda r: r.abort())
      await pg.goto(f'http://127.0.0.1:3100/dev/finish-lab?lab=1&bare=1&glow=0&preset={preset}&src={quote(glb, safe="/")}', wait_until='domcontentloaded')
      await pg.wait_for_selector('[data-viewer-state=ready]')
      await pg.add_style_tag(content='header,footer,nextjs-portal,[data-viewer-more],button{display:none!important} html,body{background:transparent!important} .ames-object-display::before,.ames-object-display::after{content:none!important}')
      await pg.evaluate("for (const e of [document.documentElement, document.body, ...document.querySelectorAll('main,[data-finish-lab]')]) e.style.setProperty('background', 'transparent', 'important')")
      await pg.wait_for_timeout(6000)
      for _ in range(2 if code in ('N1', 'N2', 'N3', 'N4', 'N5', 'N6', 'N7') else 1 if code == 'R13' else 0):                       # a long necklace: step back until its drop shows
        await pg.mouse.move(500, 500); await pg.mouse.wheel(0, 600); await pg.wait_for_timeout(400)
      await pg.wait_for_timeout(5000)
      im = Image.open(io.BytesIO(await pg.screenshot(omit_background=True))).convert('RGBA')
      im.putalpha(im.split()[-1].point(lambda v: max(0, min(255, round((v - 110) * 255 / 140)))))   # no floor shadow: a tile floats on the silk
      a = im.split()[-1].point(lambda v: 255 if v > 150 else 0); box = a.getbbox()
      im = im.crop(box); s = 880 / max(im.size); im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
      tile = Image.new('RGBA', (900, 900)); tile.paste(im, ((900 - im.width) // 2, (900 - im.height) // 2))
      tile.save(f'public/atelier/designs/{code}/tile-white-v1.webp', quality=90, method=6); print(code, box, flush=True)
      await pg.context.close()
    await b.close()
asyncio.run(main())
