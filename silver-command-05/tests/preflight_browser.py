"""E01, E02, P05 and UI01 against the real browser and IndexedDB."""
from playwright.sync_api import expect


def check_atomicity_and_privacy(browser, url):
    context = browser.new_context(viewport={"width":390, "height":844}, service_workers="block")
    page = context.new_page()
    page.on("dialog", lambda dialog: dialog.accept())

    def register(email, name):
        page.goto(url + "#register")
        expect(page.locator("#nv94-name")).to_be_visible()
        page.locator("#nv94-name").fill(name)
        page.locator("#nv94-email").fill(email)
        page.locator("#nv94-password").fill("Test-fixture-pass-82")
        page.locator("#nv90-auth-form [type=submit]").click()
        expect(page.locator("#app [data-action=new-case]").first).to_be_visible()

    register("installer-a@example.test", "Монтажник A")
    email_before = page.evaluate("account().email")
    expect(page.locator(".home-deck")).to_be_visible()
    assert page.locator("[data-home-section]").count() >= 4
    for i in range(4):
        page.locator(f'[data-home-section="{i}"]').first.click()
        expect(page.locator(f'[data-home-section="{i}"]').first).to_have_attribute("aria-pressed", "true")
    # Use the same command entry point as the forms and the real session actor.
    assert page.evaluate("""async () => {
      const me = state.actor;
      return await dispatch('case',{id:'qa-case',title:'Private roof A',city:'Stockach',price:1000})
        && await dispatch('shard',{id:'qa-shard',caseId:'qa-case',title:'Монтаж',
          kind:'DC',assignee:me,price:250,skill:'dc-montage'})
        && await dispatch('submit',{shardId:'qa-shard'});
    }""")
    read_state = """async () => {
      const record=JSON.parse(await projectLoad(KEY));
      const data=record.data, sh=data.shards.find(s=>s.id==='qa-shard');
      return {events:record.audit.events.length, status:sh.status,
        released:NVModel.financialCase(data,'qa-case').meritReleased,
        skills:NVModel.work.skillGrid(data,'personal',data.actor)};
    }"""
    before = page.evaluate(read_state)
    assert before["released"] == 0
    assert not page.evaluate("""async () => {
      const put=IDBObjectStore.prototype.put;
      IDBObjectStore.prototype.put=function(...args) {
        const request=put.apply(this,args);
        if(this.name==='records') this.transaction.abort();
        return request;
      };
      try { return await dispatch('finance-self-accept',{shardId:'qa-shard'},'accept-qa-shard'); }
      finally { IDBObjectStore.prototype.put=put; }
    }""")
    assert page.evaluate(read_state) == before
    assert page.evaluate("state.shards.find(s=>s.id==='qa-shard').status") == "submitted"
    second = context.new_page()
    second.on("dialog", lambda dialog: dialog.accept())
    second.goto(url + "#dashboard")
    expect(second.locator(".home-deck")).to_be_visible()
    # Both tabs capture the same revision before the first transaction is allowed to commit.
    page.evaluate("""async () => {
      window.writeGate=new Promise(resolve=>window.releaseWrite=resolve);
      const old=projectWrite;
      projectWrite=async (...args)=>{window.firstReady=true;await window.writeGate;return old(...args);};
      window.accepted=dispatch('finance-self-accept',{shardId:'qa-shard'},'accept-qa-shard');
    }""")
    page.wait_for_function("window.firstReady === true")
    second.evaluate("""() => {window.accepted=dispatch('finance-self-accept',
                          {shardId:'qa-shard'},'accept-qa-shard');}""")
    page.evaluate("window.releaseWrite()")
    assert page.evaluate("window.accepted") and second.evaluate("window.accepted")
    second.close()
    page.reload()
    expect(page.locator(".home-deck")).to_be_visible()
    after = page.evaluate(read_state)
    assert after["events"] == before["events"]+1 and after["released"] == 25000
    assert sum(row["merit"] for row in after["skills"]) == 25000
    assert page.evaluate("account().email") == email_before
    page.goto(url + "#start")
    page.locator("[data-auth-logout]:visible").first.click()
    expect(page.locator("#nv90-auth-form")).to_be_visible()
    register("installer-b@example.test", "Монтажник B")
    assert page.evaluate("state.cases.every(c=>c.id!=='qa-case')")
    page.reload()
    expect(page.locator(".home-deck")).to_be_visible()
    assert page.evaluate("account().email") == "installer-b@example.test"
    assert page.evaluate("state.shards.every(s=>s.id!=='qa-shard')")
    context.close()
    print("E01/E02/P05/UI01 passed in the browser: aborted write, competing tabs, private accounts and Home.")
