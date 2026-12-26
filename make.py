#!/usr/bin/env python3
"""Refreshes this site's copy of the library from a checkout of JORJ1989F/JORJ1989F.

    python3 make.py ../JORJ1989F

New games do not need this: the pages read the live list. Run it when the look of the library itself changes.
Produced by Jack Orville Rose Jr.
"""
import pathlib, shutil, sys

SITE = 'https://jorj1989f.github.io/JORJ1989F/'
src, here = pathlib.Path(sys.argv[1]) / 'library', pathlib.Path(__file__).resolve().parent
out = here / 'library'; shutil.rmtree(out, ignore_errors=True)
shutil.copytree(src, out, ignore=shutil.ignore_patterns('make-*.py', 'go.html', '__pycache__'))

def swap(name, *pairs):
    p = out / name; s = p.read_text(encoding='utf8')
    for a, b in pairs:
        assert a in s, f'{name}: {a[:70]}'
        s = s.replace(a, b)
    p.write_text(s, encoding='utf8')

LIVE = '<script src="{}live.js"></script>\n<style>'
SPINES = ('<link rel="stylesheet" href="spines.css">', f'<link rel="stylesheet" href="{SITE}library/spines.css" onerror="this.onerror=null;this.href=\'spines.css\'">')
DOS = ("location.href = '../index.html'", f"location.href = '{SITE}index.html'")
for page in ('index.html', 'steam.html', 'arcade.html'):
    s = (out / page).read_text(encoding='utf8'); assert '<style>' in s; (out / page).write_text(s.replace('<style>', LIVE.format(''), 1), encoding='utf8')
swap('index.html', DOS); swap('steam.html', DOS); swap('arcade/js/arcade.js', DOS)
if SPINES[0] in (out / 'index.html').read_text(encoding='utf8'): swap('index.html', SPINES)
s = (out / 'manuals/index.html').read_text(encoding='utf8'); i = s.index('<script'); (out / 'manuals/index.html').write_text(s[:i] + '<script src="../live.js"></script>\n' + s[i:], encoding='utf8')

(out / 'live.js').write_text('''// The games live in JORJ1989F/JORJ1989F. This reads that library's list, so anything added there turns up here too,
// and points every game, picture and booklet at its home. Without a connection it uses the copy kept beside this file.
// Produced by Jack Orville Rose Jr
(() => {
  const HOME = '%slibrary/', get = window.fetch.bind(window);
  const point = v => typeof v === 'string' ? (/^(\\.\\.\\/|manuals\\/)/.test(v) ? new URL(v, HOME).href : v) : Array.isArray(v) ? v.map(point) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, point(x)])) : v;
  window.fetch = async (url, o) => {
    if (typeof url !== 'string' || !/^(\\.\\.\\/)?games\\.json$/.test(url)) return get(url, o);
    let r = null; try { r = await get(HOME + 'games.json', { cache: 'no-cache' }); } catch (e) { } if (!r || !r.ok) r = await get(url, o); if (!r.ok) return r;
    return new Response(JSON.stringify(point(await r.json())), { headers: { 'content-type': 'application/json' } });
  };
})();
''' % SITE, encoding='utf8')
print('library copied from', src)
