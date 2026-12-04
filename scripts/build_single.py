"""Build dist/QALA2050.html — the whole app in ONE file (CSS + JS inlined).
Usage: python3 scripts/build_single.py"""
import re, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')
css = (root / 'css/app.css').read_text(encoding='utf-8')
html = re.sub(r'<link rel="stylesheet" href="css/app\.css(\?v=[^"]*)?">', lambda m: '<style>\n' + css + '\n</style>', html)
def inline(m):
    js = (root / m.group(1)).read_text(encoding='utf-8')
    assert '</script' not in js.lower(), m.group(1)
    return '<script>\n/* ' + m.group(1) + ' */\n' + js + '\n</script>'
html = re.sub(r'<script src="(js/[^"?]+)(?:\?v=[^"]*)?"></script>', inline, html)
assert 'src="js/' not in html
# brand images as data URIs so the single file works on its own
import base64, mimetypes
def datauri(m):
    f = root / m.group(1); mt = mimetypes.guess_type(str(f))[0]
    return 'data:' + mt + ';base64,' + base64.b64encode(f.read_bytes()).decode()
html = re.sub(r'<link rel="preload" as="image" href="assets/digi-qala-intro\.jpg"[^>]*>', '', html)
html = re.sub(r'(assets/digi-qala-(?:16|32|128|intro)\.(?:png|jpg))', datauri, html)
html = re.sub(r'<link rel="apple-touch-icon"[^>]*>|<meta property="og:image"[^>]*>', '', html)
out = root / 'dist'; out.mkdir(exist_ok=True)
(out / 'QALA2050.html').write_text(html, encoding='utf-8')
print('dist/QALA2050.html', len(html.encode()) // 1024, 'KB')
