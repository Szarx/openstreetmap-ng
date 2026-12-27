"""Check the map's production export function in an offline blank Chromium renderer."""
import base64, itertools, json, subprocess, os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent
subprocess.run(['node','../map-check.mjs'],cwd=ROOT/'maptest',check=True)
results=[]
with sync_playwright() as pl:
    browser=pl.chromium.launch(channel=os.environ.get('BROWSER_CHANNEL','chrome'),headless=True)
    print('Chrome', browser.version)
    for dpr in [1,1.25,2]:
        page=browser.new_page(device_scale_factor=dpr,locale='en-US',offline=True)
        page.set_default_timeout(15000)
        page.add_script_tag(path=str(ROOT/'mapqa/node_modules/maplibre-gl/dist/maplibre-gl.js'))
        page.add_script_tag(path=str(ROOT/'map-runtime.js'))
        page.add_script_tag(path=str(ROOT/'map-probe.js'))
        version=page.evaluate('initFixture()')
        print('MapLibre', version, 'DPR', dpr)
        assert version=='5.21.0'
        for (w,h,full),lang,mime,attrib in itertools.product(
                [(160,96,False),(640,320,True),(480,192,False),(288,24,False),(224,128,False),(120,96,False)],
                ['en','fr','zh-CN','pl'],['image/png','image/jpeg','image/webp'],[True,False]):
            params=dict(w=w,h=h,lang=lang,mime=mime,attrib=attrib,full=full)
            result=page.evaluate('opts=>check(opts)',params)
            for key in ['before','after']:
                draw=result[key]
                if img:=draw.pop('data',None):
                    (ROOT/f'map-{key}.png').write_bytes(base64.b64decode(img.split(',')[1]))
                    print(key,draw)
            results.append(dict(**params,dpr=dpr,**result))
        page.close()
    browser.close()
(ROOT/'map-check.json').write_text(json.dumps(results,ensure_ascii=False,indent=2),encoding='utf8')
print('Pairs',len(results),'old clipped',sum(not r['before']['ok'] for r in results),'new clipped',sum(not r['after']['ok'] for r in results))
print('Off unchanged',sum(r['same'] and not r['attrib'] for r in results),'wide unchanged',sum(r['same'] and r['w']>=400 and r['attrib'] for r in results))
bad=[r for r in results if not r['after']['ok']]
if bad:print('Example failure',bad[0])
assert not bad
assert any(not r['before']['ok'] for r in results)

