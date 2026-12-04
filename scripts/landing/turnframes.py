import asyncio, sys, os
from playwright.async_api import async_playwright
# turnframes.py <outdir> <src> <frames> [preset] [start] [end] : transparent frames of one full turn via window.__amesLab.yaw
ARGS=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']
out, src, N = sys.argv[1], sys.argv[2], int(sys.argv[3])
preset = sys.argv[4] if len(sys.argv) > 4 else 'three_quarter'
start = int(sys.argv[5]) if len(sys.argv) > 5 else 0
end = int(sys.argv[6]) if len(sys.argv) > 6 else N
VW = int(os.environ.get('VW', '900')); TILT = float(os.environ.get('TILT', '0'))
os.makedirs(out, exist_ok=True)
async def main():
  async with async_playwright() as p:
    b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=ARGS)
    ctx = await b.new_context(viewport={'width': VW, 'height': VW}, reduced_motion='reduce')
    pg = await ctx.new_page(); pg.set_default_timeout(300000)
    await pg.route('**/*fontshare*/**', lambda r: r.abort())
    url = 'http://127.0.0.1:3100/dev/finish-lab?lab=1&bare=1&preset=' + preset + '&src=' + src.replace('?', '%3F').replace('&', '%26')
    await pg.goto(url, wait_until='domcontentloaded')
    for k in range(600):
      await pg.wait_for_timeout(500)
      if await pg.evaluate("document.querySelector('[data-viewer-state]')?.dataset.viewerState") in ('ready', 'fallback'): break
    await pg.add_style_tag(content='header,footer,nextjs-portal,[data-viewer-more],[data-viewer-controls],button{display:none!important} html,body{background:transparent!important}')
    await pg.wait_for_timeout(5000)
    for i in range(start, end):
      path = f'{out}/f{i:04d}.png'
      if os.path.exists(path): continue
      await pg.evaluate(f"window.__amesLab.yaw({360 * i / N}, {TILT})")
      await pg.evaluate("new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))))")
      await pg.screenshot(path=path, omit_background=True)
      if i % 20 == 0: print('frame', i, flush=True)
    await b.close()
asyncio.run(main())
