"""The landing rings' stills: each live ring (public/landing/rings/<silk>.glb) as the hero first shows it, cut out, from
the app's own viewer and the hero's own camera, so the live ring fades in exactly over its still.
Start the dev server on port 3100, then: python3 scripts/landing/ring_stills.py [silk ...]"""
import asyncio, io, sys
from PIL import Image
from playwright.async_api import async_playwright
ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
RINGS = sys.argv[1:] or ['emerald', 'sapphire', 'burgundy', 'pink', 'dark', 'white']
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    for ring in RINGS:
      pg = await (await b.new_context(viewport={'width': 1200, 'height': 1200}, reduced_motion='reduce')).new_page()
      pg.set_default_timeout(300000)
      await pg.route('**/*fontshare*/**', lambda r: r.abort())
      await pg.goto(f'http://127.0.0.1:3100/dev/finish-lab?lab=1&bare=1&src=/landing/rings/{ring}.glb', wait_until='domcontentloaded')
      await pg.wait_for_selector('[data-viewer-state=ready]')
      await pg.add_style_tag(content='header,footer,nextjs-portal,[data-viewer-more],button{display:none!important} html,body{background:transparent!important} .ames-object-display::before,.ames-object-display::after{content:none!important}')
      await pg.evaluate("for (const e of [document.documentElement, document.body, ...document.querySelectorAll('main,[data-finish-lab]')]) e.style.setProperty('background', 'transparent', 'important')")
      await pg.wait_for_timeout(6000)
      shot = Image.open(io.BytesIO(await pg.screenshot(omit_background=True))).convert('RGBA')
      assert shot.getpixel((5, 5))[3] == 0, 'the still is not cut out'
      shot.save(f'public/landing/rings/{ring}.webp', quality=86, method=6, alpha_quality=90)
      print(ring, shot.getbbox(), shot.getpixel((5, 5)), flush=True)
      await pg.context.close()
    await b.close()
asyncio.run(main())
