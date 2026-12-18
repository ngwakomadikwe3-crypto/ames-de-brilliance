"""The Boutique solitaire's pictures, cut out from the live ring so a tile, the chat and the 3D piece always agree.
Start the dev server on port 3100, then: python3 scripts/ring_posters.py"""
import asyncio, io
from PIL import Image
from playwright.async_api import async_playwright
WEB = 'public/ames-engine/demo-pave-solitaire/web/'
SRC = '/ames-engine/demo-pave-solitaire/web/solitaire-all-blue-v2.glb'
# new picture: canvas size, and where the ring stands in it (left, top, right, bottom)
OUT = {'poster-v6.webp': ((960, 960), (160, 70, 882, 932)), 'poster-feature-v6.webp': ((800, 800), (144, 70, 653, 690)), 'poster-chat-v5.webp': ((620, 770), (125, 175, 420, 535))}
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
    pg = await (await b.new_context(viewport={'width': 1400, 'height': 1400}, reduced_motion='reduce')).new_page(); pg.set_default_timeout(300000)
    await pg.route('**/*fontshare*/**', lambda r: r.abort())
    await pg.goto('http://127.0.0.1:3100/dev/finish-lab?lab=1&bare=1&src=' + SRC, wait_until='domcontentloaded')
    await pg.wait_for_selector('[data-viewer-state=ready]')
    await pg.add_style_tag(content='header,footer,nextjs-portal,[data-viewer-more],button{display:none!important} .ames-object-display::before,.ames-object-display::after{content:none!important}')
    await pg.evaluate("for (const e of [document.documentElement, document.body, ...document.querySelectorAll('main,[data-finish-lab]')]) e.style.setProperty('background', 'transparent', 'important')")
    await pg.wait_for_timeout(8000)
    shot = Image.open(io.BytesIO(await pg.screenshot(omit_background=True))).convert('RGBA'); await b.close()
  # the ring is solid; its floor shadow is not, and stays out of a picture that floats on the silk
  shot.putalpha(shot.getchannel('A').point(lambda a: max(0, min(255, round((a - 150) * 255 / 105)))))
  ring = shot.crop(shot.getchannel('A').point(lambda a: 255 if a > 128 else 0).getbbox())
  for name, (size, (l, t, r, bottom)) in OUT.items():
    k = min((r - l) / ring.width, (bottom - t) / ring.height); w, h = round(ring.width * k), round(ring.height * k)
    out = Image.new('RGBA', size); out.paste(ring.resize((w, h), Image.LANCZOS), (round((l + r - w) / 2), bottom - h))
    out.save(WEB + name, quality=88, method=6); print(name, w, h)
asyncio.run(main())
