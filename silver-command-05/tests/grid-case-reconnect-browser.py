"""Focused browser test of the actual Case form with a synthetic API (not Supabase)."""
import functools
import json
import os
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
from playwright.sync_api import expect, sync_playwright

APP = Path(__file__).resolve().parents[1]
HTML = """<!doctype html><meta charset="utf-8">
<style>#gridCaseCreate label {display:block;margin:10px}</style>
<div id="atlas"></div><div id="mapPane"><div id="mapFrame"></div></div>
<div id="silverHome"></div><div id="silverGridHint"></div><div id="caseLinks"></div>
<button id="cloudNav"></button><button id="logout"></button>
<select id="spaces"><option value="workspace">Команда</option></select>
<select id="caseid"></select><button id="open">Создать Case</button>
<script type="module">
import {setupGridNetwork} from './grid-network-ui.mjs';
let account=sessionStorage.getItem('test-account')||'owner', epoch=1;
const el=id=>document.getElementById(id);
const state={listings:[],recent:[],applications:[],representations:[]};
const mock={
  snapshot:async()=>({...state,owned_workspaces:account==='owner'?['workspace']:[]}),
  createCase:async body=>{
    const response=await fetch('/test-create',{method:'POST',body:JSON.stringify(body)});
    if(!response.ok)throw Error('Сохранение не подтверждено');
    return await response.json();
  }
};
const ui=setupGridNetwork(el,mock,()=>JSON.stringify([epoch,account]));
el('open').onclick=()=>el('gridCaseCreate').hidden=false;
window.switchTestAccount=async next=>{
  ui.clear();account=next;epoch++;sessionStorage.setItem('test-account',next);await ui.refresh();
};
await ui.refresh();void ui.resumeCase();
</script>"""


class TestHost(SimpleHTTPRequestHandler):
    def do_GET(self):
        if urlsplit(self.path).path != "/test-case":
            return super().do_GET()
        body = HTML.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_):
        pass


def test_reconnect(browser, url):
    context = browser.new_context(viewport={"width":390, "height":844},service_workers="block")
    page = context.new_page()
    errors = []
    attempts = []
    cases = {}
    lost_replies = set()
    page.on("pageerror", lambda e: errors.append(str(e)))

    def fake_create(route):
        draft = route.request.post_data_json
        assert draft["actor"] == "owner" and draft["workspace"] == "workspace"
        case_id = draft["case_id"]
        attempts.append(draft)
        assert cases.setdefault(case_id, draft) == draft
        if draft["title"] == "Lost reply" and case_id not in lost_replies:
            lost_replies.add(case_id)
            route.abort("failed")
        else:
            route.fulfill(json=case_id)

    page.route("**/test-create", fake_create)
    key = json.dumps(["nvtsk.case.create.v1", "owner", "workspace"], separators=(",",":"))
    read = lambda: page.evaluate("k=>JSON.parse(localStorage.getItem(k))",key)

    def open_form(title):
        form=page.locator("#gridCaseCreate")
        expect(form).to_have_attribute("data-enabled","true")
        page.get_by_role("button",name="Создать Case",exact=True).click()
        title_input=form.get_by_label("Название проекта")
        budget_input=form.get_by_label("Бюджет, €")
        # Populate only form inputs in this synthetic harness; the real Supabase
        # pilot uses Playwright typing through the production mobile UI.
        for field,value in ((title_input,title),(budget_input,"100,00")):
            field.evaluate("(input,value)=>{input.value=value;input.dispatchEvent(new Event('input',{bubbles:true}));}",value)
            expect(field).to_have_value(value)
        return form

    page.goto(url)
    form=open_form("Offline case")
    context.set_offline(True)
    page.wait_for_function("()=>!navigator.onLine")
    expect(form.get_by_label("Название проекта")).to_have_value("Offline case")
    expect(form.get_by_label("Бюджет, €")).to_have_value("100,00")
    form.get_by_role("button",name="Сохранить Case").click()
    try:
        expect(form.get_by_role("status")).to_contain_text("Отправим при подключении")
    except AssertionError:
        print("Case form diagnostic:", page.evaluate("""() => ({
            online:navigator.onLine,
            controls:[...document.querySelectorAll('#gridCaseCreate input')].map(e=>[e.value,e.validity.valid])
        })"""), "JavaScript errors:",errors,flush=True)
        raise
    first=read()
    assert first["budget_cents"]==10000 and attempts==[]
    context.set_offline(False)
    expect(form.get_by_role("status")).to_contain_text("Case сохранён.")
    assert attempts==[first] and len(cases)==1 and read() is None

    form=open_form("Lost reply")
    form.get_by_role("button",name="Сохранить Case").click()
    expect(form.get_by_role("button",name="Повторить сохранение")).to_be_enabled()
    lost=read()
    assert attempts==[first,lost] and len(cases)==2
    # Another account reconnects: it must neither display nor replay the owner's draft.
    context.set_offline(True)
    page.evaluate("()=>switchTestAccount('outsider')")
    expect(form).to_have_attribute("data-enabled","false")
    context.set_offline(False)
    expect(form).to_have_attribute("data-enabled","false")
    assert attempts==[first,lost] and read()==lost

    # Restore the owner and reload. The same saved payload is replayed through its owner scope.
    page.evaluate("()=>switchTestAccount('owner')")
    page.reload()
    page.wait_for_function("key=>localStorage.getItem(key)===null",arg=key)
    assert attempts==[first,lost,lost] and len(cases)==2
    assert not errors,errors
    context.close()


if __name__=="__main__":
    with ThreadingHTTPServer(("127.0.0.1",0),functools.partial(TestHost,directory=str(APP))) as server:
        Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as pw:
                name=os.environ.get("ENGINE","chromium")
                browser=getattr(pw,name).launch()
                test_reconnect(browser,f"http://127.0.0.1:{server.server_port}/test-case")
                browser.close()
        finally:
            server.shutdown()
    print(f"{name}: Case form reconnect, response loss, same-payload replay, account isolation passed (synthetic API).")
