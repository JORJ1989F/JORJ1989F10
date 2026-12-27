// Plush Games: every game with plush toys as its characters, gathered behind one entry in the library.
// The library's own list shows a single "Plush Games". Opening it shows the same view (Steam, Shelf, Arcade or Floors) with
// nothing but the plush games in it, at ?shelf=plush. No game moves: each one still plays from its own repo.
// plush/games.json says which games belong, and any game with the tag "Plush" joins by itself. Load this right after live.js.
// Produced by Jack Orville Rose Jr
(() => {
  const AT = new URL('./', document.currentScript.src).href, get = window.fetch.bind(window), Q = new URLSearchParams(location.search), inside = Q.get('shelf') === 'plush', ME = 'plush-games';
  const here = (on, hash = '') => { const q = new URLSearchParams(location.search); on ? q.set('shelf', 'plush') : q.delete('shelf'); const s = q.toString().replace(/=(?=&|$)/g, ''); return location.pathname + (s ? '?' + s : '') + hash; };
  let own, again = null; const mine = () => own || (own = get(AT + 'games.json', { cache: 'no-cache' }).then(r => r.json()));
  // links to one game (#its-name, #play=its-name) go to whichever list has it
  const follow = (plush, all) => { let h = ''; try { h = decodeURIComponent(location.hash.slice(1)); } catch (e) { return; } const id = h.replace(/^play=/, ''); if (!id || id.startsWith('tag=') || id === ME) return; if (!inside && plush.has(id)) location.replace(here(true, location.hash)); else if (inside && all.has(id) && !plush.has(id)) location.replace(here(false, location.hash)); };
  async function sort(j, extra) {
    const P = await mine(), ids = new Set(P.ids), is = g => ids.has(g.id) || (g.tags || []).includes('Plush'), plush = j.games.filter(is), names = new Set(plush.map(g => g.id)), rest = j.games.filter(g => !is(g));
    if (extra) return { ...j, games: inside ? plush : rest };
    again = () => follow(names, new Set(j.games.map(g => g.id))); again(); if (!plush.length) return j;
    // every version stands on the plush shelf. an older game whose remake is in there stays out in the library
    if (inside) return { ...j, library: 'Plush Games', games: plush.map(({ remadeAs, top, ...g }) => g) };
    const e = { ...P.entry, id: ME, kind: 'game', page: 'full', path: new URL(here(true), location.href).href, tagline: P.entry.tagline.replace('{n}', plush.length), keywords: [...new Set(['plush', 'stuffed animals', 'teddy bear', 'toys', 'cute', 'cozy', ...plush.map(g => g.title.toLowerCase())])] };
    for (const k of ['cover', 'hero']) e[k] = AT + e[k]; e.shots = plush.filter(g => P.shots.includes(g.id) && (g.shots || [])[0]).map(g => [g.shots[0][0], g.title]);
    return { ...j, games: [e, ...rest.map(g => names.has(g.remadeAs) ? (({ remadeAs, ...x }) => x)(g) : g)] };
  }
  const books = /\/manuals\//.test(location.pathname);   // the bookshelf keeps every instruction book
  const live = window.fetch; window.fetch = async (url, o) => {
    const r = await live(url, o), u = typeof url === 'string' ? url.split('?')[0] : ''; if (books || !r.ok || !/(^|\/)(library\/)?games\.json$|(^|\/)extra\.json$/.test(u) || /\/dos\/|\/cast3d\//.test(u)) return r;
    try { const j = await r.clone().json(); if (!Array.isArray(j.games) || !j.games[0] || !j.games[0].title) return r; return new Response(JSON.stringify(await sort(j, /extra\.json$/.test(u))), { headers: { 'content-type': 'application/json' } }); } catch (e) { console.warn('Plush Games:', e); return r; }
  };
  if (inside) addEventListener('DOMContentLoaded', () => { document.title = 'Plush Games'; const v = document.getElementById('views'); if (!v) return; const a = document.createElement('a'); a.href = here(false); a.textContent = 'All games'; a.title = 'Back to the whole library'; v.prepend(a); });
  addEventListener('hashchange', () => { if (again) again(); });
})();
