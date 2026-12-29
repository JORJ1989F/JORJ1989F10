/* ScreenKit: the play box, 4K detail and the way into the shaders, shared by every game. Produced by Jack Orville Rose Jr.
   <script src="../shared/screen.js" data-game="my-game"></script>   First script in <head>, before gamekit.js and everything else.

   - The game starts in a box half as wide and half as high as the screen, on a dark mat. A quarter of the dots, so it runs faster.
   - Picture detail starts at 4K: full screen is 3840 x 2160, and the box is its share of that.
   - If a game cannot hold its speed, the detail comes down a step and that is remembered for next time.
   - F10, or the bar under the box, opens the shaders: 2x to 12x upscaling, SuperEagle, 2xSaI, xBR, CRT and the rest (shaders.js, fetched when first needed).
   Phones and tablets fill the screen and keep the detail the game was made with, unless the player picks another.

   data-game   the game's folder name        data-key   another key than F10, or "none"
   data-box    "own": the game has a play box and a 4K setting of its own, so only the shaders are added */
(() => {
  'use strict';
  if (window.ScreenKit || window.__screenShell) return;
  const me = document.currentScript, D = (me && me.dataset) || {}, here = me ? me.src : location.href;
  const ID = D.game || (location.pathname.match(/\/games\/([^/]+)/) || [])[1] || 'game', HOTKEY = D.key || 'F10', OWN = D.box === 'own', MARK = 'inbox=1';
  let LS = null; try { LS = window.localStorage; } catch (e) { }
  const read = k => { try { return JSON.parse(LS.getItem(k)) || {}; } catch (e) { return {}; } }, write = (k, v) => { try { Object.keys(v).length ? LS.setItem(k, JSON.stringify(v)) : LS.removeItem(k); } catch (e) { } };
  const same = w => { try { return !!w.document; } catch (e) { return false; } };
  const UA = navigator.userAgent, PHONE = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches || /iPhone|iPad|Android.*Mobile/.test(UA) || navigator.maxTouchPoints > 1 && /Macintosh/.test(UA);

  // the browser's own clocks, kept from before gamekit.js puts its pause in front of them
  const raf = window.requestAnimationFrame.bind(window), wait = window.setTimeout.bind(window), unwait = window.clearTimeout.bind(window), every = window.setInterval.bind(window), unevery = window.clearInterval.bind(window);

  /* ---------- settings: the box and the detail belong to every game, the shaders to this one ---------- */
  const ALL = { box: 50, res: PHONE ? 'made' : '4k', auto: true };
  const LOOK = { up: 0, how: 'none', scr: 'none', col: 'none', k: 100, sharp: 0, glow: 0, bend: 0, aa: false };
  const KEY = 'screen:' + ID, EVERY = 'screen:all', set = {};
  const load = () => { const a = read(EVERY); Object.assign(set, ALL, LOOK, a, read(KEY)); for (const k in ALL) set[k] = a[k] === undefined ? ALL[k] : a[k]; if (!(set.box >= 25 && set.box <= 100)) set.box = ALL.box; };
  load();
  const save = () => { const a = read(EVERY), mine = {}; for (const k in ALL) if (set[k] === ALL[k]) delete a[k]; else a[k] = set[k]; for (const k in LOOK) if (set[k] !== (a[k] === undefined ? LOOK[k] : a[k])) mine[k] = set[k]; write(EVERY, a); write(KEY, mine); };

  /* ---------- where this page is: the shell round a game, the game in the shell, or a page inside a game ---------- */
  let up = null; try { up = parent !== window && same(parent) ? parent : null; } catch (e) { }
  const SHELL = up && up.__screenShell || null, BOSS = up && !SHELL && up.ScreenKit || null;
  const LIBRARY = up && !SHELL && !BOSS && /\/(library|picks|dos|floors)\//.test(up.location.pathname);
  const canBox = !PHONE && !OWN && /^https?:$/.test(location.protocol) && !/[?&]nobox\b/.test(location.search) && (parent === window || LIBRARY);
  if (canBox) return shell();

  /* ================= the shell ================= */
  function shell() {
    const root = document.documentElement, at = location.pathname + location.search + (location.search ? '&' : '?') + MARK + location.hash, home = location.pathname.replace(/[^/]*$/, '');
    try { window.stop(); } catch (e) { }
    for (const a of [...root.attributes]) if (a.name !== 'lang') root.removeAttribute(a.name);
    root.innerHTML = `<head><meta charset="utf-8"><title>Starting</title><style>
html,body{margin:0;height:100%;overflow:hidden;background:#0c0d10;color:#eceae4;font:15px/1.4 system-ui,"Segoe UI",sans-serif}
#mat{position:fixed;inset:0;background:radial-gradient(90% 80% at 50% 42%,#1d2027,#0c0d10 75%)}
#game{position:fixed;border:0;outline:0;background:#000;transform-origin:0 0;color-scheme:normal}
.boxed #edge{position:fixed;box-shadow:0 0 0 1px #ffffff2e,0 0 0 8px #0c0d10,0 0 0 9px #ffffff17,0 30px 90px #000}
#bar{position:fixed;display:none;align-items:center;justify-content:center;gap:6px 22px;flex-wrap:wrap}
.boxed #bar{display:flex}
#bar div{display:flex;align-items:center;gap:2px}#bar span{margin-right:8px;color:#aeb0b6}
#bar button{font:600 15px/1 system-ui,"Segoe UI",sans-serif;color:#eceae4;background:none;border:0;border-radius:4px;min-height:36px;padding:0 10px;cursor:pointer}
#bar button:hover{background:#ffffff1c}#bar button[aria-pressed=true]{background:#eceae4;color:#15161a}#bar .main{background:#f1bf4c;color:#1b1406;padding:0 14px}#bar .main:hover{background:#ffd46d}
#tip{position:fixed;left:50%;top:14px;transform:translateX(-50%);background:#15161ae6;color:#eceae4;padding:9px 16px;border-radius:4px;pointer-events:none;opacity:0;transition:opacity .35s}#tip.on{opacity:1}
:focus-visible{outline:3px solid #7fc4ff;outline-offset:2px}
@media (prefers-reduced-motion:reduce){#tip{transition:none}}
</style></head><body><div id="mat"></div><div id="edge"></div><iframe id="game" title="The game" allow="autoplay *; fullscreen *; gamepad *; microphone; camera; midi; clipboard-write; clipboard-read; accelerometer; gyroscope; screen-wake-lock; keyboard-map; web-share; xr-spatial-tracking" allowfullscreen></iframe>
<div id="bar"><button class="main" id="fx">Shaders and filters</button><div role="group" aria-label="Box size"><span>Box</span>${[33, 44, 50, 60, 75].map(n => `<button data-box="${n}">${n}%</button>`).join('')}<button data-box="100">Fill</button></div><button id="full">Full screen</button></div><div id="tip" role="status"></div></body>`;
    const $ = i => document.getElementById(i), f = $('game'), body = document.body; let k = 1, tipT = 0;
    const kid = () => { try { return f.contentWindow.ScreenKit || null; } catch (e) { return null; } }, focus = () => { try { f.focus(); f.contentWindow.focus(); } catch (e) { } };
    const tip = (t, ms = 4200) => { $('tip').textContent = t; $('tip').classList.add('on'); clearTimeout(tipT); tipT = setTimeout(() => $('tip').classList.remove('on'), ms); };
    const api = window.__screenShell = { id: ID, doc: document, panel: null, k: () => document.fullscreenElement === f ? 1 : k, focus, tip, fit, size(n) { load(); set.box = n; save(); fit(); if (n >= 100) tip(HOTKEY === 'none' ? 'The pause menu brings the box back' : HOTKEY + ' brings back the box, the shaders and the filters'); const g = kid(); if (g) g.reload(); }, open: () => { const g = kid(); if (g) g.open(); } };
    function fit() {
      const W = innerWidth, H = innerHeight, n = set.box, whole = n >= 100 || document.fullscreenElement && document.fullscreenElement !== f || W < 700 || H < 420;
      let w = W, h = H, x = 0, y = 0; k = 1;
      if (!whole) {
        const sw = Math.max(screen.width, 1), sh = Math.max(screen.height, 1), room = Math.min(1, (W - 40) / (sw * n / 100), (H - 96) / (sh * n / 100));
        w = Math.round(sw * n / 100 * room); h = Math.round(sh * n / 100 * room);
        k = Math.min(1, w / 1280, h / 720);                                                     // the game lays itself out on 1280 x 720 at least, so no menu is cut off
        const side = api.panel ? Math.min(400, W * .34) : 0; x = Math.round(Math.max(20, w + side + 60 > W ? 20 : (W - side - w) / 2)); y = Math.round((H - h - 56) / 2);
      }
      const lw = Math.round(w / k), lh = Math.round(h / k);
      body.classList.toggle('boxed', !whole);
      f.style.cssText = `left:${x}px;top:${y}px;width:${lw}px;height:${lh}px;transform:${k === 1 ? 'none' : `scale(${w / lw},${h / lh})`}`;
      $('edge').style.cssText = `left:${x}px;top:${y}px;width:${w}px;height:${h}px`; $('bar').style.cssText = `left:${x - 14}px;width:${w + 28}px;top:${y + h + 18}px`;
      for (const b of body.querySelectorAll('[data-box]')) b.setAttribute('aria-pressed', +b.dataset.box === n);
    }
    addEventListener('resize', fit); document.addEventListener('fullscreenchange', () => { fit(); const g = kid(); if (g) g.nudge(); });
    addEventListener('storage', e => { if (e.key === EVERY) { load(); fit(); } });
    $('mat').addEventListener('pointerdown', e => { e.preventDefault(); focus(); });
    $('bar').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.box) { api.size(+b.dataset.box); focus(); } else if (b.id === 'full') { try { f.contentDocument.documentElement.requestFullscreen().catch(() => { }); } catch (x) { } focus(); } else if (api.panel) kid() && kid().close(); else api.open(); });
    addEventListener('focus', () => { if (document.activeElement === body || document.activeElement === null) focus(); });
    addEventListener('keydown', e => { if (e.key === HOTKEY) { e.preventDefault(); api.panel ? kid() && kid().close() : api.open(); } });
    // the library frames the game to hear when the player leaves, so its messages are passed through
    addEventListener('message', e => { if (e.source === f.contentWindow) { if (parent !== window) parent.postMessage(e.data, '*'); else if (e.data && e.data.type === 'library:exit') location.href = home + '../../index.html'; } else if (parent !== window && e.source === parent) f.contentWindow.postMessage(e.data, '*'); });
    api.away = u => { location.href = u; };                                                       // a link out of the game leaves the box as well
    let icon = false;
    f.addEventListener('load', () => { let u; try { u = f.contentWindow.location; if (u.href !== 'about:blank' && !u.pathname.startsWith(home)) return location.replace(u.href); } catch (e) { return; } focus(); });
    setInterval(() => { try { const d = f.contentDocument; if (d.title && document.title !== d.title) document.title = f.title = d.title; if (!icon) { const l = d.querySelector('link[rel~=icon]'); if (l) { icon = true; const n = document.createElement('link'); n.rel = 'icon'; n.href = l.href; document.head.append(n); } } } catch (e) { } }, 700);
    fit(); f.src = at; if (set.box >= 100 && HOTKEY !== 'none') setTimeout(() => tip(HOTKEY + ': box size, shaders and filters'), 2500);
    // stopping the first page can also stop the word that it has loaded, and the library waits for that
    if (window.frameElement) { const fe = window.frameElement; let told = false; fe.addEventListener('load', () => { told = true; }, { once: true }); f.addEventListener('load', () => { if (!told) fe.dispatchEvent(new Event('load')); }, { once: true }); }
  }

  /* ================= the game's side ================= */
  if (location.search.includes(MARK)) try { history.replaceState(history.state, '', location.pathname + location.search.replace(new RegExp('[?&]' + MARK), '') + location.hash); } catch (e) { }
  const desc = (() => { let o = window, d; while (o && !(d = Object.getOwnPropertyDescriptor(o, 'devicePixelRatio'))) o = Object.getPrototypeOf(o); return d; })(), dpr0 = () => desc && desc.get ? desc.get.call(window) : 1;
  const LINES = { '4k': 2160, '1440': 1440, '1080': 1080, '720': 720 }, MIN = 144;
  const slow = read('screen:speed'), kids = new Set(); let lvl = set.auto && slow[ID] && slow[ID].l || 1;
  const inBox = () => SHELL ? SHELL.k() : 1;
  // dots drawn for each CSS pixel: 4K means what a 4K screen would show in the same place
  const full = () => { if (BOSS && BOSS.dens) return BOSS.dens(); const n = LINES[set.res]; if (!n) return dpr0() * inBox(); const a = screen.width || 1920, b = screen.height || 1080; return inBox() * Math.max(n * 16 / 9 / Math.max(a, b), n / Math.min(a, b)); };
  const drawn = () => { const d = full(); return set.up ? Math.min(d, Math.max(MIN / Math.max(200, (BOSS ? up : window).innerHeight), d / set.up)) : OWN ? dpr0() : LINES[set.res] ? d * lvl : d; };
  try { Object.defineProperty(window, 'devicePixelRatio', { configurable: true, get: drawn, set() { } }); } catch (e) { }

  /* what kind of canvas each one is, for the shaders */
  const kinds = new WeakMap(); for (const K of [window.HTMLCanvasElement]) if (K) { const g0 = K.prototype.getContext; K.prototype.getContext = function (t, ...a) { const c = g0.call(this, t, ...a); if (c && !kinds.has(this)) { kinds.set(this, /webgl/.test(t) ? 'gl' : t); if (fx && fx.saw) fx.saw(this, c); } if (c && /webgl/.test(t)) c.__cv = this; return c; }; const tr = K.prototype.transferControlToOffscreen; if (tr) K.prototype.transferControlToOffscreen = function () { kinds.set(this, 'off'); return tr.call(this); }; }

  let nudgeT = 0; const nudge = () => { unwait(nudgeT); nudgeT = wait(() => { window.dispatchEvent(new Event('resize')); if (fx) fx.look(); for (const k of kids) k.nudge(); }, 90); };
  let fx = null, coming = null; const need = () => coming || (coming = new Promise((ok, no) => { const s = document.createElement('script'); s.src = new URL('shaders.js', here).href; s.onload = () => { fx = window.ScreenShaders(api); ok(fx); }; s.onerror = () => { coming = null; no(new Error('shaders.js did not load')); }; (document.head || document.documentElement).append(s); }));
  const lit = () => !!(set.up || set.scr !== 'none' || set.col !== 'none' || set.sharp || set.glow || set.bend || set.aa);
  const run = () => { if (lit() || fx) need().then(f => f.apply(), e => console.warn('ScreenKit:', e.message)); for (const k of kids) k.reload(); };
  const api = window.ScreenKit = {
    id: ID, set, ALL, LOOK, phone: PHONE, shell: SHELL, hotkey: HOTKEY, kinds, lit, inner: !!BOSS, raf, wait, unwait, every, unevery, nudge, dens: full, drawn, level: () => lvl, min: MIN,
    get leads() { return !OWN && !!LINES[set.res]; }, own: OWN,
    put(o) { const was = drawn(); Object.assign(set, o); save(); if (SHELL && 'box' in o) SHELL.size(set.box); if ('res' in o || 'auto' in o) { lvl = 1; delete slow[ID]; write('screen:speed', slow); watch(); } run(); if (was !== drawn()) nudge(); },
    everywhere() { const a = read(EVERY); for (const k in LOOK) if (set[k] === LOOK[k]) delete a[k]; else a[k] = set[k]; write(EVERY, a); write(KEY, {}); },
    reload() { const was = drawn(); load(); run(); if (was !== drawn()) nudge(); },
    join(k) { kids.add(k); }, leave(k) { kids.delete(k); },
    open() { if (BOSS) return BOSS.open(); need().then(f => f.panel(), () => { SHELL && SHELL.tip('The shaders could not be loaded. Check the connection and try again.'); }); }, close() { if (BOSS) return BOSS.close(); if (fx) fx.shut(); }
  };
  if (BOSS) { try { frameElement.setAttribute('data-screenkit-inner', ''); } catch (e) { } BOSS.join(api); addEventListener('pagehide', () => BOSS.leave(api)); }
  addEventListener('storage', e => { if (e.key === EVERY || e.key === KEY) api.reload(); });
  if (HOTKEY !== 'none') addEventListener('keydown', e => { if (e.key !== HOTKEY || e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); if (fx && fx.isOpen()) api.close(); else api.open(); }, true);
  if (lit()) run();

  /* a link that leaves the game leaves the box too */
  if (SHELL) {
    const base = location.pathname.replace(/[^/]*$/, ''), root = (location.pathname.match(/^.*\/games\/[^/]+\//) || [base])[0], out = u => { try { u = new URL(u, location.href); return /^https?:$/.test(u.protocol) && (u.origin !== location.origin || !u.pathname.startsWith(root)) ? u.href : ''; } catch (e) { return ''; } };
    addEventListener('click', e => { const a = e.target && e.target.closest && e.target.closest('a[href]'); if (!a || e.defaultPrevented || a.target && a.target !== '_self' || a.hasAttribute('download') || e.ctrlKey || e.metaKey || e.shiftKey) return; const u = out(a.href); if (u) { e.preventDefault(); SHELL.away(u); } });
    if (window.navigation && navigation.addEventListener) navigation.addEventListener('navigate', e => { if (!e.cancelable || e.downloadRequest !== null && e.downloadRequest !== undefined || e.hashChange || e.navigationType === 'reload' || e.navigationType === 'traverse') return; const u = out(e.destination.url); if (u) { e.preventDefault(); SHELL.away(u); } });
  }

  /* ---------- speed: when frames come late the detail comes down, once it is sure that this helps ---------- */
  let watching = 0;
  const middle = a => a.sort((x, y) => x - y)[a.length >> 1];
  const biggest = () => { let b = 0; for (const c of document.querySelectorAll('canvas')) b = Math.max(b, c.width * c.height); return b; };
  function watch() {
    const turn = ++watching; if (BOSS || OWN || !set.auto || !LINES[set.res] || slow[ID] && slow[ID].no) return;
    let gaps = [], last = 0, rest = performance.now() + 6000, before = slow[ID] && slow[ID].from || 0, prev = lvl, size = 0, tries = 0;
    const keep = (l, from) => { slow[ID] = from ? { l: +l.toFixed(2), from: Math.round(from) } : l < 1 ? { l: +l.toFixed(2) } : { l: 1, no: 1 }; write('screen:speed', slow); };   // from: still to be proved. no: less detail did not help
    const tick = ts => {
      if (turn !== watching) return; raf(tick);
      const gap = ts - last; last = ts; if (ts < rest || gap > 400 || gap <= 0 || document.hidden || set.up || window.GameKit && window.GameKit.open || fx && fx.isOpen() || !document.hasFocus()) { if (gap > 400) rest = Math.max(rest, ts + 1500); return; }
      gaps.push(gap); if (gaps.length < 100) return;
      const mid = middle(gaps), cap = window.GameKit && window.GameKit.settings.fps || 0, late = cap ? 1250 / cap : 21; gaps = []; rest = ts + 900;
      if (before) {                                                                             // was the last step worth it?
        if (mid > before * .9) { lvl = tries ? prev : 1; keep(lvl); watching++; nudge(); return; }
        before = 0; keep(lvl);
      }
      if (mid <= late || lvl <= .5 || tries >= 4) return;
      tries++; prev = lvl; before = mid; size = biggest(); lvl = Math.max(.5, Math.min(lvl - .1, lvl * Math.sqrt(16 / mid))); nudge(); rest = ts + 2600;
      wait(() => { if (turn === watching && size === biggest()) { keep(lvl, before); watching++; } }, 1800);   // this game sets its size once, when it starts: next time, then
    };
    raf(tick);
  }
  watch();
})();
