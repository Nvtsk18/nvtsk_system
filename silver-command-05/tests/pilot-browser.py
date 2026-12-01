"""Browser acceptance against an isolated Supabase stack with actual Auth and Storage."""
import json
import os
import uuid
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

from local_app import local_server

server = local_server(base, os.environ["ANON_KEY"])
Thread(target=server.serve_forever, daemon=True).start()
with sync_playwright() as pw:
    engine = os.environ.get("ENGINE","chromium")
    opts = {}
    if engine == "chromium":
        executable = os.environ.get("QA_EXECUTABLE")
        if executable:
            opts["executable_path"] = executable
        elif not Path(pw.chromium.executable_path).exists():
            opts["channel"] = "chrome"
    browser = getattr(pw,engine).launch(**opts)
    ctx = browser.new_context(viewport={"width":390,"height":844},service_workers="block")
    page = ctx.new_page()
    page.set_default_timeout(15000)
    errors = []
    api_errors = []
    console_errors = []
    expected_disconnect = {"active":False}
    def console_entry(message):
        if message.type == "error" and not expected_disconnect["active"]:
            console_errors.append(message.text)
    page.on("console",console_entry)
    page.on("pageerror",lambda e: errors.append(str(e)))
    page.on("response",lambda r: api_errors.append((r.status,urlsplit(r.url).path)) if r.status>=400 and r.url.startswith(base) else None)
    page.goto(f"http://127.0.0.1:{server.server_port}/cloud.html")
    def tab(name):
        page.locator(f'nav [data-tab="{name}"]').click()
    def login(role):
        page.locator("#email").fill(fixture[role])
        page.locator("#password").fill(fixture["password"])
        page.locator("#login").click()
        expect(page.locator("#workspace")).to_be_visible()
    def logout():
        tab("profile")
        page.locator("#logout").click()
        expect(page.locator("#auth")).to_be_visible()
    tab_path=output / f"{engine}-registration-390.png"
    page.screenshot(path=tab_path)
    # Register through the same form used by a new crew. Nothing is injected into Auth storage.
    page.locator("#email").fill(f"browser-{uuid.uuid4()}@example.test")
    page.locator("#password").fill(fixture["password"])
    page.locator("#nickname").fill("Montage")
    page.locator("#signup").click()
    expect(page.locator("#spaceSettings")).to_have_attribute("open","")
    page.locator("#name").fill("Browser workspace")
    page.locator("#create").click()
    expect(page.locator("#spaces option")).to_have_count(1)
    tab("profile")
    expect(page.locator("#profileName")).to_have_text("Montage")
    logout()
    login("owner")
    expect(page.locator("#caseid option")).to_have_count(1)
    page.reload()
    expect(page.locator("#caseid option")).to_have_count(1)
    for width in (320,375,390,430,1440):
        page.set_viewport_size({"width":width,"height":844})
        tab("grid")
        frame=page.frame_locator("#mapFrame")
        for city in ("map-osnabrueck","map-bodensee"):
            frame.locator(f'[data-map-region="{city}"]').click()
            expect(frame.locator("[data-map-site]")).to_have_count(4)
            frame.locator("[data-map-site]").first.click()
            expect(frame.locator(".region-details")).to_be_visible()
            frame.locator("[data-close-site]").click()
        for name in ("workspace","messages","profile","grid"):
            tab(name)
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (width,name)
        page.screenshot(path=output / f"{engine}-grid-{width}.png")
        tab("workspace")
        expect(page.locator("#caseSummary")).to_contain_text("Распределено")
        tab("profile")
        page.locator('[data-scope="team"]').click()
        expect(page.locator("#teamProfile")).to_contain_text("PV")
        page.locator('[data-scope="company"]').click()
        expect(page.locator("#companyProfile")).to_contain_text("Pilot QA")
        if width == 390:
            page.screenshot(path=output / f"{engine}-company-{width}.png")
        page.locator('[data-scope="individual"]').click()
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
    page.locator("#budget").fill("100,00")
    expected_disconnect["active"]=True
    ctx.set_offline(True)
    page.locator("#case").click()
    expect(page.locator("#queueStatus")).to_contain_text("1")
    ctx.set_offline(False)
    expect(page.locator("#caseid option")).to_have_count(2)
    expected_disconnect["active"]=False
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#member").select_option(fixture["workerId"])
    page.locator("#value").fill("10,00")
    page.locator("#shard").click()
    expect(page.locator("#shardid option")).to_have_count(2)
    logout()
    login("worker")
    tab("workspace")
    reserved=page.locator("#shardid option").filter(has_text="Назначен")
    shard=reserved.get_attribute("value")
    page.locator("#shardid").select_option(shard)
    requests=[]
    page.on("request",lambda r: requests.append(r.url) if r.url.endswith("/rpc/register_evidence") else None)
    page.locator("#evidence").set_input_files(app/"art"/"roof.webp")
    upload="**/storage/v1/object/nvtsk-evidence/*"
    blocked=[]
    def interrupt_upload(route):
        blocked.append(route.request.method)
        route.abort("failed")
    expected_disconnect["active"]=True
    ctx.route(upload,interrupt_upload)
    page.locator("#submit").click()
    expect(page.locator("#status")).to_contain_text("Загрузка файла не подтверждена")
    assert blocked, "Storage interruption was not exercised"
    ctx.unroute(upload)
    expected_disconnect["active"]=False
    page.locator("#submit").click()
    expect(page.locator("#uploadStatus")).to_contain_text("Фотоотчёт сдан")
    assert len(requests)==1, "Retry registered additional evidence"
    # Continue the uploaded Shard through both acceptances and the installer's actual ledger.
    logout()
    login("manager")
    tab("workspace")
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#shardid").select_option(shard)
    expect(page.locator("#master")).to_be_enabled()
    page.locator("#evidenceList button").first.click()
    expect(page.locator("#evidencePreview")).to_be_visible()
    assert page.locator("#evidencePreview").evaluate("img=>img.decode().then(()=>img.naturalWidth>0)")
    page.locator("#master").click()
    expect(page.locator("#shardSummary")).to_contain_text("Ожидает заказчика")
    logout()
    login("owner")
    tab("workspace")
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#shardid").select_option(shard)
    expect(page.locator("#accept")).to_be_enabled()
    page.locator("#accept").click()
    expect(page.locator("#shardSummary")).to_contain_text("10 HAND Merit")
    logout()
    login("worker")
    tab("profile")
    expect(page.locator("#individual")).to_contain_text("260 Merit")
    expect(page.locator('[data-scope="company"]')).to_be_hidden()
    tab("messages")
    expect(page.locator("#messages")).to_contain_text("Work report ready")
    page.locator("#message").fill("Foto geprüft")
    page.locator("#sendmessage").click()
    expect(page.locator("#messages")).to_contain_text("Foto geprüft")
    logout()
    # Owner changes the manager's role through the isolated Auth API; the open manager tab must clear privileged UI.
    login("manager")
    tab("profile")
    page.locator('[data-scope="company"]').click()
    expect(page.locator("#companyProfile")).to_contain_text("Pilot QA")
    key=os.environ["ANON_KEY"]
    auth=ctx.request.post(base+"/auth/v1/token?grant_type=password",headers={"apikey":key},data={"email":fixture["owner"],"password":fixture["password"]})
    assert auth.ok
    owner_headers={"apikey":key,"Authorization":"Bearer "+auth.json()["access_token"]}
    changed=ctx.request.post(base+"/rest/v1/rpc/set_member_role",headers=owner_headers,data={"p_workspace":fixture["workspace"],"p_member":fixture["managerId"],"p_role":"member"})
    assert changed.ok
    expect(page.locator('[data-scope="company"]')).to_be_hidden(timeout=45000)
    expect(page.locator("#companyView")).to_be_empty()
    logout()
    shard_with_lost_reply=str(uuid.uuid4())
    added=ctx.request.post(base+"/rest/v1/rpc/sync_operation",headers=owner_headers,data={
        "p_workspace":fixture["workspace"],"p_operation":str(uuid.uuid4()),"p_command":"shard",
        "p_payload":{"id":shard_with_lost_reply,"caseId":fixture["caseId"],"member":fixture["workerId"],"value":50}})
    assert added.ok
    login("worker")
    tab("workspace")
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#shardid").select_option(shard_with_lost_reply)
    page.locator("#evidence").set_input_files(app/"art"/"roof.webp")
    # Commit the real RPC upstream, then disconnect before the browser reads its response.
    registration="**/rest/v1/rpc/register_evidence"
    recorded=[]
    replies=[]
    held=[]
    storage_writes=[]
    page.on("request",lambda r: storage_writes.append(r.method) if "/storage/v1/object/" in r.url and r.method=="POST" else None)
    record_key=page.evaluate("parts=>JSON.stringify(['nvtsk.evidence.v1', ...parts])", [fixture["workerId"],fixture["workspace"],fixture["caseId"],shard_with_lost_reply])
    def read_intent():
        return page.evaluate("async key=>(await import('./evidence-intent.mjs')).pendingEvidence(key)",record_key)
    def lose_ack(route):
        payload=route.request.post_data_json
        intent=read_intent()
        assert intent["operation"]==payload["p_operation"] and not intent.get("id"),"Operation must be durable before the RPC"
        committed=route.fetch()
        assert committed.ok
        recorded.append(payload["p_operation"])
        replies.append(committed.json())
        held.append(route)
        page.evaluate("window.registrationCommittedForTest = true")
    expected_disconnect["active"]=True
    ctx.route(registration,lose_ack)
    page.locator("#submit").click()
    page.wait_for_function("window.registrationCommittedForTest === true")
    assert len(recorded)==1
    # Change accounts while the server has committed and the original fetch is still pending.
    logout()
    login("outsider")
    held[0].abort("failed")
    ctx.unroute(registration)
    expected_disconnect["active"]=False
    page.reload()
    expect(page.locator("#workspace")).to_be_visible()
    assert not storage_writes,"A previous account attempted to upload after sign-out"
    expect(page.locator("#spaces option")).to_have_count(1)
    expect(page.locator("#spaces")).to_have_value(fixture["otherWorkspace"])
    expect(page.locator("#caseid option")).to_have_count(0)
    tab("workspace")
    expect(page.locator("#submit")).to_be_disabled()
    logout()
    login("worker")
    tab("workspace")
    page.locator("#caseid").select_option(fixture["caseId"])
    page.locator("#shardid").select_option(shard_with_lost_reply)
    assert read_intent()["operation"]==recorded[0]
    page.locator("#evidence").set_input_files(app/"tests"/"fixtures"/"work-report.pdf")
    page.locator("#submit").click()
    expect(page.locator("#status")).to_contain_text("исходный файл")
    page.locator("#evidence").set_input_files(app/"art"/"roof.webp")
    expected_disconnect["active"]=True
    ctx.set_offline(True)
    page.locator("#submit").click()
    expect(page.locator("#status")).to_contain_text("подключении к интернету")
    ctx.set_offline(False)
    expected_disconnect["active"]=False
    def capture_retry(route):
        payload=route.request.post_data_json
        assert payload["p_operation"]==recorded[0]
        committed=route.fetch()
        assert committed.ok and committed.json()==replies[0]
        replies.append(committed.json())
        route.fulfill(response=committed)
    ctx.route(registration,capture_retry)
    page.locator("#submit").click()
    expect(page.locator("#uploadStatus")).to_contain_text("Фотоотчёт сдан")
    expect(page.locator("#submit")).to_be_disabled()
    ctx.unroute(registration)
    assert len(replies)==2 and len(set(replies))==1
    page.wait_for_function("async key=>!(await (await import('./evidence-intent.mjs')).pendingEvidence(key))",arg=record_key)
    def owner_rpc(method,payload):
        response=ctx.request.post(base+"/rest/v1/rpc/"+method,headers=owner_headers,data=payload)
        assert response.ok,(method,response.status)
        if response.body():return response.json()
    files=owner_rpc("list_evidence",{"p_case":fixture["caseId"]})
    assert [row["id"] for row in files if row["shard_id"]==shard_with_lost_reply]==[replies[0]]
    def advance(action):
        command={"p_workspace":fixture["workspace"],"p_operation":str(uuid.uuid4()),"p_command":"advance","p_payload":{"id":shard_with_lost_reply,"action":action,"tag":"HAND"}}
        owner_rpc("sync_operation",command)
        owner_rpc("sync_operation",command)
    advance("master_accept")
    advance("client_accept")
    snapshot=owner_rpc("workspace_snapshot",{"p_workspace":fixture["workspace"]})
    awards=[row for row in snapshot["merit"] if row["shard_id"]==shard_with_lost_reply]
    assert len(awards)==1 and int(awards[0]["amount_cents"])==50
    record=next(s for s in snapshot["shards"] if s["id"]==shard_with_lost_reply)
    assert record["status"]=="accepted" and record["evidence"]==[replies[0]]
    logout()
    assert not errors,errors
    assert not api_errors,api_errors
    # Restrict diagnostics to sanitized, credential-free messages; websocket URLs may include the local anon key.
    import re
    safe=lambda text: re.sub(r"(https?|wss?)://[^\s]+","[request]",text)
    assert not console_errors,[safe(text) for text in console_errors]
    # A second real login uses a service worker. Only static UI assets may appear in Cache Storage.
    cache_ctx=browser.new_context(service_workers="allow")
    cache_page=cache_ctx.new_page()
    cache_page.goto(f"http://127.0.0.1:{server.server_port}/cloud.html")
    cache_page.locator("#email").fill(fixture["worker"])
    cache_page.locator("#password").fill(fixture["password"])
    cache_page.locator("#login").click()
    expect(cache_page.locator("#caseid option")).to_have_count(1)
    cache_page.evaluate("navigator.serviceWorker.ready")
    cache_page.wait_for_function("!!navigator.serviceWorker.controller")
    keys=cache_page.evaluate("""async()=>{const keys=await caches.keys();return (await Promise.all(keys.map(async k=>(await (await caches.open(k)).keys()).map(r=>new URL(r.url).pathname)))).flat()}""")
    assert any(path.endswith("/cloud.html") for path in keys)
    assert not any("/rpc/" in path or "/storage/v1/" in path or "/auth/v1/" in path for path in keys)
    cache_ctx.close()
    browser.close()
server.shutdown()
print("Browser pilot passed: five widths, signed-in navigation, map, session reload, offline replay, lost registration reply, reload, identity switch, offline retry, one stored photo and one Merit award.")
