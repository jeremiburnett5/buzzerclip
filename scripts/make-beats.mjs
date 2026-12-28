// Writes the beats in public/audio/beats and their manifest.json. Run: npm run beats
// Every sound here is worked out from scratch below: sine waves, noise and the notes in SONGS. No samples, loops or
// recordings are used, so nobody else holds any rights in them. See public/audio/beats/LICENSE.txt.
import { execFile, execFileSync, spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";

const SR = 48000, TAU = Math.PI * 2, OUT = path.resolve(import.meta.dirname, "../public/audio/beats");
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
const hz = (midi) => 440 * 2 ** ((midi - 69) / 12);
let seed = 7;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 31 - 1; };

/** One loop. Anything that rings past the end wraps to the start, so it repeats without a seam. */
class Loop {
  constructor(bpm, bars, swing = 0) {
    this.step = 60 / bpm / 4; this.swing = swing; this.n = Math.round(bars * 16 * this.step * SR);
    this.bus = Object.fromEntries(["drums", "bass", "music", "verb"].map((k) => [k, [new Float64Array(this.n), new Float64Array(this.n)]]));
    this.kicks = [];
  }
  at(bar, step) { return (bar * 16 + step + (step % 2 ? this.swing : 0)) * this.step; }
  /** Adds a sound of `len` seconds. `f(t)` gives its height at t seconds in. */
  add(bus, at, len, f, gain = 1, pan = 0, send = 0) {
    const [L, R] = this.bus[bus], [VL, VR] = this.bus.verb, from = Math.round(at * SR), n = Math.round(len * SR);
    const l = gain * Math.cos((pan + 1) * Math.PI / 4) * Math.SQRT2, r = gain * Math.sin((pan + 1) * Math.PI / 4) * Math.SQRT2;
    for (let i = 0; i < n; i++) {
      const v = f(i / SR) * Math.min(1, (n - i) / 240), j = (from + i) % this.n;
      L[j] += v * l; R[j] += v * r;
      if (send) { VL[j] += v * l * send; VR[j] += v * r * send; }
    }
  }
}

/** A gentle filter that keeps what's above (or below) a pitch. Made fresh for each sound. */
const high = (f) => { const a = Math.exp(-TAU * f / SR); let x1 = 0, y = 0, x2 = 0, z = 0; return (x) => { y = a * (y + x - x1); x1 = x; z = a * (z + y - x2); x2 = y; return z; }; };
const low = (f) => { const a = 1 - Math.exp(-TAU * f / SR); let y = 0, z = 0; return (x) => { y += a * (x - y); z += a * (y - z); return z; }; };

// --- Drums ---
const kick = (l, at, g = 1) => { l.kicks.push(at); let p = 0; l.add("drums", at, 0.42, (t) => { p += TAU * (46 + 130 * Math.exp(-t * 38)) / SR; return Math.tanh(1.7 * Math.sin(p)) * Math.exp(-t * 8) + 0.25 * rnd() * Math.exp(-t * 420); }, 0.82 * g); };
const snare = (l, at, g = 1) => { const h = high(1100); l.add("drums", at, 0.32, (t) => 0.62 * Math.sin(TAU * (182 + 60 * Math.exp(-t * 60)) * t) * Math.exp(-t * 24) + 0.62 * h(rnd()) * Math.exp(-t * 15), 0.72 * g, 0, 0.16); };
const clap = (l, at, g = 1) => { const h = high(900), w = low(5200); l.add("drums", at, 0.34, (t) => { const b = t < 0.03 ? Math.exp(-(t % 0.01) * 260) : Math.exp(-(t - 0.03) * 17); return w(h(rnd())) * b * 1.5; }, 0.8 * g, 0, 0.22); };
const hat = (l, at, g = 1, pan = 0.18) => { const h = high(7600); l.add("drums", at, 0.07, (t) => h(rnd()) * Math.exp(-t * 62), 0.66 * g, pan); };
const open = (l, at, g = 1) => { const h = high(6400); l.add("drums", at, 0.36, (t) => h(rnd()) * Math.exp(-t * 10), 0.46 * g, -0.2, 0.05); };
const crash = (l, at, g = 1) => { const h = high(3800); l.add("drums", at, 2.2, (t) => h(rnd()) * Math.exp(-t * 2.3), 0.26 * g, 0.1, 0.2); };
const rim = (l, at, g = 1) => l.add("drums", at, 0.06, (t) => (Math.sin(TAU * 1720 * t) + 0.6 * Math.sin(TAU * 2480 * t)) * Math.exp(-t * 95), 0.3 * g, -0.3, 0.12);

