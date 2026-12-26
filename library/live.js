// The games live in JORJ1989F/JORJ1989F. This reads that library's list, so anything added there turns up here too,
// and points every game, picture and booklet at its home. Without a connection it uses the copy kept beside this file.
// Produced by Jack Orville Rose Jr
(() => {
  const HOME = 'https://jorj1989f.github.io/JORJ1989F/library/', get = window.fetch.bind(window);
  const point = v => typeof v === 'string' ? (/^(\.\.\/|manuals\/)/.test(v) ? new URL(v, HOME).href : v) : Array.isArray(v) ? v.map(point) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, point(x)])) : v;
  window.fetch = async (url, o) => {
    if (typeof url !== 'string' || !/^(\.\.\/)?games\.json$/.test(url)) return get(url, o);
    let r = null; try { r = await get(HOME + 'games.json', { cache: 'no-cache' }); } catch (e) { } if (!r || !r.ok) r = await get(url, o); if (!r.ok) return r;
    return new Response(JSON.stringify(point(await r.json())), { headers: { 'content-type': 'application/json' } });
  };
})();
