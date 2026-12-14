#!/usr/bin/env python3
# html checks across dist/**/*.html: ids, structure, no inline script/style, local files, alt text, external links
import sys, re, pathlib, urllib.request, urllib.error
from html.parser import HTMLParser

root = pathlib.Path(__file__).resolve().parent.parent / "dist"
root_resolved = root.resolve()
site_origin = "https://portfolio.pandeploy.dev"
offline = "--offline" in sys.argv
errs = []

class P(HTMLParser):
    def __init__(s, rel):
        super().__init__()
        s.rel = rel
        s.ids = set()
        s.links = []
        s.h = []
        s.in_script = False

    def handle_starttag(s, tag, a):
        a = dict(a)
        if tag == "style":
            errs.append(f"{s.rel}: inline <style>")
        if tag == "script":
            s.in_script = True
            if not a.get("src"):
                errs.append(f"{s.rel}: inline <script>")
        if "style" in a:
            errs.append(f"{s.rel}: inline style attribute on <{tag}>")
        if "id" in a:
            if a["id"] in s.ids:
                errs.append(f"{s.rel}: duplicate id {a['id']}")
            s.ids.add(a["id"])
        if tag == "img":
            if not a.get("alt"):
                errs.append(f"{s.rel}: img without alt: {a.get('src', '?')}")
            if not (a.get("width") and a.get("height")):
                errs.append(f"{s.rel}: img without size: {a.get('src', '?')}")
        for k in ("href", "src"):
            if (k in a and tag != "a") or (tag == "a" and k == "href" and k in a):
                s.links.append(a[k])
        if tag in ("h1", "h2", "h3"):
            s.h.append(int(tag[1]))

    def handle_data(s, data):
        if s.in_script and data.strip():
            errs.append(f"{s.rel}: inline <script> body")

    def handle_endtag(s, tag):
        if tag == "script":
            s.in_script = False

def resolve_local(page_path, link):
    path_part, _, frag = link.partition("#")
    path_part = path_part.split("?", 1)[0]
    if path_part == "":
        return page_path.resolve(), frag
    if path_part.startswith("/"):
        cand = root / path_part.lstrip("/")
    else:
        cand = page_path.parent / path_part
    if path_part.endswith("/") or cand.is_dir():
        cand = cand / "index.html"
    elif not cand.exists() and (cand / "index.html").is_file():
        cand = cand / "index.html"
    resolved = cand.resolve()
    try:
        resolved.relative_to(root_resolved)
    except ValueError:
        return None, frag
    return (resolved if resolved.is_file() else None), frag

pages = sorted(root.rglob("*.html")) if root.is_dir() else []
if not pages:
    errs.append("no html files found in dist/")

parsed = {}
for page in pages:
    rel = page.relative_to(root).as_posix()
    html = page.read_text(encoding="utf-8")
    p = P(rel)
    p.feed(html)
    p.close()
    if p.h.count(1) != 1:
        errs.append(f"{rel}: need exactly one h1")
    if not re.search(r'<html\b[^>]*\blang="', html):
        errs.append(f"{rel}: html lang missing")
    parsed[page.resolve()] = (page, rel, p)

ext = []
total_links = 0
for page_res, (page, rel, p) in parsed.items():
    total_links += len(p.links)
    for l in p.links:
        if l.startswith("mailto:"):
            continue
        if l == site_origin or l.startswith(site_origin + "/"):
            local = l[len(site_origin):] or "/"
            target, frag = resolve_local(page, local)
            if target is None:
                errs.append(f"{rel}: missing file {l}")
            elif frag and target in parsed and frag not in parsed[target][2].ids:
                errs.append(f"{rel}: broken anchor {l}")
        elif l.startswith(("http://", "https://")):
            ext.append(l)
        else:
            target, frag = resolve_local(page, l)
            if target is None:
                errs.append(f"{rel}: missing file {l}")
            elif frag and target in parsed and frag not in parsed[target][2].ids:
                errs.append(f"{rel}: broken anchor {l}")

if not offline:
    for u in sorted(set(ext)):
        try:
            r = urllib.request.urlopen(urllib.request.Request(u, headers={"User-Agent": "linkcheck"}), timeout=20)
            print(r.status, u)
        except urllib.error.HTTPError as e:
            if e.code in (429, 999):
                print("WARN", e.code, u)
            else:
                errs.append(f"{u}: {e}")
        except Exception as e:
            errs.append(f"{u}: {e}")

for e in errs:
    print("ERROR", e)
print("pages:", len(pages), "links:", total_links, "external:", len(set(ext)), "errors:", len(errs))
sys.exit(1 if errs else 0)