// --- Bass ---
/** A long 808. With `to`, it slides to a second note partway through. */
const sub = (l, at, note, len, g = 1, to = null) => { let p = 0; const a = hz(note), b = to === null ? a : hz(to);
  l.add("bass", at, len, (t) => { const m = to === null ? 0 : Math.min(1, Math.max(0, (t - len * 0.5) / 0.07)); p += TAU * a * (b / a) ** m * (1 + 0.7 * Math.exp(-t * 45)) / SR;
    return Math.tanh(1.9 * Math.sin(p) + 0.25 * Math.sin(2 * p)) * Math.min(1, t * 400) * Math.exp(-t * 0.9) * Math.min(1, (len - t) * 40); }, 0.62 * g); };
const bass = (l, at, note, len, g = 1) => { const f = hz(note); l.add("bass", at, len, (t) => (Math.sin(TAU * f * t) + 0.45 * Math.sin(TAU * 2 * f * t) * Math.exp(-t * 5) + 0.2 * Math.sin(TAU * 3 * f * t) * Math.exp(-t * 8)) * Math.min(1, t * 200) * Math.exp(-t * 1.6) * Math.min(1, (len - t) * 40), 0.6 * g); };

// --- Notes ---
const bell = (l, at, note, g = 1, pan = 0) => { const f = hz(note); l.add("music", at, 1.7, (t) => Math.sin(TAU * f * t + 2.1 * Math.exp(-t * 7) * Math.sin(TAU * 3.5 * f * t)) * Math.exp(-t * 3.2) * Math.min(1, t * 700), 0.23 * g, pan, 0.42); };
const keys = (l, at, note, len, g = 1, pan = 0) => { const f = hz(note); l.add("music", at, len + 0.3, (t) => (Math.sin(TAU * f * t + (0.25 + 1.1 * Math.exp(-t * 4)) * Math.sin(TAU * f * t)) + 0.12 * Math.sin(TAU * 7 * f * t) * Math.exp(-t * 18)) * Math.exp(-t * 1.5) * Math.min(1, t * 250) * (t > len ? Math.exp(-(t - len) * 16) : 1) * (1 + 0.1 * Math.sin(TAU * 4.6 * t)), 0.17 * g, pan, 0.26); };
/** Builds a bright tone from its overtones, leaving out any too high to record. */
const tones = (f, count) => Array.from({ length: count }, (_, i) => i + 1).filter((k) => k * f < 15000);
const pluck = (l, at, note, g = 1, pan = 0) => { const f = hz(note), ks = tones(f, 14); l.add("music", at, 0.6, (t) => { let v = 0; for (const k of ks) v += Math.sin(TAU * k * f * t * (1 + 0.0006 * (k % 2))) / k * Math.exp(-t * (3.5 + k * 2.1)); return v * Math.min(1, t * 500); }, 0.25 * g, pan, 0.28); };
const brass = (l, at, notes, len, g = 1) => { for (const [i, note] of notes.entries()) for (const cents of [-6, 6]) { const f = hz(note + cents / 100), ks = tones(f, 12), pan = (i / Math.max(1, notes.length - 1) - 0.5) * 0.7 + cents / 40;
  l.add("music", at, len + 0.18, (t) => { let v = 0; for (const k of ks) v += Math.sin(TAU * k * f * t + k) / k * (1 - Math.exp(-t * 90 / k)) * (0.35 + 0.65 * Math.exp(-t * k * 0.7)); return v * Math.min(1, t * 90) * (t > len ? Math.exp(-(t - len) * 22) : 1); }, 0.085 * g, pan, 0.3); } };
