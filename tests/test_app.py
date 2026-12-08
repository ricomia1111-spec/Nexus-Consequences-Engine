"""Smoke test. Needs Playwright with Chromium. Run: python -m unittest discover tests"""
import unittest
from pathlib import Path
from playwright.sync_api import sync_playwright

PAGE = (Path(__file__).parents[1] / "dist" / "NEXUS.html").as_uri()


class AppTest(unittest.TestCase):
    def test_loads_and_escapes(self):
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page, errors = browser.new_page(), []
            page.on("pageerror", lambda e: errors.append(str(e)))
            page.goto(PAGE)
            self.assertEqual(page.evaluate("esc(`'<`)"), "&#39;&lt;")
            self.assertEqual(errors, [])
            browser.close()

HOSTILE = """<html><head><title><img src=x onerror=window.pwned=1></title></head><body>
<form action="http://a.test/'\\"><img src=x onerror=window.pwned=2>"></form>
<script src="https://b.test/'\\"><img src=x onerror=window.pwned=3>"></script>
<script>eval(location.hash); fetch("https://c.test/<img src=x onerror=window.pwned=4>")</script></body></html>"""
NAME = "'\"><img src=x onerror=window.pwned=5>.html"


class HostileInputTest(unittest.TestCase):
    """Import a malicious file, render every screen, and check nothing was injected."""

    def test_scanner_and_rendering(self):
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page = browser.new_page()
            page.route("http*://**", lambda route: route.abort())
            page.on("dialog", lambda d: d.dismiss())
            page.goto(PAGE)
            page.evaluate("async ([n, t]) => { await ingest(n, t, t.length) }", [NAME, HOSTILE])
            titles = page.evaluate("Object.values(DB.assets).flatMap(a => a.F.map(f => f.title))")
            self.assertTrue(any("eval" in t for t in titles), titles)
            injected = "document.querySelectorAll('img[src=x]').length + (window.pwned || 0)"
            for screen in page.evaluate("Object.keys(V)"):
                page.evaluate("s => { location.hash = s; route(1) }", screen)
                self.assertEqual(page.evaluate(injected), 0, screen)
            for node in page.evaluate("Object.keys(DB.nodes)"):
                page.evaluate("id => { SEL = id; location.hash = 'graph'; route(1) }", node)
                self.assertEqual(page.evaluate(injected), 0, node)
            page.evaluate("REVIEW = Object.keys(DB.assets)[0]; route(1)")
            self.assertEqual(page.evaluate(injected), 0, "review overlay")
            browser.close()
