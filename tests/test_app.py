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


class PythonAndClaudeTest(unittest.TestCase):
    """Python files are scanned, and the API key and source code are never saved."""

    def test_python_scan_and_key_handling(self):
        with sync_playwright() as p:
            browser = p.chromium.launch()
            page, sent = browser.new_page(), []

            def reply(route):
                sent.append(route.request.post_data or "")
                route.fulfill(status=200, headers={"access-control-allow-origin": "*"}, content_type="application/json",
                              body='{"content":[{"type":"text","text":"FOUND <img src=x>"}],"usage":{},"stop_reason":"end_turn"}')

            page.route("https://api.anthropic.com/**", reply)
            page.goto(PAGE)
            page.evaluate("""t => { CUR = ingest('a.py', t, t.length); TAB = 'red'; location.hash = 'upload'; route() }""",
                          '# eval(x)\npassword = "hunter2hunter2"\neval(data)\n')
            hits = page.evaluate("DB.assets[CUR].F.map(f => [f.title, f.count])")
            self.assertIn(["Python eval() or exec()", 1], hits)
            page.fill("#aikey", "test-key-not-real")
            page.click("[data-airun=red]")
            page.wait_for_function("document.querySelector('#ai-red').textContent.includes('FOUND')")
            self.assertEqual(page.locator("#ai-red img").count(), 0)
            self.assertNotIn("hunter2", "".join(sent))
            self.assertNotIn("test-key-not-real", page.evaluate("JSON.stringify(localStorage)"))
            browser.close()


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