const pad = (l, at, notes, len, g = 1) => { for (const [i, note] of notes.entries()) for (const cents of [-9, 8]) { const f = hz(note + cents / 100), ks = tones(f, 6), pan = cents / 14 * (i % 2 ? 1 : -1);
  l.add("music", at, len + 0.8, (t) => { let v = 0; for (const k of ks) v += Math.sin(TAU * k * f * t + i) / k ** 1.8; return v * Math.min(1, t * 2.2) * (t > len ? Math.exp(-(t - len) * 5) : 1); }, 0.042 * g, pan, 0.35); } };

/** Plays a row of 16 steps. x is a hit, o a quieter one, 2 and 3 are rolls inside one step. */
const row = (l, bar, line, hit, g = 1) => [...line.replaceAll(" ", "")].forEach((c, s) => { if (c === ".") return; const at = l.at(bar, s); if (c > "1" && c < "9") for (let i = 0; i < Number(c); i++) hit(l, at + i * l.step / Number(c), g * (0.55 + 0.4 * i / Number(c))); else hit(l, at, c === "o" ? g * 0.5 : g); });
const every = (bars, f) => { for (let b = 0; b < bars; b++) f(b, b % 4, b >= bars / 2); };

const SONGS = [
  { id: "tip-off", title: "Tip-Off", bpm: 140, bars: 16, vibe: "Hard trap", play(l) {
    const roots = [29, 29, 37, 39], tune = [[77, 80, 84, 82, 80], [77, 80, 84, 85, 84], [77, 80, 85, 84, 80], [79, 82, 87, 85, 82]];
    every(16, (b, q, late) => {
      const end = b % 8 === 7, at = (s) => l.at(b, s);
      row(l, b, end ? "x..x......x....." : q % 2 ? "x......x..x..x.." : "x......x..x.....", kick); row(l, b, "........x.......", clap); row(l, b, "........x.......", snare, 0.5);
      row(l, b, end ? "x.x.x.x.x.x.3333" : q === 1 ? "x.x.x.x.x.x32.x." : q === 3 ? "x.x.x3x.x.2.x.22" : "x.x.x.x.x.x.x.2.", hat); if (q === 2) row(l, b, "......x.........", open);
      sub(l, at(0), roots[q], l.step * 6.6, 1); sub(l, at(7), roots[q], l.step * 2.8, 0.9); sub(l, at(10), roots[q], l.step * 5.6, 1, q === 3 ? roots[q] - 2 : null);
      [0, 3, 6, 10, 12].forEach((s, i) => { bell(l, at(s), tune[q][i], 1, i % 2 ? 0.3 : -0.3); if (late) bell(l, at(s), tune[q][i] - 12, 0.7); });
      pad(l, at(0), [[53, 60, 68], [53, 60, 68], [53, 61, 68], [55, 63, 70]][q], l.step * 15, late ? 1.3 : 0.9);
      if (b % 8 === 0) crash(l, at(0));
    }); } },
  { id: "full-court", title: "Full Court", bpm: 144, bars: 16, vibe: "Drill", play(l) {
    const roots = [36, 36, 32, 31], tune = [[72, 75, 79, 75, 74, 75], [72, 75, 80, 79, 75, 74], [72, 75, 80, 75, 72, 68], [71, 74, 79, 77, 74, 71]];
    every(16, (b, q, late) => {
      const at = (s) => l.at(b, s), end = b % 8 === 7;
      row(l, b, q % 2 ? "x..x......x..x.." : "x.....x...x.....", kick); row(l, b, q % 2 ? "......x.......x." : "......x.....x...", snare); row(l, b, q % 2 ? "......x.......x." : "......x.....x...", clap, 0.45);
      row(l, b, end ? "x..x..x.x..33333" : q === 2 ? "x..x..x.x.3x..x." : "x..x..x.x..x..x.", hat); row(l, b, "..o.o....o.o.o..", rim);
      sub(l, at(0), roots[q], l.step * 5.4, 1); sub(l, at(6), roots[q] + 12, l.step * 3.6, 0.72, roots[q] + 7); sub(l, at(10), roots[q], l.step * 5.6, 1, q % 2 ? roots[q] + 12 : roots[q] + 3);
      [0, 3, 6, 8, 11, 14].forEach((s, i) => { pluck(l, at(s), tune[q][i], 1, i % 2 ? 0.35 : -0.35); if (late) pluck(l, at(s), tune[q][i] + 12, 0.45, i % 2 ? -0.5 : 0.5); });
      pad(l, at(0), [[48, 55, 63], [48, 56, 63], [44, 56, 63], [43, 55, 62]][q], l.step * 15, 1.2);
      if (b % 8 === 0) crash(l, at(0));
    }); } },
  { id: "game-seven", title: "Game Seven", bpm: 130, bars: 16, vibe: "Big brass", play(l) {
    const roots = [38, 34, 29, 36], chords = [[62, 65, 69], [58, 65, 70], [60, 65, 69], [60, 64, 67]];
    every(16, (b, q, late) => {
      const at = (s) => l.at(b, s), end = b % 8 === 7;
      row(l, b, end ? "x..x..x.x.x.x.x." : "x..x..x...x.....", kick); row(l, b, "....x.......x...", snare); row(l, b, "....x.......x...", clap, 0.6); row(l, b, end ? "x.x.x.x.x.x.2233" : "x.x.x.x.x.x.x.x.", hat, 0.9); row(l, b, "..............x.", open);
      for (const [s, n] of [[0, 2.4], [3, 2.4], [6, 3], [10, 5]]) { brass(l, at(s), chords[q], l.step * n, s === 0 ? 1.1 : 0.9); sub(l, at(s), roots[q], l.step * n, 0.95); }
      if (late) [[0, 74], [3, 77], [6, 81], [10, [81, 82, 84, 79][q]], [13, [77, 77, 81, 76][q]]].forEach(([s, n]) => brass(l, at(s), [n], l.step * 2, 1.2));
      if (b % 8 === 0) crash(l, at(0), 1.2);
    }); } },
  { id: "blacktop", title: "Blacktop", bpm: 92, bars: 12, swing: 0.24, vibe: "Old-school hip-hop", play(l) {
    const chords = [[57, 60, 64, 67], [50, 60, 65, 69], [53, 60, 64, 69], [52, 59, 62, 68]], walk = [[33, 33, 40, 36], [38, 38, 45, 41], [29, 29, 36, 33], [28, 28, 35, 32]];
    every(12, (b, q, late) => {
      const at = (s) => l.at(b, s);
      row(l, b, q % 2 ? "x.x....x..x....." : "x......x..x.....", kick); row(l, b, q === 3 ? "....x..o.o..x..o" : "....x..o....x...", snare, 0.95); row(l, b, "x.x.x.x.x.x.x.xo", hat, 0.85); if (q === 1) row(l, b, "..............x.", open, 0.8);
      [[0, 1], [3, 0.7], [8, 0.9]].forEach(([s, g]) => chords[q].forEach((n, i) => keys(l, at(s), n + 0, l.step * (s === 8 ? 6 : 2.4), g, (i - 1.5) / 3)));
      [0, 3, 7, 10].forEach((s, i) => bass(l, at(s), walk[q][i], l.step * (i === 3 ? 5 : 2.8), 1));
      if (late) [[4, 76], [6, 74], [7, 72], [11, [69, 74, 72, 71][q]], [14, [72, 77, 76, 68][q]]].forEach(([s, n]) => bell(l, at(s), n, 0.6, 0.25));
      if (b === 0) crash(l, at(0), 0.7);
    }); } },
  { id: "heat-check", title: "Heat Check", bpm: 152, bars: 20, vibe: "Fast and loud", play(l) {
    const roots = [31, 31, 27, 29], arp = [[67, 70, 74, 79], [67, 70, 74, 77], [67, 70, 75, 79], [65, 69, 72, 77]];
    every(20, (b, q, late) => {
      const at = (s) => l.at(b, s), end = q === 3;
      row(l, b, end ? "x...x...x..x..x." : "x...x...x..x..x.", kick); row(l, b, end ? "....x.......x.22" : "....x.......x...", clap); row(l, b, "..x...x...x...x.", open, 0.9); row(l, b, "xoxoxoxoxoxoxoxo", hat, 0.6);
      for (const [s, n] of [[0, 3.4], [4, 3.4], [8, 2.6], [11, 2.6], [14, 1.8]]) sub(l, at(s), roots[q] + (s === 11 ? 12 : 0), l.step * n, 0.95);
      for (let s = 0; s < 16; s++) if (s % 8 !== 7) pluck(l, at(s), arp[q][[0, 2, 1, 3, 2, 1, 3, 0][s % 8]] + (late && s >= 8 ? 12 : 0), s % 4 ? 0.7 : 1, s % 2 ? 0.4 : -0.4);
      if (late) brass(l, at(0), arp[q].slice(0, 3), l.step * 3, 0.8);
      if (b % 8 === 0) crash(l, at(0));
    }); } },
  { id: "film-session", title: "Film Session", bpm: 84, bars: 12, swing: 0.2, vibe: "Laid back", play(l) {
    const chords = [[56, 60, 63, 67], [55, 58, 62, 65], [53, 56, 60, 67], [58, 62, 65, 68]], roots = [32, 31, 29, 34];
    every(12, (b, q, late) => {
      const at = (s) => l.at(b, s);
      row(l, b, q % 2 ? "x.....x...x....." : "x.........x.....", kick, 0.85); row(l, b, "....x.......x...", rim, 1.6); row(l, b, "....x.......x...", snare, 0.45); row(l, b, "x.x.x.x.x.x.xox.", hat, 0.6);
      chords[q].forEach((n, i) => { keys(l, at(0) + i * 0.012, n, l.step * 9, 1.1, (i - 1.5) / 3); keys(l, at(10) + i * 0.012, n, l.step * 4.5, 0.8, (i - 1.5) / 3); });
      pad(l, at(0), chords[q].slice(1), l.step * 15, 0.9);
      bass(l, at(0), roots[q], l.step * 5.5, 1); bass(l, at(6), roots[q] + 7, l.step * 3, 0.7); bass(l, at(10), roots[q], l.step * 5, 0.95);
      if (q % 2 === 0 || late) [[3, 75], [6, 79], [8, [80, 77, 79, 77][q]], [12, [75, 74, 72, 74][q]]].forEach(([s, n], i) => bell(l, at(s), n, 0.5, i % 2 ? 0.35 : -0.35));
    }); } },
];

