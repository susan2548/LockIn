"""Portable, offline browser preview. Keep example data out of the Android build."""
from base64 import b64encode
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / "app/src/main/assets"
DEMO = ROOT / "preview"


def read(name):
    return (ASSETS / name).read_text(encoding="utf-8")


def embed(match):
    name = match.group(1)
    mime = "image/png" if name.endswith(".png") else "font/woff2"
    return f"url(data:{mime};base64,{b64encode((ASSETS / name).read_bytes()).decode('ascii')})"


def css(match):
    text = re.sub(r'url\(([\w-]+\.(?:png|woff2))\)', embed, read(match.group(1)))
    return "<style>" + text + "</style>"


def script(match):
    body = read(match.group(1))
    if match.group(1) == "ui.js":
        body = body.replace('"pordee-demo"', 'window.previewKey')
        body = (DEMO / "sample.js").read_text(encoding="utf-8") + "\n" + body
    return "<script>" + body + "</script>"


def build(output="outputs/LockIn-Preview.html"):
    doc = re.sub(r'<link rel="stylesheet" href="([\w.-]+)">', css, read("index.html"))
    doc = re.sub(r'<script src="([\w.-]+)"></script>', script, doc)
    source = json.dumps(doc, ensure_ascii=False).replace("<", "\\u003c")
    html = (DEMO / "viewer.html").read_text(encoding="utf-8").replace("/*APP*/null", source)
    licenses = "\n".join(read(name) for name in ("OFL-exo.txt", "OFL-thai.txt"))
    html += "\n<!--\n" + licenses.replace("--", "—") + "\n-->\n"
    target = ROOT / output
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(html, encoding="utf-8")
    print(target)


if __name__ == "__main__":
    build()
