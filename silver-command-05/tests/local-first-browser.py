"""Silver Command v120 UI smoke, with ephemeral local accounts and real browser storage."""
import functools
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import expect, sync_playwright
from preflight_browser import check_atomicity_and_privacy

root=Path(__file__).resolve().parents[2]
out=Path(os.environ.get("QA_IMAGES","/tmp/nvtsk-visual"));out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
    engine=getattr(pw,os.environ.get("ENGINE","chromium"))
    options={"executable_path":os.environ["QA_EXECUTABLE"],"args":["--no-sandbox","--disable-gpu"]} if os.environ.get("QA_EXECUTABLE") else {}
    browser=engine.launch(**options)
    for width in (320,375,390,430,1440):
        server=ThreadingHTTPServer(("127.0.0.1",0),functools.partial(SimpleHTTPRequestHandler,directory=root))
        Thread(target=server.serve_forever,daemon=True).start()
        url=f"http://127.0.0.1:{server.server_port}/silver-command-05/"
        ctx=browser.new_context(viewport={"width":width,"height":844})
        page=ctx.new_page()
        errors=[]
        page.on("pageerror",lambda error:errors.append(str(error)))
        def fits():
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth+1"),(width,page.url)
        def route(name):
            page.evaluate("(r)=>location.hash=r",name)
        def act(name):
            page.locator('[data-action="'+name+'"]:visible').first.click()
        def field(name):
            return page.locator('#editor [name="'+name+'"]')
        def save():
            page.locator('#editor [type=submit]').click()
            expect(page.locator('#dialog')).not_to_be_visible()
        page.goto(url+"#register",wait_until="domcontentloaded")
        expect(page.locator('#nv90-auth-form')).to_be_visible()
        expect(page.locator('a[href="cloud.html"]:visible')).to_be_visible()
        fits()
        page.locator('#nv94-email').fill('installer@example.test')
        page.locator('#nv94-name').fill('QA Montage')
        page.locator('#nv94-password').fill('Local-qa-password-19')
        page.locator('#nv90-auth-form [type=submit]').click()
        expect(page.locator('#app [data-action=new-case]').first).to_be_visible()
        fits()
        if width in (390,1440):
            page.screenshot(path=out/f'dashboard-{width}.png')
        route('settings')
        act('new-crew')
        field('title').fill('QA Monteur');save()
        route('projects')
        act('new-case')
        field('title').fill('QA Roof')
        field('address').fill('Teststraße 1, 49074 Osnabrück')
        field('price').fill('1000'); save()
        expect(page.locator('#app')).to_contain_text('QA Roof');fits()
        route('dashboard')
        act('new-shard')
        field('title').fill('DC Montage')
        field('price').fill('250')
        field('assignee').select_option(label='QA Monteur') if field('assignee').locator('option').all_text_contents().count('QA Monteur') else field('assignee').select_option(index=1)
        save()
        route('lager');act('new-material')
        field('title').fill('Профиль');field('sku').fill('QA-RAIL');field('qty').fill('12');save()
        expect(page.locator('#app')).to_contain_text('QA-RAIL')
        for name in ('grid','projects','lager','finance','merit','settings'):
            route(name)
            expect(page.locator('#app h1,#app h2').first).to_be_visible()
            fits()
        route('projects');page.reload(wait_until='domcontentloaded')
        expect(page.locator('#app')).to_contain_text('QA Roof')
        page.evaluate("navigator.serviceWorker.ready")
        page.wait_for_function("!!navigator.serviceWorker.controller",timeout=25000)
        if width==390:
            check_atomicity_and_privacy(browser,url)
        server.shutdown()
        server.server_close()
        page.reload(wait_until='domcontentloaded')
        expect(page.locator('#app')).to_contain_text('QA Roof')
        assert not errors,errors
        ctx.close()
    browser.close()
print("Local First UI passed: registration, dashboard, Case, Shard, Lager, navigation, persistent session and offline reload at five widths.")
