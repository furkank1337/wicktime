#!/usr/bin/env python3
"""Static checks on the exported web app before it is deployed.
Usage: python3 .github/scripts/check_web.py dist-web"""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

root = Path(sys.argv[1])
errors: list[str] = []


def err(msg: str) -> None:
    errors.append(msg)


class Refs(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs: list[tuple[str, str, str]] = []
        self.csp = False

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == "meta" and (a.get("http-equiv") or "").lower() == "content-security-policy":
            self.csp = True
        for attr in ("src", "href"):
            if attr in a and a[attr]:
                self.refs.append((tag, attr, a[attr]))


required = ["index.html", "404.html", "download/index.html", "manifest.webmanifest", "sw.js", "privacy/index.html", "tr/gizlilik/index.html", "robots.txt", "sitemap.xml", "og.jpg"]
for f in required:
    if not (root / f).is_file():
        err(f"missing {f}")

for sid in ("chime", "pulse", "rise", "bell"):
    if not (root / "sounds" / f"{sid}.m4a").is_file():
        err(f"missing sound {sid}.m4a")

for html in root.rglob("*.html"):
    p = Refs()
    p.feed(html.read_text(encoding="utf-8"))
    rel = html.relative_to(root)
    if not p.csp:
        err(f"{rel}: no Content-Security-Policy")
    for tag, attr, url in p.refs:
        if tag in ("script", "img", "link") and re.match(r"^(https?:)?//", url) and not (tag == "link" and url.startswith("https://wicktime.today/")):
            if tag == "link" and attr == "href":
                # only rel=alternate/canonical may point to our own domain; anything else would load a third-party resource
                err(f"{rel}: external <link> {url}")
            else:
                err(f"{rel}: external <{tag}> {url}")
        if url.startswith("/") and not url.startswith("//"):
            path = url.split("#")[0].split("?")[0]
            target = root / path.lstrip("/")
            if path.endswith("/"):
                target = target / "index.html"
            if not target.exists():
                err(f"{rel}: broken link {url}")

index = (root / "index.html").read_text(encoding="utf-8") if (root / "index.html").exists() else ""
if not re.search(r'<script src="/_expo/static/js/web/[^"]+\.js"', index):
    err("index.html: app bundle script not injected")

try:
    m = json.loads((root / "manifest.webmanifest").read_text(encoding="utf-8"))
    for icon in m.get("icons", []):
        if not (root / icon["src"].lstrip("/")).is_file():
            err(f"manifest icon missing {icon['src']}")
    if m.get("start_url") != "/" or m.get("display") != "standalone":
        err("manifest: start_url/display")
except Exception as e:  # noqa: BLE001
    err(f"manifest.webmanifest: {e}")

sw = (root / "sw.js").read_text(encoding="utf-8") if (root / "sw.js").exists() else ""
if "__BUILD__" in sw:
    err("sw.js: cache name not stamped")

if errors:
    print("\n".join("ERROR " + e for e in errors))
    sys.exit(1)
print(f"web export OK: {sum(1 for _ in root.rglob('*') if _.is_file())} files")
