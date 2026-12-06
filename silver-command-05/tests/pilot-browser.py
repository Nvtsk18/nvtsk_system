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
    ctx = browser.new_context(viewport={"width":390,"height":844},service_workers="block")
    page = ctx.new_page()
    page.set_default_timeout(15000)
    errors = []
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("response",lambda r: print("API",r.status,urlsplit(r.url).path,flush=True) if r.status>=400 and r.url.startswith(base) else None)
    page.goto(f"http://127.0.0.1:{server.server_port}/cloud.html")
    def tab(name):
        page.locator(f'button[data-tab="{name}"]').click()
    def login(role):
        page.locator("#email").fill(fixture[role])
        page.locator("#password").fill(fixture["password"])
        try:
            expect(page.locator("#credentials")).to_have_attribute("aria-busy", "false", timeout=20000)
            page.locator("#login").click()
            expect(page.locator("#workspace")).to_be_visible(timeout=20000)
        except Exception:
            print("Login diagnostic:", page.locator("#status").text_content(), "JavaScript errors:", errors, flush=True)
            raise
    def logout():
        tab("profile")
        page.locator("#logout").click()
        expect(page.locator("#auth")).to_be_visible()
    login("owner")
    expect(page.locator("#caseid option")).to_have_count(1)
    page.reload()
    expect(page.locator("#caseid option")).to_have_count(1)
    for width in (320,375,390,430,1440):
        page.set_viewport_size({"width":width,"height":844})
        tab("grid")
        expect(page.locator("#gridLiveMap")).to_be_visible()
        page.locator("#gridMapSource").click()
        frame=page.frame_locator("#mapFrame")
        for city in ("map-osnabrueck","map-bodensee"):
            frame.locator(f'[data-map-region="{city}"]').click()
            expect(frame.locator("[data-map-site]")).to_have_count(4)
            frame.locator("[data-map-site]").first.click()
            expect(frame.locator(".region-details")).to_be_visible()
            frame.locator("[data-close-site]").click()
        page.locator("#gridMapSource").click()
        expect(page.locator("#gridLiveMap")).to_be_visible()
        for name in ("workspace","messages","profile","grid"):
            tab(name)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width,name)
        if width in (390,1440):
            page.screenshot(path=output / f"grid-{width}.png")
    page.set_viewport_size({"width":390,"height":844})
    tab("workspace")
    tab("grid")
    page.locator("#showFeed").click()
    expect(page.locator("#postsList")).to_contain_text("Material delivery confirmed")
    page.locator("#gridCreate summary").click()
    page.locator('[data-grid-start="postText"]').click()
    page.locator("#postText").fill("Ready for unloading")
    page.locator("#publishPost").click()
    expect(page.locator("#postsList")).to_contain_text("Ready for unloading")
    tab("workspace")
    page.locator('[data-tool="create-case"]').click()
    expect(page.locator("#silverHome")).not_to_be_visible()
    case_form=page.locator("#gridCaseCreate")
    expect(case_form).to_be_visible()
    case_title="Мобильный Case после обрыва"
    case_form.get_by_label("Название проекта").fill(case_title)
    case_form.get_by_label("Бюджет, €").fill("100,00")
    attempts=[]
    def record_case_request(request):
        if request.method=="POST" and request.url.endswith("/rest/v1/rpc/grid_network_action"):
            body=request.post_data_json
            if body.get("action")=="create_case":
                attempts.append(body["payload"])
    page.on("request",record_case_request)
    ctx.set_offline(True)
    page.wait_for_function("()=>!navigator.onLine")
    case_form.get_by_role("button",name="Сохранить Case").click()
    expect(case_form.get_by_role("status")).to_contain_text("Отправим при подключении")
    # Read the persisted intent; never place an operation into storage from the test.
    draft_key=page.evaluate("""workspace=>Object.keys(localStorage).find(key=>{
        try { const k=JSON.parse(key); return k[0]==='nvtsk.case.create.v1'&&k[2]===workspace; }
        catch {return false;}
    })""",fixture["workspace"])
    assert draft_key
    draft=page.evaluate("key=>JSON.parse(localStorage.getItem(key))",draft_key)
    assert draft["title"]==case_title and draft["budget_cents"]==10000
    assert attempts==[]
    ctx.set_offline(False)
    case_option=page.locator(f'#caseid option[value="{draft["case_id"]}"]')
    expect(case_option).to_have_count(1)
    expect(page.locator("#caseid option")).to_have_count(2)
    expect(page.locator(f'#gridPublicationCase option[value="{draft["case_id"]}"]')).to_have_text(case_title)
    assert attempts==[draft],attempts
    assert page.evaluate("key=>localStorage.getItem(key)",draft_key) is None
    page.reload()
    expect(case_option).to_have_count(1)
    expect(page.locator("#caseid option")).to_have_count(2)
    assert attempts==[draft],attempts
    page.remove_listener("request",record_case_request)
    tab("workspace")
    page.locator('[data-tool="projects"]').click()
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#member").select_option(fixture["workerId"])
    page.locator("#value").fill("1000")
    page.locator("#shard").click()
    expect(page.locator("#shardid option")).to_have_count(2)
    logout()
    login("worker")
    tab("workspace")
    page.locator('[data-tool="projects"]').click()
    reserved=page.locator("#shardid option").filter(has_text="reserved")
    shard=reserved.get_attribute("value")
    page.locator("#shardid").select_option(shard)
    expect(page.locator("#submit")).to_be_visible()
    expect(page.locator("#master")).not_to_be_visible()
    expect(page.locator("#accept")).not_to_be_visible()
    expect(page.locator("#shard")).not_to_be_visible()
    registrations=[]
    evidence_rpc="**/rest/v1/rpc/register_evidence"
    intent_key=page.evaluate("parts=>JSON.stringify(['nvtsk.evidence.v1',...parts])",
        [fixture["workerId"],fixture["workspace"],fixture["caseId"],shard])
    def read_intent():
        return page.evaluate("async k=>(await import('./evidence-intent.mjs')).pendingEvidence(k)",intent_key)
    def lose_reply(route):
        operation=route.request.post_data_json["p_operation"]
        assert read_intent()["operation"]==operation
        response=route.fetch()
        assert response.ok
        registrations.append((operation,response.json()))
        route.abort("failed")
    page.route(evidence_rpc,lose_reply)
    page.locator("#evidence").set_input_files(app/"art"/"roof.webp")
    page.locator("#submit").click()
    expect(page.locator("#status")).to_contain_text("подключении к интернету")
    page.unroute(evidence_rpc)
    assert len(registrations)==1 and not read_intent().get("id")
    logout()
    login("outsider")
    expect(page.locator("#caseid option")).to_have_count(0)
    logout()
    login("worker")
    page.reload()
    tab("workspace")
    page.locator('[data-tool="projects"]').click()
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#shardid").select_option(shard)
    expect(page.locator("#uploadStatus")).to_contain_text("незавершённая")
    page.locator("#evidence").set_input_files(app/"tests"/"fixtures"/"work-report.pdf")
    page.locator("#submit").click()
    expect(page.locator("#status")).to_contain_text("исходный файл")
    page.locator("#evidence").set_input_files(app/"art"/"roof.webp")
    def record_retry(route):
        response=route.fetch()
        assert response.ok
        registrations.append((route.request.post_data_json["p_operation"],response.json()))
        route.fulfill(response=response)
    page.route(evidence_rpc,record_retry)
    upload="**/storage/v1/object/nvtsk-evidence/*"
    page.route(upload,lambda route:route.abort("failed"))
    page.locator("#submit").click()
    expect(page.locator("#status")).to_contain_text("Загрузка файла не подтверждена")
    page.unroute(upload)
    assert len(registrations)==2 and registrations[0]==registrations[1]
    page.locator("#submit").click()
    expect(page.locator("#uploadStatus")).to_contain_text("Фотоотчёт сдан")
    expect(page.locator("#submit")).not_to_be_visible()
    expect(page.locator("#shardActionStatus")).to_contain_text("ожидает Master")
    page.locator("#caseDocuments").click()
    expect(page.locator("#caseDocumentList")).to_contain_text("roof.webp")
    with page.expect_download() as download:
        page.locator("#caseDocumentList").locator("article").filter(has_text="roof.webp").first.get_by_role("button",name="Скачать").click()
    assert download.value.suggested_filename=="roof.webp"
    page.locator("#shardContact").click()
    expect(page.locator("#silverSidePanel")).to_have_attribute("data-side","right")
    expect(page.locator("#dialogScopeLabel")).to_contain_text("Shard "+shard[:8])
    page.locator("#contactRecipient").select_option(label=page.locator("#contactRecipient option").filter(has_text="owner").first.text_content())
    page.locator("#newdialog").click()
    expect(page.locator("#dialogs option")).to_have_count(1)
    page.locator("#message").fill("Проверка фотоотчёта")
    page.locator("#sendmessage").click()
    expect(page.locator("#messages")).to_contain_text("Проверка фотоотчёта")
    page.locator("#returnCase").click()
    expect(page.locator("#silverSidePanel")).to_have_attribute("data-side","left")
    expect(page.locator("#shardid")).to_have_value(shard)
    assert len(registrations)==2
    logout()
    login("owner")
    tab("workspace")
    page.locator('[data-tool="projects"]').click()
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#shardid").select_option(shard)
    page.locator("#master").click()
    expect(page.locator("#accept")).to_be_visible()
    page.once("dialog",lambda dialog:dialog.accept())
    page.locator("#accept").click()
    expect(page.locator("#shardActionStatus")).to_contain_text("Merit начислен")
    snapshot=page.evaluate("async w=>(await (await import('./cloud-client.js')).connectCloud(window.supabase.createClient)).snapshot(w)",fixture["workspace"])
    awards=[entry for entry in snapshot["merit"] if entry["shard_id"]==shard]
    assert len(awards)==1 and int(awards[0]["amount_cents"])==1000
    assert next(item for item in snapshot["shards"] if item["id"]==shard)["evidence"]==[registrations[0][1]]
    logout()
    login("outsider")
    expect(page.locator("#spaces option")).to_have_count(1)
    expect(page.locator("#spaces")).to_have_value(fixture["otherWorkspace"])
    expect(page.locator("#caseid option")).to_have_count(0)
    assert not errors,errors
    browser.close()
server.shutdown()
print("Browser pilot passed: five widths, signed-in navigation, map, session reload, offline replay, media retry, account isolation.")
