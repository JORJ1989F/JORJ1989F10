// Game controllers: every menu and every tool, with prompts that match the controller in hand.
import { cam, orbit, zoom, pan } from './view.js';
import { startAudio } from './audio.js';
import { clamp } from './util.js';

const $ = (id) => document.getElementById(id), vis = (id) => !$(id).hidden;
const NAMES = {
  xbox: ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'View', 'Menu', 'LS', 'RS'],
  sony: ['✕', '○', '□', '△', 'L1', 'R1', 'L2', 'R2', 'Create', 'Options', 'L3', 'R3'],
  nintendo: ['B', 'A', 'Y', 'X', 'L', 'R', 'ZL', 'ZR', '−', '+', 'LS', 'RS'],
};
const kindOf = (id) => (/054c|sony|dualsense|dualshock|playstation|wireless controller/i.test(id) ? 'sony' : /057e|nintendo|joy-?con|switch|pro controller/i.test(id) ? 'nintendo' : 'xbox');
const dz = (x) => (Math.abs(x) < 0.16 ? 0 : (x - Math.sign(x) * 0.16) / 0.84);

export class Pad {
  constructor(G, cfg, fn) {
    Object.assign(this, { G, cfg, fn, on: false, prev: [], idx: -1, rep: 0, dir: '', panel: null, fillAt: 0, kind: 'xbox', buzz: 0, seen: false });
    const off = () => this.off(); addEventListener('pointerdown', off, true); addEventListener('keydown', off, true); addEventListener('wheel', off, { passive: true, capture: true }); addEventListener('pointermove', (e) => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 5) off(); }, { passive: true });
    addEventListener('gamepadconnected', () => fn.toast('Controller connected.')); addEventListener('gamepaddisconnected', () => { if (this.on) { this.off(); fn.toast('Controller disconnected.'); if (G.state === 'plan' && !vis('modal')) G.ACT.pause(); } });
  }
  b(i) { return `<kbd class="pb pb${i}">${NAMES[this.kind][i]}</kbd>`; }
  off() { if (!this.on) return; this.on = false; this.G.pad = null; document.documentElement.classList.remove('padded'); this.mark(null); $('ret').hidden = true; this.G.pads0 = 0; if (this.G.state === 'plan') this.fn.hud(); this.tip(); }
  wakeUp() { this.on = true; document.documentElement.classList.add('padded'); this.panel = null; if (this.G.state === 'plan') this.fn.hud(); }
  find() { // the controller that was touched last
    let L = []; try { L = [...(navigator.getGamepads?.() || [])]; } catch (e) { return null; } let best = null; for (const g of L) { if (!g || !g.connected || g.buttons.length < 8) continue; if (g.buttons.some((b) => b.pressed) || g.axes.slice(0, 4).some((a) => Math.abs(a) > 0.4)) { best = g; break; } if (g.index === this.idx) best = best || g; } return best;
  }
  status() { // for Settings: is a controller there, and may this page use it?
    let ok = !!navigator.getGamepads; try { navigator.getGamepads(); const f = document.featurePolicy || document.permissionsPolicy; if (f && f.features && f.features().includes('gamepad') && !f.allowsFeature('gamepad')) ok = false; } catch (e) { ok = false; } if (!ok) return 'This view does not let the game use a controller. Open it in its own tab, or use the Windows version.'; const g = this.find() || (this.idx >= 0 && navigator.getGamepads()[this.idx]); return g ? `Controller ready: ${{ xbox: 'Xbox layout', sony: 'PlayStation layout', nintendo: 'Switch layout' }[kindOf(g.id)]}.` : 'No controller seen yet. Connect one and press any button.';
  }
  read(g) { // one shape for every controller, also those the browser has no layout for
    const v = (i) => g.buttons[i]?.value || (g.buttons[i]?.pressed ? 1 : 0), d = []; for (let i = 0; i < 16; i++) d[i] = v(i) > 0.5; if (g.mapping !== 'standard' && g.axes.length > 9) { const h = g.axes[9]; if (h <= 1.01) { const k = Math.round((h + 1) * 3.5); d[12] = k === 7 || k === 0 || k === 1; d[15] = k >= 1 && k <= 3; d[13] = k >= 3 && k <= 5; d[14] = k >= 5 && k <= 7; } } const two = (a, b) => { const x = g.axes[a] || 0, y = g.axes[b] || 0; return [dz(x), dz(y)]; };
    const [lx, ly] = two(0, 1), [rx, ry] = two(2, 3); return { lx, ly, rx, ry, lt: v(6), rt: v(7), d };
  }
  poll(dt) {
    const g = this.find(), G = this.G; if (!g) { G.pad = null; return; } this.idx = g.index; this.gp = g; const p = this.read(g), act = p.d.some(Boolean) || Math.max(Math.abs(p.lx), Math.abs(p.ly), Math.abs(p.rx), Math.abs(p.ry), p.lt, p.rt) > 0.3; const hit = p.d.map((x, i) => x && !this.prev[i]); this.prev = p.d; const k = kindOf(g.id); if (k !== this.kind) { this.kind = k; if (this.on && G.state === 'plan') this.fn.hud(); }
    if (act) { this.fn.wake(); if (p.d.some(Boolean)) startAudio(); if (!this.on) { this.wakeUp(); if (hit[0] && this.where() !== 'plan') hit[0] = false; } } if (!this.on) { G.pad = null; return; } p.on = true; G.pad = p;
    const w = this.where(); if (w !== this.panel) { this.panel = w; if (w !== 'plan' && w !== 'count') this.first(w); else this.mark(null); this.tip(); }
    if (w === 'count') { if (hit[1]) this.fn.hold(); } else if (w === 'plan') this.plan(p, hit, dt); else if (w) this.menu(w, p, hit, dt);
  }
  where() { const G = this.G; return vis('modal') ? 'modal' : vis('film') ? 'film' : vis('wbar') ? 'wbar' : vis('report') ? 'report' : vis('brief') ? 'brief' : vis('title') ? 'title' : G.state === 'replay' ? 'rbar' : G.state === 'drop' ? 'live' : G.state === 'count' ? 'count' : G.state === 'plan' ? 'plan' : null; }
  // ---------- menus ----------
  items(w) { return [...$(w).querySelectorAll('button,select,input')].filter((x) => x.offsetParent && !x.disabled); }
  mark(e) { if (this.cur && this.cur !== e) this.cur.classList.remove('pf'); this.cur = e; if (e) { e.classList.add('pf'); e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }
  first(w) { const L = this.items(w); this.mark((w === 'live' && L.find((x) => x.getAttribute('aria-pressed') === 'true')) || (w === 'modal' && L.find((x) => x.tagName === 'SELECT')) || (w === 'rbar' && $('rplay')) || (w === 'wbar' && $('w-pause')) || (w === 'title' && $('list').querySelector('.on') && $('list').offsetParent && $('list').querySelector('.on')) || L.find((x) => x.classList.contains('go')) || L[0] || null); this.tip(); }
  move(w, dx, dy) { // to the nearest thing in that direction
    const L = this.items(w); let c = this.cur; if (!c || !L.includes(c)) { this.first(w); return; } const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, bd = 1e9; for (const e of L) { if (e === c) continue; const q = e.getBoundingClientRect(), ex = clamp(x, q.left, q.right), ey = clamp(y, q.top, q.bottom), ax = q.left + q.width / 2 - x, ay = q.top + q.height / 2 - y, f = dx ? ax * dx : ay * dy; if (f < 4) continue; const side = dx ? Math.abs(ey - y) : Math.abs(ex - x), dist = f + side * (dx ? 5 : 2.4); if (dx && side > q.height) continue; if (dist < bd) { bd = dist; best = e; } } if (best) { this.mark(best); this.fn.click(); }
  }
  nudge(e, s) { if (e.tagName === 'SELECT') e.selectedIndex = clamp(e.selectedIndex + s, 0, e.options.length - 1); else e.value = +e.value + s * (e.id === 'scrub' ? 25 : +e.step || 1); e.dispatchEvent(new Event('input', { bubbles: true })); this.fn.click(); }
  menu(w, p, hit, dt) {
    const G = this.G, A = G.ACT; if (this.cur && (!this.cur.isConnected || !this.cur.offsetParent)) { const q = this.cur.dataset, same = !this.cur.isConnected && q.a && this.items(w).find((x) => x.dataset.a === q.a && x.dataset.v === q.v); if (same) this.mark(same); else this.first(w); }
    let dir = p.d[12] || p.ly < -0.6 ? 'u' : p.d[13] || p.ly > 0.6 ? 'd' : p.d[14] || p.lx < -0.6 ? 'l' : p.d[15] || p.lx > 0.6 ? 'r' : ''; if (dir !== this.dir) { this.dir = dir; this.rep = 0.4; } else if (dir && (this.rep -= dt) <= 0) this.rep = 0.12; else dir = '';
    const e = this.cur, adj = e && (e.tagName === 'SELECT' || e.type === 'range'); if (dir === 'l' || dir === 'r') { if (adj) this.nudge(e, dir === 'l' ? -1 : 1); else this.move(w, dir === 'l' ? -1 : 1, 0); } else if (dir) this.move(w, 0, dir === 'u' ? -1 : 1);
    if (hit[0] && e) { if (e.tagName === 'SELECT') { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('input', { bubbles: true })); } else e.click(); return; }
    if (hit[1] || (hit[9] && w === 'modal')) { if (w === 'modal') { if (!G.lost) A.mclose(); } else if (w === 'brief') A.tolist(); else if (w === 'title' && vis('m-list')) { A.back(); this.panel = null; } else if (w === 'rbar') A.rdone(); else if (w === 'wbar') A.wstop(); else if (w === 'film' && !G.film) A.fdone(); return; }
    if (w === 'wbar') { if (hit[2]) A.wpause(); if (hit[4] && G.watch.i > 0) A.wprev(); if (hit[5]) A.wnext(); if (hit[3]) A.mp4(); return; } if (w === 'live') { if (hit[2]) A.ts({ 1: 0.35, 0.35: 0.15, 0.15: 1 }[G.ts] ?? 0.35); if (hit[4] || hit[5]) this.view(['director', 'wide', 'street', 'drone', 'mine'], hit[5] ? 1 : -1, A.lc); if (hit[3]) A.skip(); } else if (w === 'rbar') { if (hit[2]) A.rplay(); if (hit[3]) A.mp4(); if (hit[4] || hit[5]) this.view(['director', 'street', 'drone', 'close', 'side', 'mine'], hit[5] ? 1 : -1, A.rc); const s = p.rt - p.lt; if (Math.abs(s) > 0.1) { G.rp.play = false; G.seek(clamp(G.rp.t + s * dt * 6, 0, G.rec.end)); $('scrub').value = (G.rp.t / G.rec.end) * 1000; } }
    const box = $(w).querySelector('.card,.side') || $(w); if (Math.abs(p.ry) > 0.05 && box.scrollHeight > box.clientHeight + 2) box.scrollTop += p.ry * dt * 620; else if (!cam.shot && (p.rx || p.ry)) { G.spin = false; orbit(p.rx * dt * 2.2, p.ry * dt * 1.6); }
  }
  view(L, s, f) { const i = L.indexOf(this.G.shotName || 'mine'); f(L[(i + s + L.length) % L.length]); }
  // ---------- on site ----------
  hop(s) { // turn to the next glowing ring
    const g = this.G.guide, L = g.cur || []; if (!L.length || cam.mode !== 'orbit') return false; let i; if (s) { this.ri = ((this.ri ?? -1) + s + L.length) % L.length; i = this.ri; } else { let bd = 1e9; i = 0; L.forEach((q, k) => { const d = Math.hypot(q.p[0] - cam.gt[0], q.p[1] - cam.gt[1], q.p[2] - cam.gt[2]); if (d < bd) { bd = d; i = k; } }); this.ri = i; } cam.gt = [...L[i].p]; return true;
  }
  plan(p, hit, dt) {
    const { G, fn } = this, A = G.ACT, m = G.m, foot = cam.mode === 'foot', guided = fn.guiding(), t = G.TOOLS.find((q) => q.id === G.tool);
    if (!m) { if (!foot) { const s = dt * (6 + cam.gd * 0.75); if (p.lx || p.ly) pan(-p.ly * s, p.lx * s, 0); if (p.lt || p.rt) zoom(1 + (p.lt - p.rt) * dt * 1.5); } if (p.rx || p.ry) orbit(p.rx * dt * (foot ? 2.6 : 2.2), p.ry * dt * (foot ? 1.9 : 1.5)); } $('ret').hidden = !!m && m.kind !== 'excavator';
    if (hit[0] && !m) { const n = G.charges.length; fn.act([0, 0], 0.2); if (guided && G.charges.length > n) this.hop(0); this.buzzOne(0.25, 60); }
    if (hit[1]) { if (m) { const c = G.TOOLS.find((q) => q.cost && fn.allowed(q)); if (c) G.useTool(c.id); } else if (G.sel) A.sdone(); else if (foot) G.setWalk(false); else A.undo(); }
    if (hit[2]) A.xray(); if (hit[3]) { const c = $('coach').querySelector('button'); if (c && !$('coach').hidden) { const fire = c.dataset.a === 'fire'; if (!fire) { this.fillAt = performance.now(); c.click(); this.ri = -1; } else if (performance.now() - this.fillAt > 700) c.click(); } else if (t.cost) A.brush({ one: 'row', row: 'floor', floor: 'one' }[G.brush]); }
    if (hit[4] || hit[5]) { const L = G.TOOLS.filter(fn.allowed), i = L.findIndex((q) => q.id === G.tool); G.useTool(L[(i + (hit[5] ? 1 : -1) + L.length) % L.length].id); }
    if (hit[12] || hit[13]) { const s = hit[12] ? 1 : -1; if (foot) G.climb = s; else if (!m) { const c = $('cut'); c.value = +c.value + s; c.dispatchEvent(new Event('input')); } } if ((hit[14] || hit[15]) && !m) { const s = hit[15] ? 1 : -1; if (!(guided && this.hop(s)) && t.cost) { if (G.sel) A.sd(s * 0.05); else A.dl(s * 0.25); } }
    if (hit[8]) { if (vis('sign') && !G.charges.length) A.sign(); else G.fire(); } if (hit[9]) A.pause(); if (hit[10]) G.setWalk(!foot); if (hit[11]) A.guide();
  }
  bar() { // the prompt strip that takes the place of the toolbar
    const { G, fn } = this, m = G.m, t = G.TOOLS.find((q) => q.id === G.tool), b = (i, s) => `<span>${this.b(i)}${s}</span>`, foot = cam.mode === 'foot', many = G.TOOLS.filter(fn.allowed).length > 1, L = [`<span class="pt">${many ? this.b(4) : ''}<b>${t.n}</b>${many ? this.b(5) : ''}</span>`];
    if (m) { L.push(m.kind === 'crane' ? `<span>Right stick swings and lifts,&nbsp; ${this.b(6)}${this.b(7)} cable</span>` : m.kind === 'dozer' ? '<span>Left stick drives, right stick lifts the blade</span>' : `<span>Aim with the right stick, hold&nbsp; ${this.b(7)} to break</span>`, b(1, 'Leave')); } else { L.push(b(0, t.cost ? 'Place' : 'Use')); if (foot) L.push(b(1, 'Leave')); else if (t.cost) L.push(b(1, 'Undo')); if (fn.guiding() && (G.guide.cur || []).length) L.push('<span><kbd class="pb">◂ ▸</kbd>Next ring</span>'); else if (t.cost && fn.ch()) L.push(`<span><kbd class="pb">◂ ▸</kbd>Delay ${G.delay.toFixed(2)} s</span>`); }
    if (vis('sign') && !G.charges.length) L.push(b(8, 'Sign off')); else if (!m && G.charges.length) L.push(b(8, 'Fire')); L.push(b(2, 'Load view'), b(9, 'Pause')); return L.join('');
  }
  tip() { const w = this.panel, on = this.on && ['title', 'brief', 'live', 'rbar', 'wbar'].includes(w), e = $('padtip'); e.hidden = !on; e.className = 'w-' + w; if (on) { const S = (k, t) => `<span>${k.map((q) => this.b(q)).join('')}${t}</span>`; e.innerHTML = { title: S([0], 'Choose') + (vis('m-list') ? S([1], 'Back') : ''), brief: S([0], 'Choose') + S([1], 'Other sites'), live: S([4, 5], 'Camera') + S([2], 'Slow motion') + S([3], 'Finish'), rbar: S([6, 7], 'Wind') + S([2], 'Play') + S([4, 5], 'Camera') + S([3], 'Save MP4') + S([1], 'Done'), wbar: S([4, 5], 'Previous, next') + S([2], 'Pause') + S([3], 'Save MP4') + S([1], 'Stop') }[w]; } }
  buzzOne(k, ms) { if (!this.on || this.cfg.rumble === false) return; const t = performance.now(); if (t < this.buzz && k < 0.7) return; this.buzz = t + 70; try { const p = this.gp?.vibrationActuator?.playEffect?.('dual-rumble', { duration: ms, strongMagnitude: clamp(k, 0, 1), weakMagnitude: clamp(k * 1.2, 0, 1) }); p?.catch?.(() => {}); } catch (e) { /* no rumble here */ } }
}
