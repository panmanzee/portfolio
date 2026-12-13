#!/usr/bin/env python3
# html checks: ids, local files, alt text, external links
import sys, re, pathlib, urllib.request, urllib.error
from html.parser import HTMLParser
root = pathlib.Path(__file__).resolve().parent.parent / "site"
offline = "--offline" in sys.argv
errs = []

class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.ids=set(); s.links=[]; s.h=[]; s.stack=[]
    def handle_starttag(s, tag, a):
        a = dict(a)
        if "id" in a:
            if a["id"] in s.ids: errs.append("duplicate id " + a["id"])
            s.ids.add(a["id"])
        if tag == "img":
            if not a.get("alt"): errs.append("img without alt: " + a.get("src", "?"))
            if not (a.get("width") and a.get("height")): errs.append("img without size: " + a.get("src", "?"))
        for k in ("href", "src"):
            if k in a and tag != "a" or (tag == "a" and k == "href" and k in a):
                s.links.append(a[k])
        if tag in ("h1","h2","h3"): s.h.append(int(tag[1]))

p = P(); html = (root / "index.html").read_text(); p.feed(html)
if p.h.count(1) != 1: errs.append("need exactly one h1")
if not re.search(r'<html lang="', html): errs.append("html lang missing")
ext = []
for l in p.links:
    if l.startswith("#"):
        if l[1:] not in p.ids: errs.append("broken anchor " + l)
    elif l.startswith(("http://", "https://")): ext.append(l)
    elif l.startswith("mailto:"): pass
    elif not (root / l).exists(): errs.append("missing file " + l)
# modules loaded from js files (dynamic import) must exist too
for js in (root / "js").glob("*.js"):
    for m in re.findall(r"""import\(\s*['"](\./[^'"]+)['"]\s*\)""", js.read_text()):
        if not (js.parent / m).exists(): errs.append(f"missing module {m} (from js/{js.name})")
if "<script>" in html or re.search(r"<script(?![^>]*\bsrc=)[^>]*>", html): errs.append("inline script (CSP allows only 'self')")
if re.search(r'\sstyle="', html): errs.append("inline style attribute (CSP allows only 'self')")
if not offline:
    for u in sorted(set(ext)):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "linkcheck"}), timeout=20)
            print(r.status, u)
        except urllib.error.HTTPError as e:
            if e.code in (429, 999): print("WARN", e.code, u)
            else: errs.append(f"{u}: {e}")
        except Exception as e:
            errs.append(f"{u}: {e}")
for e in errs: print("ERROR", e)
print("links:", len(p.links), "external:", len(set(ext)), "errors:", len(errs))
sys.exit(1 if errs else 0)
