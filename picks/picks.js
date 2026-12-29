// What the library shows. picks/games.json lists the games and apps that stand on the shelves. Everything else goes into one
// category called Other, which stays put away until you press Show Other, pick it in the category menu, or search for something in it.
// Games open in a new tab (picks/play.html), so the library stays where it was. To show one more game, add its id to picks/games.json. Plush games
// (anything with the tag "Plush") are always shown.
// Load this right after plush.js. Produced by Jack Orville Rose Jr
(() => {
  const AT = new URL('./', document.currentScript.src).href, LIB = new URL('../library/', AT).href, get = window.fetch.bind(window), KEY = 'game-library-other';
  const walk = /arcade\.html|\/floors\//.test(location.pathname);   // the hall and the floors only build what is shown
  let on = false; try { on = localStorage.getItem(KEY) === 'on'; } catch (e) { /* put away */ }
  let own; const mine = () => own || (own = get(AT + 'games.json', { cache: 'no-cache' }).then(r => r.json()).then(j => new Set(j.ids)));
  const P = window.Picks = {
    get on() { return on; }, count: 0,
    set(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch (e) { /* not kept */ } },
    // Opens a game in a tab of its own. Says false when the browser will not allow that, and then it opens here as it used to.
    open(g) {
      let to; try { to = new URL(g.path, location.href); } catch (e) { return false; }
      const phone = matchMedia('(pointer:coarse)').matches && Math.min(screen.width, screen.height) < 700;
      const url = g.page === 'full' || to.origin !== location.origin ? to.href : phone ? LIB + 'index.html' + location.search + '#play=' + encodeURIComponent(g.id)
        : AT + 'play.html?' + new URLSearchParams({ game: g.id, title: g.title, ...(g.exit === 'own' ? { own: 1 } : {}) }) + '#' + to.pathname + to.search;
      try { return !!window.open(url, '_blank'); } catch (e) { return false; }
    }
  };
  const live = window.fetch; window.fetch = async (url, o) => {
    const r = await live(url, o), u = typeof url === 'string' ? url.split('?')[0] : ''; if (!r.ok || !/(^|\/)(library\/)?games\.json$|(^|\/)extra\.json$/.test(u) || /\/dos\/|\/cast3d\//.test(u)) return r;
    try {
      const j = await r.clone().json(); if (!Array.isArray(j.games) || !j.games[0] || !j.games[0].title) return r;
      const ids = await mine(), want = decodeURIComponent(location.hash.slice(1)); let games = j.games.map(g => ids.has(g.id) || g.id === 'plush-games' || (g.tags || []).includes('Plush') ? g : { ...g, other: true });
      if (!/extra/.test(u)) P.count = games.filter(g => g.other).length;
      if (walk) { const all = new Set(games.map(g => g.id)); games = games.filter(g => on || !g.other || g.id === want).map(({ remadeAs, ...g }) => all.has(remadeAs) ? { ...g, title: g.title + ' (original)' } : g); }
      return new Response(JSON.stringify({ ...j, games }), { headers: { 'content-type': 'application/json' } });
    } catch (e) { console.warn('Picks:', e); return r; }
  };
  // when the library itself was last changed, bottom right
  addEventListener('DOMContentLoaded', () => { get(AT + 'games.json', { cache: 'no-cache' }).then(r => r.json()).then(j => {
    const s = document.createElement('div'); s.id = 'updated'; s.textContent = 'Last updated ' + new Date(j.updated).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
    s.style.cssText = 'position:fixed;right:6px;bottom:4px;z-index:9;font:8pt/1.2 system-ui,sans-serif;color:#f4f1ea;background:#151418cc;padding:2px 5px;border-radius:0;pointer-events:none'; document.body.append(s);
  }).catch(() => {}); });
})();
