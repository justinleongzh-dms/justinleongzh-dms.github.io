# Run this before every commit: python3 stamp.py
# It adds a version to each style and script link, so browsers never mix old and new files.
import hashlib
import json
import re
from pathlib import Path

def version(path):
    return hashlib.sha1(Path(path).read_bytes()).hexdigest()[:8]

# 1. style files, in every page
for page in ["index.html", "cv.html", "404.html"]:
    text = Path(page).read_text()
    for name in ["site.css", "cv.css"]:
        link = f"assets/{name}?v={version('assets/' + name)}"
        text = re.sub(rf'assets/{name}(\?v=\w+)?(?=")', link, text)
    Path(page).write_text(text)

# 2. script files, in the list at the bottom of index.html
scripts = {}
for path in sorted(Path("assets").glob("*.js")):
    scripts[f"./{path}"] = f"./{path}?v={version(path)}"
text = Path("index.html").read_text()
start = text.index('<script type="importmap">')
end = text.index("</script>", start)
text = text[:start] + '<script type="importmap">' + json.dumps({"imports": scripts}) + text[end:]
text = re.sub(r'src="assets/site\.js(\?v=\w+)?"', f'src="assets/site.js?v={version("assets/site.js")}"', text)
Path("index.html").write_text(text)
print("stamped", len(scripts), "scripts and 2 style files")
