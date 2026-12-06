"""E01, E02, P05 and UI01 through the browser UI and native IndexedDB."""
from playwright.sync_api import expect


def check_atomicity_and_privacy(browser, url):
    context = browser.new_context(viewport={"width":390, "height":844}, service_workers="block")
    page = context.new_page()
    dialogs = []
    def answer(dialog):
        dialogs.append(dialog.message)
        dialog.accept()
    page.on("dialog", answer)

    def register(email, name, *, open_route=True):
        if open_route:
            page.goto(url + "#register")
        expect(page.locator("#nv94-name")).to_be_visible()
        page.locator("#nv94-name").fill(name)
        page.locator("#nv94-email").fill(email)
        page.locator("#nv94-password").fill("Test-fixture-pass-82")
        page.locator("#nv90-auth-form [type=submit]").click()
        expect(page.locator(".home-deck")).to_be_visible()

    def action(name):
        return page.locator(f'[data-action="{name}"]:visible').first
    def save():
        page.locator('#editor [type="submit"]').click()
        expect(page.locator("#dialog")).not_to_be_visible()
    register("installer-a@example.test", "Монтажник A")
    for i in range(4):
        selector=page.locator(f'[data-home-section="{i}"]')
        selector.click()
        expect(selector).to_have_attribute("aria-pressed","true")
    page.goto(url + "#projects")
    action("new-case").click()
    page.locator('#editor [name="title"]').fill("Private roof A")
    page.locator('#editor [name="address"]').fill("Teststraße 1, Stockach")
    page.locator('#editor [name="price"]').fill("1000")
    save()
    page.goto(url + "#dashboard")
    action("new-shard").click()
    page.locator('#editor [name="title"]').fill("Solo DC QA")
    page.locator('#editor [name="price"]').fill("250")
    page.locator('#editor [name="assignee"]').select_option(label=page.locator('#editor [name="assignee"] option').filter(has_text="Монтажник A").first.text_content())
    save()
    # Read committed bytes; do not write fixtures or expose internal app methods.
    inspect="""async()=> {
      const db=await new Promise((ok,no)=>{const r=indexedDB.open('nvtsk-workspaces');r.onsuccess=()=>ok(r.result);r.onerror=no;});
      const result=await new Promise((ok,no)=>{const c=db.transaction('records').objectStore('records').openCursor();
        c.onerror=no;c.onsuccess=()=>{const row=c.result;if(!row){ok(null);return;}
          const rec=JSON.parse(row.value),d=rec.data,sh=d?.shards.find(s=>s.title==='Solo DC QA');
          if(!sh){row.continue();return;}
          ok({key:row.key,id:sh.id,status:sh.status,events:rec.audit.events.length,
            released:NVModel.financialCase(d,sh.caseId).meritReleased,
            skills:NVModel.work.skillGrid(d,'personal',sh.assignee).reduce((n,c)=>n+c.merit,0)});
        };});db.close();return result;
    }"""
    record=page.evaluate(inspect)
    shard_url=url+"#shard/"+record["id"]
    page.goto(shard_url)
    action("submit").click()
    expect(action("finance-self-accept")).to_be_visible()
    before=page.evaluate(inspect)
    assert before["released"]==0 and before["status"]=="submitted"
    page.evaluate("""() => {
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args) {
        const request=put.apply(this,args);
        if(this.name==='records'){IDBObjectStore.prototype.put=put;this.transaction.abort();window.writeAborted=true;}
        return request;
      };
    }""")
    action("finance-self-accept").click()
    page.wait_for_function("window.writeAborted === true")
    assert page.evaluate(inspect)==before
    expect(action("finance-self-accept")).to_be_visible()
    second=context.new_page()
    second.on("dialog",lambda dialog:dialog.accept())
    second.goto(shard_url)
    second_accept=second.locator('[data-action="finance-self-accept"]:visible').first
    expect(second_accept).to_be_visible()
    # Hold the same origin lock the app uses. Both UI clicks enqueue their commands at the same revision.
    if page.evaluate("Boolean(navigator.locks)"):
        page.evaluate("""key=>{navigator.locks.request(key,()=>new Promise(r=>{
            window.releaseTestLock=r;window.testLockReady=true;}));}""",before["key"])
        page.wait_for_function("window.testLockReady === true")
        action("finance-self-accept").click()
        second_accept.click()
        page.evaluate("window.releaseTestLock()")
    else:
        action("finance-self-accept").evaluate("b=>b.click()")
        second_accept.evaluate("b=>b.click()")
    expect(action("finance-self-accept")).not_to_be_visible()
    expect(second_accept).not_to_be_visible()
    second.close()
    page.reload()
    expect(page.locator("#app")).to_contain_text("Solo DC QA")
    after=page.evaluate(inspect)
    assert after["events"]==before["events"]+1 and after["released"]==after["skills"]==25000,after
    # Ordinary logout opens sign-in; ordinary signup does not inherit #start.
    page.goto(url+"#settings")
    page.get_by_role("button", name="Выйти", exact=True).click()
    expect(page).to_have_url(url+"#login")
    expect(page.locator("#nv90-auth-form")).to_be_visible()
    expect(page.locator("#starter-file")).to_have_count(0)
    page.get_by_role("button", name="Создать аккаунт", exact=True).click()
    expect(page).to_have_url(url+"#register")
    register("installer-b@example.test","Монтажник B",open_route=False)
    page.goto(shard_url)
    expect(page.locator("#app")).not_to_contain_text("Solo DC QA")
    page.goto(url+"#projects")
    page.reload()
    expect(page.locator('#app [data-action=new-case]').first).to_be_visible()
    expect(page.locator("#app")).not_to_contain_text("Private roof A")
    # Explicit invitation exit still requires a file and offers a separate signup.
    page.goto(url+"#start")
    page.get_by_role("button", name="Выйти и открыть приглашение").click()
    expect(page).to_have_url(url+"#start")
    expect(page.locator("#starter-file")).to_be_visible()
    expect(page.locator("#nv90-auth-form")).to_be_hidden()
    page.get_by_role("link", name="Создать профиль без приглашения").click()
    expect(page).to_have_url(url+"#register")
    expect(page.locator("#nv94-name")).to_be_visible()
    context.close()
    print("E01/E02/P05/UI01 passed in the browser: aborted write, competing tabs, private accounts and Home.")