/** A small room, made of eight echoes feeding back on themselves. It runs twice so the end's echo is already in the start. */
function room([L, R]) {
  return [L, R].map((x, side) => {
    const n = x.length, y = new Float64Array(n);
    for (const [i, ms] of [29.7, 37.1, 41.1, 43.7, 53.3, 61.9].entries()) {
      const d = Math.round((ms + side * 1.3 + i * 0.07) * SR / 1000), buf = new Float64Array(d); let p = 0, soft = 0;
      for (let pass = 0; pass < 2; pass++) for (let j = 0; j < n; j++) { const v = buf[p]; soft += 0.35 * (v - soft); buf[p] = x[j] + soft * 0.8; p = (p + 1) % d; if (pass) y[j] += v / 6; }
    }
    const h = high(260); for (let j = 0; j < n; j++) h(y[j]); return y.map((v) => h(v));
  });
}

function mix(l) {
  const wet = room(l.bus.verb), duck = new Float64Array(l.n).fill(1), len = Math.round(0.2 * SR);
  // Each kick pushes the rest down for a moment, which leaves it room and gives the beat its bounce.
  for (const at of l.kicks) { const from = Math.round(at * SR); for (let i = 0; i < len; i++) { const j = (from + i) % l.n; duck[j] = Math.min(duck[j], 0.45 + 0.55 * i / len); } }
  const out = [0, 1].map((c) => Float64Array.from({ length: l.n }, (_, i) => 0.8 * l.bus.drums[c][i] + duck[i] * (0.5 * l.bus.bass[c][i] + l.bus.music[c][i] + wet[c][i])));
  // Rounds off peaks, then sets every beat to the same strength.
  const rms = Math.sqrt(out[0].reduce((n, v) => n + v * v, 0) / l.n), push = 0.24 / rms;
  return out.map((x) => x.map((v) => Math.tanh(v * push) * 0.84));
}

