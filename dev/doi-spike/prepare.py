"""Dev harness only: turn a saved AI-chat page into a test page for content-doi.js.

Strips the page's own scripts and CSP, then appends the shim and the extension scripts, so the
page can be served from the extension root (python -m http.server) and opened in a browser.

    python prepare.py SAVED_PAGE.html OUT_NAME
writes dev/fixtures/OUT_NAME.html (gitignored: saved chats stay local).
"""
import re
import sys
from pathlib import Path

SCRIPTS = [
    "/dev/doi-spike/shim.js",
    "/lib/sql-wasm.js",
    "/offscreen.js",
    "/doi-resolver.js",
    "/content-common.js",
    "/content-doi.js",
    "/content-ris.js",
]


def main(src: str, name: str) -> None:
    html = Path(src).read_text(encoding="utf-8", errors="replace")
    html = re.sub(r"<script\b[^>]*>.*?</script>", "", html, flags=re.S | re.I)
    html = re.sub(r"<script\b[^>]*/>", "", html, flags=re.I)
    html = re.sub(r"<meta[^>]+Content-Security-Policy[^>]*>", "", html, flags=re.I)
    tags = "".join(f'<script src="{s}"></script>' for s in SCRIPTS)
    if re.search(r"</body>", html, flags=re.I):
        html = re.sub(r"</body>", tags + "</body>", html, count=1, flags=re.I)
    else:
        html += tags
    out = Path(__file__).resolve().parent.parent / "fixtures" / f"{name}.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(html, encoding="utf-8")
    print(out)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
