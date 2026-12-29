// The games live in JORJ1989F01 to JORJ1989F09, and this site has its own list of them. When JORJ1989F, the front door, is
// up, its list is read instead, so anything added there turns up here too. Without it everything here still works.
// Produced by Jack Orville Rose Jr
(() => {
  const HERE = new URL('./', document.currentScript.src).href, HOME = 'https://jorj1989f.github.io/JORJ1989F/library/', get = window.fetch.bind(window);
  const point = (v, at) => typeof v === 'string' ? (/^(\.\.\/|manuals\/)/.test(v) ? new URL(v, at).href : v) : Array.isArray(v) ? v.map(x => point(x, at)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, point(x, at)])) : v;
  // a list is only used if its games are in the numbered repos
  const list = async at => { const r = await get(at + 'games.json', { cache: 'no-cache', signal: AbortSignal.timeout(6000) }); if (!r.ok) throw new Error(r.status); const j = await r.json(); if (!j.games.length || j.games.some(g => /^\.\.\/games\//.test(g.path))) throw new Error('old list'); return moved(point(j, at)); };
  // a game that has moved to a new repo says where it was ("before"): until the new repo's site is switched on, it opens from there
  const moved = async j => { await Promise.all(j.games.filter(g => g.before).map(async g => { try { if ((await get(g.path, { method: 'HEAD', cache: 'no-cache', signal: AbortSignal.timeout(5000) })).ok) return; } catch (e) { /* not up yet */ } const now = g.path.match(/JORJ1989F\d\d/)[0]; j.games[j.games.indexOf(g)] = JSON.parse(JSON.stringify(g).replaceAll(now + '/', g.before + '/')); })); return j; };
  window.fetch = async (url, o) => {
    if (typeof url !== 'string' || !/^(\.\.\/)?games\.json$/.test(url)) return get(url, o);
    let j; try { j = await list(HOME); } catch (e) { j = await list(HERE); }
    return new Response(JSON.stringify(j), { headers: { 'content-type': 'application/json' } });
  };
})();
