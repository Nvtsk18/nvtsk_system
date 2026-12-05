"""Browser acceptance against an isolated Supabase stack with actual Auth and Storage."""
import functools
import json
import os
import re
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import sync_playwright, expect

app = Path(__file__).resolve().parents[1]
base = os.environ["API_URL"].rstrip("/")
assert urlsplit(base).hostname in ("localhost", "127.0.0.1", "::1")
fixture = json.loads(Path(os.environ["PILOT_FIXTURE"]).read_text())
output = Path(os.environ.get("QA_IMAGES", "/tmp/nvtsk-pilot"))
output.mkdir(exist_ok=True, parents=True)

class LocalApp(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/cloud-client.js":
            return super().do_GET()
        source = (app / "cloud-client.js").read_text()
        for name, value in (("cloudUrl", base), ("cloudKey", os.environ["ANON_KEY"])):
            source = re.sub(r"export const "+name+r"='[^']*';", "export const "+name+"="+json.dumps(value)+";", source)
        content = source.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/javascript")
        self.send_header("Content-Length", str(len(content)))
        self.end_headers()
        self.wfile.write(content)
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(LocalApp, directory=str(app)))
Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as pw:
    browser = pw.chromium.launch(channel="chrome")
    expect.set_options(timeout=20000)
    errors=[]
    def login(role):
        context=browser.new_context(viewport={"width":390,"height":844},service_workers="block",reduced_motion="reduce")
        page=context.new_page()
        page.set_default_timeout(20000)
        page.on("pageerror",lambda e: errors.append(str(e)))
        page.on("dialog",lambda d:d.accept())
        page.goto(f"http://127.0.0.1:{server.server_port}/cloud.html")
        page.locator("#email").fill(fixture[role])
        page.locator("#password").fill(fixture["password"])
        page.locator("#login").click()
        expect(page.locator("#workspace")).to_be_visible()
        return context,page
    def ready(page):
        expect(page.locator("#gridNetwork")).to_have_attribute("aria-busy","false")
    def tab(page,name):
        page.locator(f'#cloudNav button[data-tab="{name}"]').click()
        ready(page)
    def action(page,button):
        with page.expect_response(lambda r: r.request.method=="POST" and r.url.endswith("/rpc/grid_network_action")) as response:
            button.click()
        assert response.value.ok, response.value.text()
        ready(page)
    ownerctx,owner=login("owner")
    tab(owner,"workspace")
    expect(owner.locator("#gridActivity")).to_be_visible()
    expect(owner.locator("#caseid option[value=\""+fixture["caseId"]+"\"]")).to_have_count(1)
    old_ids=set(owner.locator("#caseid option").evaluate_all("(nodes)=>nodes.map(n=>n.value)"))
    before=len(old_ids)
    owner.locator('[data-tool="create-case"]').click()
    expect(owner.locator("#silverHome")).not_to_be_visible()
    expect(owner.locator("#financeDNA")).not_to_be_visible()
    draft=owner.locator("#gridCaseCreate")
    expect(draft).to_be_visible()
    expect(owner.locator("#budget")).not_to_be_visible()
    draft.get_by_label("Название проекта").fill("QA Grid · 30 modules")
    drawer=owner.locator("#silverSidePanel")
    expect(drawer).to_have_attribute("data-side","left")
    expect(owner.locator("#gridLiveMap")).to_be_visible()
    assert abs(drawer.bounding_box()["width"]-195)<=2
    drawer.get_by_role("button",name="Развернуть панель").click()
    expect(drawer).to_have_attribute("data-expanded","true")
    assert abs(drawer.bounding_box()["width"]-390)<=2
    drawer.get_by_role("button",name="Свернуть панель").click()
    drawer.get_by_role("button",name="Закрыть панель").click()
    expect(drawer).not_to_be_visible()
    tab(owner,"workspace")
    owner.locator('[data-tool="create-case"]').click()
    expect(draft.get_by_label("Название проекта")).to_have_value("QA Grid · 30 modules")
    draft.get_by_label("Город / район").fill("Stockach")
    draft.get_by_label("Объём работ").fill("30 PV modules")
    draft.get_by_label("Бюджет, €").fill("100,50")
    action(owner,draft.get_by_role("button",name="Сохранить Case"))
    expect(owner.locator("#caseid option")).to_have_count(before+1)
    expect(owner.locator("#silverHome")).to_be_visible()
    expect(owner.locator("#gridActivity details select").first.locator("option")).to_have_count(before+1)
    ready(owner)
    new_ids=set(owner.locator("#caseid option").evaluate_all("(nodes)=>nodes.map(n=>n.value)"))-old_ids
    assert len(new_ids)==1,new_ids
    newcase=new_ids.pop()
    editor=owner.locator("#gridPublicationEditor")
    expect(editor).to_have_attribute("open","")
    expect(editor.get_by_label("Рабочий Case")).to_have_value(newcase)
    expect(editor.get_by_label("Название проекта")).to_have_value("QA Grid · 30 modules")
    expect(editor.get_by_label("Город / район")).to_have_value("Stockach")
    expect(editor.get_by_label("Описание и объём работ")).to_have_value("30 PV modules")
    expect(editor.get_by_label("Показывать в Grid")).not_to_be_checked()
    editor.get_by_label("Позиция",exact=True).fill("DC монтаж")
    editor.get_by_label("Мест",exact=True).fill("1")
    editor.get_by_label("Статус").select_option("open")
    editor.get_by_label("Показывать в Grid").check()
    action(owner,editor.get_by_role("button",name="Сохранить публикацию"))
    tab(owner,"grid")
    expect(owner.locator("#gridNetwork").get_by_role("heading",name="QA Grid · 30 modules")).to_be_visible()
    owner_card=owner.locator("#gridNetwork article").filter(has_text="QA Grid · 30 modules")
    owner_card.get_by_role("button",name="Открыть Case",exact=True).click()
    expect(owner_card.locator(".grid-quick-view")).to_be_visible()
    expect(owner_card.get_by_role("button",name="Управлять публикацией")).to_be_visible()
    expect(owner.locator("#caseid")).not_to_be_visible()
    owner_card.get_by_role("button",name="Открыть Case полностью").click()
    expect(owner.locator("#silverSidePanel")).to_have_attribute("data-side","left")
    expect(owner.locator("#caseid")).to_be_visible()
    expect(owner.locator("#caseid")).to_have_value(newcase)
    expect(owner.locator("#gridLiveMap")).to_be_visible()
    tab(owner,"grid")
    workerctx,worker=login("outsider")
    tab(worker,"grid")
    expect(worker.locator("#gridLiveMap")).to_be_visible()
    worker.locator("#gridLiveMap").get_by_role("button",name="Stockach · 1 проектов").click()
    worker.locator("#gridLiveMap").get_by_role("button",name="QA Grid · 30 modules").click()
    card=worker.locator("#gridNetwork article").filter(has_text="QA Grid · 30 modules")
    expect(card.get_by_role("button",name="Участвовать")).to_be_visible()
    quick=card.locator(".grid-quick-view")
    expect(quick).to_be_visible()
    expect(worker.locator("#gridLiveMap")).to_be_visible()
    expect(quick.get_by_role("button",name="Открыть Case полностью")).to_have_count(0)
    assert abs(quick.bounding_box()["width"]-195)<=2
    quick.get_by_role("button",name="Развернуть").click()
    expect(quick).to_have_attribute("data-expanded","true")
    assert abs(quick.bounding_box()["width"]-390)<=2
    quick.get_by_role("button",name="Свернуть").click()
    action(worker,card.get_by_role("button",name="Участвовать"))
    expect(card.get_by_role("button",name="Заявка отправлена")).to_be_disabled()
    tab(worker,"workspace")
    expect(worker.locator("#gridActivity")).to_contain_text("Ожидает подтверждения")
    expect(worker.locator("#gridActivity")).to_contain_text("QA Grid · 30 modules")
    tab(owner,"grid")
    tab(owner,"workspace")
    incoming=owner.locator("#gridActivity article").filter(has_text="QA Grid · 30 modules")
    action(owner,incoming.get_by_role("button",name="Подтвердить",exact=True))
    expect(incoming.get_by_role("button",name="Подтвердить",exact=True)).to_have_count(0)
    tab(worker,"grid")
    tab(worker,"workspace")
    active=worker.locator("#gridActivity article").filter(has_text="QA Grid · 30 modules")
    expect(active).to_be_visible()
    expect(worker.locator("#silverSidePanel")).to_be_visible()
    expect(worker.locator("#gridLiveMap")).to_have_attribute("data-city","Stockach")
    active.get_by_text("Открыть участие").click()
    expect(active).to_contain_text("30 PV modules")
    tab(worker,"grid")
    worker.locator("#gridNetwork article").filter(has_text="QA Grid · 30 modules").get_by_role("button",name="Открыть Case",exact=True).click()
    expect(worker.locator("#gridNetwork article").filter(has_text="QA Grid · 30 modules").get_by_role("button",name="Участие подтверждено")).to_be_disabled()
    for width in (320,375,390,430,1440):
        worker.set_viewport_size({"width":width,"height":844})
        tab(worker,"grid")
        expect(worker.locator("#gridLiveMap")).to_be_visible()
        assert worker.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        tab(worker,"workspace")
        expect(worker.locator("#gridActivity")).to_be_visible()
        assert worker.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        drawer=worker.locator("#silverSidePanel")
        expect(drawer).to_have_attribute("data-side","left")
        expect(worker.locator("#gridLiveMap")).to_be_visible()
        assert abs(drawer.bounding_box()["width"]-width/2)<=2,width
        tab(worker,"profile")
        expect(drawer).to_have_attribute("data-side","right")
        expect(worker.locator("#silverManagement")).to_be_visible()
        expect(worker.locator("#gridLiveMap")).to_be_visible()
        assert abs(drawer.bounding_box()["x"]-width/2)<=2,width
        worker.locator('[data-tool="messages"]').click()
        expect(drawer).to_have_attribute("data-side","right")
        expect(worker.locator("#island")).to_be_visible()
        worker.locator("#message").fill("Draft test")
        tab(worker,"grid")
        expect(drawer).not_to_be_visible()
        worker.locator('button[data-tab="messages"]').click()
        expect(worker.locator("#message")).to_have_value("Draft test")
        worker.keyboard.press("Escape")
        expect(drawer).not_to_be_visible()
        tab(worker,"workspace")
        if width in (390,1440):worker.screenshot(path=output/f"grid-participation-{width}.png")
        worker.locator('[data-tool="resources"]').click()
        expect(worker.locator("#sku")).to_be_visible()
        expect(worker.locator("#budget")).not_to_be_visible()
        assert worker.evaluate("document.documentElement.scrollWidth<=innerWidth"),width
        worker.locator("#silverToolHeader .silver-back").click()
        expect(worker.locator("#silverHome")).to_be_visible()
    assert not errors,errors
    workerctx.close()
    ownerctx.close()
    browser.close()
server.shutdown()
print("Grid browser cycle passed: Case, publish, map, apply, approve, personal participation, five widths.")
