// The 200 places in one list, with ids.
import { A } from './sites1.js';
import { B } from './sites2.js';
export const SITES = [...A, ...B].map((r, i) => ({ i, id: r[0].toLowerCase().normalize('NFD').replace(/[\u0300-\u036f’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name: r[0], place: r[1], lat: r[2], lon: r[3], left: r[4], ep: r[5], note: r[6], dims: r[7].map(([l, v, c, e]) => ({ l, v, c: c && c !== 'e' ? c : null, e: c === 'e' || e === 'e' })), env: r[8], fn: r[9] }));
