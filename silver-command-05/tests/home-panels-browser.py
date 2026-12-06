"""Existing Local First context, independent panels and a real unsent Grid draft."""
import sys
from playwright.sync_api import expect, sync_playwright


def verify(browser, url):
    ctx = browser.new_context(viewport={"width": 390, "height": 844},
                              has_touch=True, service_workers="block", reduced_motion="reduce")
    page = ctx.new_page()
    page.goto(url + "#register")
    page.locator("#nv94-name").fill("Home panels test")
    page.locator("#nv94-email").fill("home-panels@example.test")
    page.locator("#nv94-password").fill("Test-fixture-pass-82")
    page.locator("#nv90-auth-form [type=submit]").click()
    strip = page.get_by_role("group", name="Режимы главной")
    map_panel = page.locator("#home-mode-1")
    mobile_primary = page.locator("[data-home-primary-mobile]")
    right_control = strip.get_by_role("button", name="Чаты и действия")
    left = page.locator("#home-primary-panel")
    right = page.locator("#home-secondary-panel")
    choose = map_panel.locator("[data-map-select]")
    value = choose.locator("option").last.get_attribute("value")
    choose.select_option(value)
    mobile_primary.click()
    expect(left).to_be_visible()
    expect(left).to_contain_text("Home panels test")
    expect(left).to_contain_text("Учебная карта")
    expect(right).to_be_hidden()
    right_control.click()
    expect(right).to_be_visible()
    expect(left).to_be_visible()
    assert left.bounding_box()["x"] + left.bounding_box()["width"] <= right.bounding_box()["x"]
    right_instance = right.element_handle()
    strip.get_by_role("button", name="Задачи").click()
    expect(left).to_be_visible()
    expect(right).to_be_visible()
    assert right.evaluate("(el, saved) => el === saved", right_instance)
    strip.get_by_role("button", name="Карта").click()
    expect(choose).to_have_value(value)
    left.get_by_role("button", name="Закрыть панель «Объект и профиль»").click()
    expect(right).to_be_visible()
    expect(left).to_be_hidden()
    expect(mobile_primary).to_be_focused()
    mobile_primary.click()
    for width in (320, 375, 390, 430, 1440):
        page.set_viewport_size({"width":width,"height":844})
        expect(left).to_be_visible()
        expect(right).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
        assert left.bounding_box()["x"] + left.bounding_box()["width"] <= right.bounding_box()["x"], width
    page.set_viewport_size({"width":390,"height":844})
    right.get_by_role("button", name="Закрыть панель «Чаты и действия»").press("Escape")
    expect(right).to_be_hidden()
    expect(left).to_be_visible()
    mobile_primary.click()

    page.locator(".command [data-action=new-case]:visible").first.click()
    page.locator('#editor [name="title"]').fill("Панель: тестовый объект")
    page.locator('#editor [name="address"]').fill("Teststraße 1, Stockach")
    page.locator('#editor [name="price"]').fill("1000")
    page.locator('#editor [type="submit"]').click()
    expect(page.locator("#dialog")).to_be_hidden()
    page.goto(url + "#dashboard")
    case_picker = map_panel.locator("#dna-map-case")
    expect(case_picker).to_be_visible()
    case_picker.select_option(label="Панель: тестовый объект")
    mobile_primary.click()
    right_control.click()
    expect(left).to_contain_text("Панель: тестовый объект")
    expect(right.get_by_role("button", name="Фото объекта")).to_be_visible()
    expect(right.get_by_text("Действия по Case")).to_be_visible()
    mobile_primary.click()
    right_control.click()

    page.goto(url + "#alpha-lab")
    page.locator('#app [data-action=sandbox]:visible').first.click()
    expect(page.locator(".labnotice")).to_be_visible()
    page.goto(url + "#dashboard")
    right_control.click()
    right.locator("[data-work-command=grid-contact] [type=submit]").first.click()
    expect(right).to_be_visible()  # Keep the panel open across the committed redraw.
    draft = right.locator("[data-work-command=grid-message] input[name=text]").first
    expect(draft).to_be_visible()
    draft.fill("Неотправленный черновик")
    draft_handle = draft.element_handle()
    strip.get_by_role("button", name="GRID").click()
    mobile_primary.click()
    expect(right).to_be_visible()
    assert draft.evaluate("(el, saved) => el === saved", draft_handle)
    expect(draft).to_have_value("Неотправленный черновик")
    expect(right.get_by_text("Неотправленный черновик", exact=True)).to_have_count(0)
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        engine = sys.argv[2] if len(sys.argv) > 2 else "chromium"
        browser = getattr(pw, engine).launch()
        verify(browser, sys.argv[1])
        browser.close()
        print(f"{engine}: Home context panels passed")