function wav([L, R]) {
  const b = Buffer.alloc(44 + L.length * 4);
  b.write("RIFF", 0); b.writeUInt32LE(b.length - 8, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34); b.write("data", 36); b.writeUInt32LE(L.length * 4, 40);
  for (let i = 0; i < L.length; i++) { b.writeInt16LE(Math.round(L[i] * 32767), 44 + i * 4); b.writeInt16LE(Math.round(R[i] * 32767), 46 + i * 4); }
  return b;
}

fs.mkdirSync(OUT, { recursive: true });
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "tapd-beats-"));
const only = process.argv[2];
// Each beat is made in a program of its own, all at the same time.
if (!only) (await Promise.all(SONGS.map((s) => promisify(execFile)(process.execPath, [import.meta.filename, s.id])))).forEach((r) => process.stdout.write(r.stdout));
for (const s of SONGS.filter((x) => x.id === only)) {
  const l = new Loop(s.bpm, s.bars, s.swing), raw = path.join(tmp, `${s.id}.wav`), file = path.join(OUT, `${s.id}.mp3`);
  s.play(l);
  fs.writeFileSync(raw, wav(mix(l)));
  execFileSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", raw, "-map_metadata", "-1", "-c:a", "libmp3lame", "-b:a", "160k", "-metadata", `title=${s.title}`, "-metadata", "artist=Tapd", file]);
  const said = spawnSync(FFMPEG, ["-hide_banner", "-nostats", "-i", file, "-af", "ebur128=peak=true", "-f", "null", "-"], { encoding: "utf8" }).stderr.split("Summary:").at(-1);
  console.log(s.title.padEnd(13), `${(l.n / SR).toFixed(1)}s`, said.match(/I:\s+(-[\d.]+ LUFS)[\s\S]*?LRA:\s+([\d.]+)/)?.[1], `peak ${said.match(/Peak:\s+(-?[\d.]+ dBFS)/)?.[1]}`, `${Math.round(fs.statSync(file).size / 1024)} KB`);
}
fs.rmSync(tmp, { recursive: true, force: true });
fs.writeFileSync(path.join(OUT, "manifest.json"), `${JSON.stringify(SONGS.map(({ id, title, bpm, vibe }) => ({ id, title, bpm, vibe, file: `${id}.mp3` })), null, 2)}\n`);
fs.writeFileSync(path.join(OUT, "LICENSE.txt"), `These beats are original. They were made for Tapd by scripts/make-beats.mjs, which works out every sound from
sine waves and noise. No samples, loops or other people's recordings were used.

They are released under CC0 1.0 (https://creativecommons.org/publicdomain/zero/1.0/): use them anywhere, for
anything, including TikTok, Instagram and paid posts, without asking or giving credit.
`);
