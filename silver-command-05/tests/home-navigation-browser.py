"""Local First home navigation smoke test against a separately served checkout."""
import os
import sys
from playwright.sync_api import expect, sync_playwright


def verify(browser, url):
    ctx = browser.new_context(viewport={"width": 390, "height": 844},
                              has_touch=True, service_workers="block")
    page = ctx.new_page()
    page.goto(url + "#register")
    page.locator("#nv94-name").fill("Home navigation test")
    page.locator("#nv94-email").fill("home-nav@example.test")
    page.locator("#nv94-password").fill("Test-fixture-pass-82")
    page.locator("#nv90-auth-form [type=submit]").click()
    strip = page.get_by_role("group", name="Режимы главной")
    map_mode = strip.get_by_role("button", name="Карта")
    map_panel = page.locator("#home-mode-1")
    expect(map_panel.get_by_role("heading", name="Моя работа на карте")).to_be_visible()
    expect(map_mode).to_have_attribute("aria-pressed", "true")
    expect(map_panel.get_by_text("Текущая задача:")).to_have_count(0)
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    assert strip.bounding_box()["y"] < page.locator(".field-dock").bounding_box()["y"]
    picker = map_panel.locator("[data-map-select]")
    value = picker.locator("option").last.get_attribute("value")
    picker.select_option(value)
    map_panel.locator("[data-map-zoom]").click()
    viewport = map_panel.locator(".region-window")
    viewport.evaluate("el => el.scrollTo(45, 28)")
    position = viewport.evaluate("el => [el.scrollLeft, el.scrollTop]")
    assert position[0] > 0
    saved_viewport = viewport.element_handle()

    def gesture(loc, start, end):
        for event, x in (("pointerdown", start), ("pointerup", end)):
            loc.dispatch_event(event, {
                "pointerId": 4, "pointerType": "touch", "isPrimary": True,
                "clientX": x, "clientY": 650, "bubbles": True,
            })

    gesture(viewport, 280, 100)
    expect(map_mode).to_have_attribute("aria-pressed", "true")
    strip.get_by_role("button", name="Профиль").click()
    expect(map_panel).to_be_hidden()
    strip.get_by_role("button", name="Профиль").press("ArrowRight")
    expect(map_panel).to_be_visible()
    assert viewport.evaluate("(el, saved) => el === saved", saved_viewport)
    expect(picker).to_have_value(value)
    expect(map_panel.locator("[data-map-zoom]")).to_have_attribute("aria-pressed", "true")
    assert viewport.evaluate("el => [el.scrollLeft, el.scrollTop]") == position
    gesture(strip, 280, 100)
    expect(strip.get_by_role("button", name="GRID")).to_have_attribute("aria-pressed", "true")
    gesture(strip, 100, 280)
    expect(map_mode).to_have_attribute("aria-pressed", "true")

    for width in (320, 375, 390, 430, 1440):
        page.set_viewport_size({"width": width, "height": 844})
        expect(strip).to_be_visible()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), width
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as pw:
        engine = sys.argv[2] if len(sys.argv) > 2 else "chromium"
        path = os.environ.get("HOME_NAV_BROWSER_PATH")
        browser = getattr(pw, engine).launch(**({"executable_path": path} if path else {}))
        verify(browser, sys.argv[1])
        browser.close()
        print(f"{engine}: Home navigation passed")
