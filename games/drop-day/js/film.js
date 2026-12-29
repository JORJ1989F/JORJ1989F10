// Writes an MP4: one picture at a time at exact moments, so the film is smooth however long each picture takes to draw. H.264 with AAC sound where the browser has them.
import { track } from './audio.js';

export const SIZES = { '1080p': [1920, 1080], '1440p': [2560, 1440], '4k': [3840, 2160], '720p': [1280, 720] };
let LONG = 1; export const long = (on) => { LONG = on ? 0.55 : 1; }; // a film of many sites is packed tighter
const rate = (w, h, fps) => Math.round(((w * h) / 2073600) ** 0.86 * (fps > 40 ? 20e6 : 13e6) * LONG); // bits a second
const VC = (w, h, fps) => { const k = w * h * fps, L = k <= 1280 * 720 * 60 ? '20' : k <= 1920 * 1088 * 31 ? '28' : k <= 1920 * 1088 * 61 ? '2A' : k <= 2560 * 1440 * 61 ? '33' : k <= 3840 * 2160 * 31 ? '33' : '34'; return [['avc1.6400' + L, 'avc'], ['avc1.4D00' + L, 'avc'], ['avc1.42E0' + L, 'avc'], ['hvc1.1.6.L153.B0', 'hevc'], ['av01.0.13M.08', 'av1'], ['vp09.00.51.08', 'vp9']]; };
async function pickVideo(w, h, fps) { // the first way of packing pictures that this computer can do at this size
  if (!window.VideoEncoder || !window.VideoFrame) return null; for (const [codec, name] of VC(w, h, fps)) { const c = { codec, width: w, height: h, bitrate: rate(w, h, fps), framerate: fps, latencyMode: 'quality' }; if (name === 'avc') c.avc = { format: 'avc' }; if (name === 'hevc') c.hevc = { format: 'hevc' }; try { if ((await VideoEncoder.isConfigSupported(c)).supported) return { c, name }; } catch (e) { /* try the next one */ } } return null;
}
async function pickAudio() { if (!window.AudioEncoder || !window.AudioData) return null; for (const [codec, name] of [['mp4a.40.2', 'aac'], ['opus', 'opus']]) { const c = { codec, sampleRate: 48000, numberOfChannels: 2, bitrate: 192000 }; try { if ((await AudioEncoder.isConfigSupported(c)).supported) return { c, name }; } catch (e) { /* next */ } } return null; }
export async function sizes(fps = 30, small) { const out = []; for (const k of small ? ['720p', '1080p', '1440p', '4k'] : ['1080p', '1440p', '4k']) if (await pickVideo(...SIZES[k], fps)) out.push(k); if (!out.length && (await pickVideo(1280, 720, fps))) out.push('720p'); return out; } // what this computer can make
export const guess = (w, h, fps, sec) => ((rate(w, h, fps) * 0.62 + 192000) / 8) * sec; // bytes, roughly

const nap = (() => { const c = new MessageChannel(), q = []; c.port1.onmessage = () => { const f = q.shift(); f && f(); }; return () => new Promise((r) => { q.push(r); c.port2.postMessage(0); }); })(); // a pause that is not slowed down when the tab is in the background
export const rest = async (ms) => { const t = performance.now(); do await nap(); while (performance.now() - t < ms); };

export class Film {
  static async open(w, h, fps) {
    const v = await pickVideo(w, h, fps); if (!v) return null; const a = await pickAudio(), M = await import('./lib/mp4-muxer.js'), f = new Film(); Object.assign(f, { w, h, fps, v, a, n: 0, from: 0, err: null, parts: [], head: null, size: 0, vq: [], vb: 0, aq: [] });
    f.mux = new M.Muxer({ target: new M.StreamTarget({ chunked: true, chunkSize: 4 << 20, onData: (d, p) => f.write(d, p) }), video: { codec: v.name, width: w, height: h, frameRate: fps }, audio: a ? { codec: a.name, numberOfChannels: 2, sampleRate: 48000 } : undefined, fastStart: false, firstTimestampBehavior: 'offset' });
    f.enc = new VideoEncoder({ output: (c, m) => { f.vq.push([c, m]); f.vb += c.byteLength; if (f.vb > 1.6e8) f.flushV(1e18); }, error: (e) => { f.err = f.err || e; } }); f.enc.configure(v.c);
    if (a) { f.aen = new AudioEncoder({ output: (c, m) => f.aq.push([c, m]), error: (e) => { f.err = f.err || e; } }); f.aen.configure(a.c); } return f;
  }
  get time() { return this.n / this.fps; }
  write(d, pos) { // finished pieces go to blobs, which the browser may keep on disk; only the first piece is ever patched later
    if (pos === this.size) { if (!this.head) this.head = d.slice(); else this.parts.push(new Blob([d])); this.size += d.byteLength; } else if (this.head && pos + d.byteLength <= this.head.byteLength) this.head.set(d, pos); else this.err = this.err || new Error('film out of order at ' + pos);
  }
  flushV(t) { while (this.vq.length && this.vq[0][0].timestamp < t) { const [c, m] = this.vq.shift(); this.vb -= c.byteLength; this.mux.addVideoChunk(c, m); } }
  async add(canvas) { // the picture that is on the canvas right now
    if (this.err) throw this.err; const f = new VideoFrame(canvas, { timestamp: Math.round((this.n * 1e6) / this.fps), duration: Math.round(1e6 / this.fps), alpha: 'discard' }); this.enc.encode(f, { keyFrame: this.n % (this.fps * 2) === 0 }); f.close(); this.n++; while (this.enc.encodeQueueSize > 3 && !this.err) await nap();
  }
  async sound(log) { // the sound for every picture since the last call
    const a = Math.round((this.from / this.fps) * 48000), b = Math.round((this.n / this.fps) * 48000), len = b - a; this.from = this.n; if (this.enc.state === 'configured') await this.enc.flush(); if (this.err) throw this.err;
    if (this.aen && len > 0) { let L = new Float32Array(len), R = new Float32Array(len); const buf = log && log.length ? await track(log, len / 48000).catch(() => null) : null; if (buf) { buf.copyFromChannel(L, 0); buf.copyFromChannel(R, 1); const e = Math.min(len, 9600); for (let i = 0; i < e; i++) { const k = i / e; L[len - 1 - i] *= k; R[len - 1 - i] *= k; } } for (let i = 0; i < len; i += 4800) { const m = Math.min(4800, len - i), d = new Float32Array(m * 2); d.set(L.subarray(i, i + m)); d.set(R.subarray(i, i + m), m); const q = new AudioData({ format: 'f32-planar', sampleRate: 48000, numberOfFrames: m, numberOfChannels: 2, timestamp: Math.round(((a + i) / 48000) * 1e6), data: d }); this.aen.encode(q); q.close(); if (this.aen.encodeQueueSize > 40) await nap(); } }
    this.weave(false);
  }
  weave(end) { // pictures and sound side by side in the file, so any player can stream it
    for (const [c, m] of this.aq) { this.flushV(c.timestamp + 1); this.mux.addAudioChunk(c, m); } this.aq = []; if (end) this.flushV(1e18);
  }
  async close() { await this.enc.flush(); if (this.aen) await this.aen.flush(); if (this.err) throw this.err; this.weave(true); this.mux.finalize(); if (this.err) throw this.err; this.drop(); return new Blob([this.head, ...this.parts], { type: 'video/mp4' }); }
  drop() { for (const e of [this.enc, this.aen]) try { e && e.state !== 'closed' && e.close(); } catch (x) { /* already shut */ } }
}
