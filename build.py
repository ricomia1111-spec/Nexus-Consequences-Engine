"""Assemble src/ into the single offline file dist/NEXUS.html. Run: python build.py"""
from pathlib import Path
SRC = Path(__file__).parent / "src"


def build() -> str:
    read = lambda p: p.read_text("utf-8")
    page = read(SRC / "index.html")
    for css in sorted((SRC / "css").glob("*.css")):
        page = page.replace("{{css%s}}" % css.stem, read(css))
    app = "".join(read(p) for p in sorted((SRC / "app").glob("*.js")))
    # App goes in before vendor so vendor text is never searched for placeholders.
    page = page.replace("{{app}}", app, 1)
    return page.replace("{{vendor}}", read(SRC / "vendor" / "parser.js"), 1)


if __name__ == "__main__":
    out = SRC.parent / "dist" / "NEXUS.html"
    out.parent.mkdir(exist_ok=True)
    out.write_text(build(), "utf-8")
    print(f"Built {out}")
