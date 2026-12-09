# Design tile cut-outs (tile-v3.webp): capture each design in the live viewer on black (dev server, /dev/finish-lab),
# then cutout.py turns brightness into opacity, so on the dark silk the tile shows exactly the live render.
#   python3 scripts/design-tiles/capture.py <CODE> /atelier/designs/<CODE>/<file>.glb front|three_quarter lab/tile.png
#   python3 scripts/design-tiles/cutout.py lab/tile.png public/atelier/designs/<CODE>/tile-v3.webp
import asyncio, sys
from playwright.async_api import async_playwright
# tile.py code glb preset out
async def main():
    code, glb, preset, out = sys.argv[1:5]
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'])
        pg = await b.new_page(viewport={'width':450,'height':700}, device_scale_factor=float(__import__('os').environ.get('TILE_DSF', '2')))
        await pg.route('**/*fontshare*/**', lambda r: r.abort()); await pg.route('**googleapis**', lambda r: r.abort())
        await pg.goto(f'http://localhost:3100/dev/finish-lab?h=450px&glow=0&preset={preset}&src={glb}', wait_until='domcontentloaded', timeout=240000)
        await pg.add_style_tag(content='nextjs-portal,[data-viewer-more],[data-viewer-menu]{display:none!important} html,body,.ames-app-shell,[data-finish-lab],.ames-object-display{background:#000!important;background-image:none!important} .ames-object-display::before,.ames-object-display::after,.ames-app-shell::before,.ames-app-shell::after{content:none!important;display:none!important}')
        await pg.wait_for_selector('[data-viewer-state="ready"]', timeout=240000); await pg.wait_for_timeout(9000)
        await pg.evaluate("()=>{const c=document.querySelector('[data-finish-lab] canvas');let n=c;while(n&&n!==document.body){for(const s of [...(n.parentElement?.children||[])])if(s!==n&&!s.contains(c)&&s.tagName!=='SCRIPT'&&s.tagName!=='STYLE')s.style.setProperty('opacity','0','important');n=n.parentElement}}"); await pg.wait_for_timeout(1500)
        box = await pg.evaluate("()=>{const r=document.querySelector('[data-finish-lab] canvas').getBoundingClientRect();return {x:r.x,y:r.y,width:r.width,height:r.height}}"); await pg.screenshot(path=out, clip=box, timeout=120000)
        await b.close()
asyncio.run(main())
