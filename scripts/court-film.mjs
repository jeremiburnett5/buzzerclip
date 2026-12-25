// Draws the demo's sample game: a night-lit court in perspective, with a camera that follows the ball.
// Everything is drawn here, so the demo needs no real footage of anyone.
import { execFileSync, spawn } from "node:child_process";
import { once } from "node:events";

const W = 1280, H = 720, FPS = 30, PAN = 24; // PAN: how far the camera slides from center court, in feet
const FFMPEG = process.env.FFMPEG_PATH || "ffmpeg";
// Pixels per foot is K / (depth + D), so the near sideline is bigger than the far one.
const D = 103.8, K = 2077, H0 = 64.6, Y0 = -602;
const scaleAt = (v) => K / (v + D), rowOf = (v) => Y0 + H0 * scaleAt(v);
const HOOP = 41.75, LANE = 8, LINE = 0.17;
const yuv = (r, g, b) => [16 + 0.257 * r + 0.504 * g + 0.098 * b, 128 - 0.148 * r - 0.291 * g + 0.439 * b, 128 + 0.439 * r - 0.368 * g - 0.071 * b];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const noise = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };

/** The empty arena, wide enough for the camera to slide across. */
function arena() {
  const margin = Math.ceil(PAN * (H - Y0) / H0) + 4, BW = W + margin * 2;
  const Y = new Uint8Array(BW * H), U = new Uint8Array((BW / 2) * (H / 2)), V = new Uint8Array((BW / 2) * (H / 2));
  for (let y = 0; y < H; y++) {
    const s = (y - Y0) / H0, v = K / s - D;
    for (let x = 0; x < BW; x++) {
      const u = (x - BW / 2) / s, au = Math.abs(u);
      let r, g, b;
      if (v > 53) { // Stands: rows of dim, uneven seats fading up into the dark
        const row = Math.floor(y / 13), n = noise(Math.floor(x / 11 + row * 0.5), row), fade = clamp((y - 20) / 230);
        const dx = (x / 11 + row * 0.5) % 1 - 0.5, dy = (y / 13) % 1 - 0.5, seat = clamp(1.3 - (dx * dx + dy * dy) * 7);
        const lit = seat * (0.12 + n * n * 0.5) * fade; r = 12 + lit * 70; g = 11 + lit * 62; b = 17 + lit * 104;
        if (v < 57) { r = 34; g = 18; b = 66; }
      } else {
        const inside = au < 47 && v > 0 && v < 50, c = 25 - v, side = 47 - au;
        const plank = noise(Math.floor((v + 5) / 0.62), Math.floor((u + 60) / 7 + noise(Math.floor((v + 5) / 0.62), 3) * 5)) * 9;
        const lamp = 0.62 + 0.5 * Math.exp(-((u / 36) ** 2) - (((v - 27) / 24) ** 2));
        if (inside) { r = 104 + plank; g = 82 + plank; b = 74 + plank; } else { r = 38; g = 20; b = 74; }
        if (inside && ((side < 19 && Math.abs(c) < LANE) || Math.hypot(u, c) < 6)) { r = 82; g = 36; b = 172; }
        r *= lamp; g *= lamp; b *= lamp;
        // Distance to the nearest painted line, in feet
        const hoop = Math.hypot(au - HOOP, c), free = Math.hypot(side - 19, c);
        let d = Math.min(Math.abs(Math.hypot(u, c) - 6), Math.abs(free - 6));
        if (inside) {
          d = Math.min(d, au, side < 19 ? Math.abs(Math.abs(c) - LANE) : 99, Math.abs(c) < LANE ? Math.abs(side - 19) : 99);
          d = Math.min(d, side > 8.6 ? Math.abs(hoop - 22.15) : Math.abs(Math.abs(c) - 21.9));
        }
        if (au < 47.3 && v > -0.3 && v < 50.3) d = Math.min(d, Math.abs(side), Math.abs(v), Math.abs(50 - v));
        const a = clamp((LINE - d) * s + 0.5) * 0.85 * clamp(lamp + 0.2);
        r += (244 - r) * a; g += (240 - g) * a; b += (250 - b) * a;
      }
      const edge = 1 - 0.3 * clamp((y - 600) / 120);
      const [yy, uu, vv] = yuv(r * edge, g * edge, b * edge);
      Y[y * BW + x] = yy;
      if (!(y & 1) && !(x & 1)) { const i = (y / 2) * (BW / 2) + x / 2; U[i] = uu; V[i] = vv; }
    }
  }
  return { Y, U, V, BW };
}

/** Jersey numbers as small masks, drawn once with the app's own font. */
function numberMask(n, font) {
  const w = 64, h = 48;
  const data = execFileSync(FFMPEG, ["-hide_banner", "-loglevel", "error", "-f", "lavfi", "-i", `color=black:s=${w}x${h}`, "-frames:v", "1",
    "-vf", `drawtext=fontfile=${font.name}:text='${n}':fontsize=54:fontcolor=white:x=(w-text_w)/2:y=(h-text_h)/2`, "-f", "rawvideo", "-pix_fmt", "gray", "-"], { cwd: font.dir });
  return { data, w, h };
}

const SPOTS = [[18, 25], [25, 9], [25, 41], [38, 16], [36, 36]];     // offense, as distance from midcourt and depth
const GOAL = { three: [20, 14], finish: [39, 24], big: [40, 25], assist: [24, 30], steal: [12, 22], block: [39, 27], rebound: [38, 23], defense: [30, 25], turnover: [16, 33] };

/** plays: [second, jersey, type]. Writes the picture (no sound) to `out`. */
export async function courtFilm({ out, seconds, plays, us, them, font, overlay }) {
  const bg = arena(), { BW } = bg, all = [...us.map((n, i) => ({ n, i, home: true })), ...them.map((n, i) => ({ n, i, home: false }))];
  const tones = [[122, 84, 66], [88, 58, 46], [176, 132, 104], [104, 70, 54], [204, 160, 130]];
  for (const p of all) { p.mask = numberMask(p.n, font); p.skin = yuv(...tones[(p.i * 2 + (p.home ? 0 : 3)) % 5]); }
  const kit = { home: yuv(124, 58, 237), away: yuv(228, 228, 233), dark: yuv(14, 12, 20), ball: yuv(232, 134, 62), white: yuv(250, 250, 250), shadow: yuv(20, 14, 26) };
  const size = W * H, frame = Buffer.alloc(size * 1.5);
  const put = (x, y, c, a) => {
    if (x < 0 || y < 0 || x >= W || y >= H || a <= 0) return;
    const i = y * W + x; frame[i] += (c[0] - frame[i]) * a;
    if (!(x & 1) && !(y & 1)) { const j = size + (y >> 1) * (W >> 1) + (x >> 1), k = j + (size >> 2); frame[j] += (c[1] - frame[j]) * a; frame[k] += (c[2] - frame[k]) * a; }
  };
  /** A filled capsule; radius b wide at the ends. */
  const blob = (x0, y0, x1, y1, r, c, a = 1) => {
    const dx = x1 - x0, dy = y1 - y0, l = dx * dx + dy * dy || 1;
    for (let y = Math.floor(Math.min(y0, y1) - r - 1); y <= Math.max(y0, y1) + r + 1; y++) for (let x = Math.floor(Math.min(x0, x1) - r - 1); x <= Math.max(x0, x1) + r + 1; x++) {
      const t = clamp(((x - x0) * dx + (y - y0) * dy) / l);
      put(x, y, c, clamp(r + 0.5 - Math.hypot(x - x0 - dx * t, y - y0 - dy * t)) * a);
    }
  };
  const oval = (cx, cy, rx, ry, c, a, ring) => {
    for (let y = Math.floor(cy - ry - 2); y <= cy + ry + 2; y++) for (let x = Math.floor(cx - rx - 2); x <= cx + rx + 2; x++) {
      const d = Math.hypot((x - cx) / rx, (y - cy) / ry); put(x, y, c, ring ? clamp(1.4 - Math.abs(d - 1) * ry) * a : clamp((1 - d) * 2.2) * a);
    }
  };
  // Which way play is going: +1 is the home team's basket. Turns over between plays by opposite needs.
  const way = (t) => { const p = plays.find(([s]) => s > t - 2.5) ?? plays.at(-1); return ["steal", "block", "defense"].includes(p[2]) && t < p[0] ? -1 : 1; };
  const holderAt = (t) => { const p = plays.find(([s]) => s > t - 1.2); return p && p[0] - t < 5 ? us.indexOf(p[1]) : -1; };
  const ff = spawn(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "yuv420p", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-", ...overlay, out], { cwd: font.dir, stdio: ["pipe", "ignore", "pipe"] });
  let err = ""; ff.stderr.on("data", (d) => (err += d)); ff.stdin.on("error", () => {});
  const done = once(ff, "close");

  let side = 1, cam = 0, ball = { u: 0, v: 25, z: 4 };
  for (const p of all) { const [a, b] = SPOTS[p.i]; p.u = a - (p.home ? 0 : 6); p.v = b; }
  for (let f = 0; f < seconds * FPS && ff.exitCode === null; f++) {
    const t = f / FPS;
    side += (way(t) - side) * 0.035;
    const near = plays.filter(([s]) => Math.abs(s - t) < 3.5);
    for (const p of all) {
      const [a, b] = SPOTS[p.i], attack = p.home ? side > 0 : side < 0;
      // Defenders sit between their player and the basket.
      let u = side * (attack ? a : a + 4), v = attack ? b : b + (25 - b) * 0.22;
      u += 4.2 * Math.sin(t * (0.5 + p.i * 0.11) + p.i * 2.1); v += 5 * Math.cos(t * (0.43 + p.i * 0.09) + p.i * 1.3 + (p.home ? 0 : 0.35));
      if (p.home) for (const [s, n, type] of near) if (n === p.n) {
        const g = GOAL[type], w = Math.exp(-(((t - s + 0.3) / 1.3) ** 2)); u += (Math.sign(side || 1) * g[0] - u) * w; v += (g[1] - v) * w;
      }
      p.u += (u - p.u) * 0.06; p.v += (clamp(v, 2, 48) - p.v) * 0.06;
    }
    // Keep players from standing inside each other.
    for (const p of all) for (const q of all) if (p !== q) { const dx = p.u - q.u, dv = p.v - q.v, d = Math.hypot(dx, dv) || 1; if (d < 3.6) { p.u += (dx / d) * (3.6 - d) * 0.12; p.v += (dv / d) * (3.6 - d) * 0.12; } }
    const shot = near.find(([s, , type]) => ["three", "finish", "big"].includes(type) && t >= s - 0.7 && t < s + 0.4), h = holderAt(t);
    const holder = h >= 0 ? all[h] : all[Math.floor(t / 2.3) % 5 + (side < 0 ? 5 : 0)];
    if (shot) {
      const k = clamp((t - shot[0] + 0.7) / 0.9), rise = shot[2] === "three" ? 9 : 3.5;
      shot.from ??= { ...ball }; ball = { u: shot.from.u + (HOOP - shot.from.u) * k, v: shot.from.v + (25 - shot.from.v) * k, z: shot.from.z + (10 - shot.from.z) * k + rise * 4 * k * (1 - k) };
    } else {
      const z = 1 + 2.4 * Math.abs(Math.cos(t * 5.2));
      ball = { u: ball.u + (holder.u + 1.3 - ball.u) * 0.2, v: ball.v + (holder.v - 0.6 - ball.v) * 0.2, z: ball.z + (z - ball.z) * 0.4 };
    }
    cam += (clamp(ball.u * 0.8, -PAN, PAN) - cam) * 0.03;

    for (let y = 0; y < H; y++) {
      const off = (BW - W) / 2 + Math.round(cam * (y - Y0) / H0), at = y * BW + off;
      frame.set(bg.Y.subarray(at, at + W), y * W);
      if (!(y & 1)) { const c = (y / 2) * (BW / 2) + (off >> 1), o = size + (y / 2) * (W / 2); frame.set(bg.U.subarray(c, c + W / 2), o); frame.set(bg.V.subarray(c, c + W / 2), o + size / 4); }
    }
    const X = (u, v) => W / 2 + (u - cam) * scaleAt(v);
    const things = [...all.map((p) => ({ v: p.v, p })), { v: ball.v - 0.1, ball: true }, { v: 25, hoop: 1 }, { v: 25, hoop: -1 }].sort((a, b) => b.v - a.v);
    for (const o of things) {
      const s = scaleAt(o.v);
      if (o.hoop) {
        const x = X(o.hoop * HOOP, 25), y = rowOf(25) - 10 * s, bx = X(o.hoop * 43, 25);
        blob(X(o.hoop * 48, 25), rowOf(25), X(o.hoop * 47, 25), y - 6, 4, kit.dark); blob(X(o.hoop * 47, 25), y - 6, bx, y - 14, 3, kit.dark);
        blob(bx, y - 44, bx, y + 2, 2.5, kit.white, 0.9); oval(x, y, 0.85 * s, 4.5, kit.ball, 1, true);
        for (let i = -2; i <= 2; i++) blob(x + i * 5.5, y + 3, x + i * 3.4, y + 23, 0.5, kit.white, 0.5);
      } else if (o.ball) {
        const x = X(ball.u, ball.v), y = rowOf(ball.v); oval(x, y, 9, 3.5, kit.shadow, 0.5); blob(x, y - ball.z * s, x, y - ball.z * s, 0.5 * s, kit.ball);
      } else {
        const p = o.p, x = X(p.u, p.v), y = rowOf(p.v), c = p.home ? kit.home : kit.away, ink = p.home ? kit.white : kit.dark;
        const du = p.u - (p.lu ?? p.u), dv = p.v - (p.lv ?? p.v), step = (p.step = (p.step ?? p.i) + Math.hypot(du, dv) * 1.5), lift = Math.sin(step) * clamp(Math.hypot(du, dv) * 9) * 0.75 * s;
        p.lu = p.u; p.lv = p.v;
        oval(x, y, 1.7 * s, 0.55 * s, kit.shadow, 0.55);
        for (const k of [-1, 1]) { const kx = x + k * 0.42 * s; blob(kx, y - 2.7 * s, kx + k * lift * 0.5, y - 0.35 * s, 0.24 * s, p.skin); blob(kx, y - 3.1 * s, kx + k * lift * 0.22, y - 2.05 * s, 0.42 * s, c); blob(kx + k * lift * 0.5, y - 0.18 * s, kx + k * lift * 0.5 + 0.2 * s, y - 0.18 * s, 0.2 * s, kit.white); }
        for (const k of [-1, 1]) blob(x + k * 0.8 * s, y - 4.9 * s, x + k * 1.25 * s, y - 3.4 * s + k * lift * 0.3, 0.2 * s, p.skin);
        blob(x, y - 4.75 * s, x, y - 3.35 * s, 0.78 * s, c); blob(x, y - 5.6 * s, x, y - 5.3 * s, 0.2 * s, p.skin); blob(x, y - 6.05 * s, x, y - 5.95 * s, 0.42 * s, p.skin); blob(x, y - 6.28 * s, x, y - 6.28 * s, 0.36 * s, kit.dark);
        const { data, w, h: mh } = p.mask, nw = 1.75 * s, nh = nw * mh / w, nx = x - nw / 2, ny = y - 4.05 * s - nh / 2;
        for (let j = 0; j < nh; j++) for (let i = 0; i < nw; i++) put(Math.round(nx) + i, Math.round(ny) + j, ink, data[Math.floor(j / nh * mh) * w + Math.floor(i / nw * w)] / 255);
      }
    }
    if (!ff.stdin.write(Buffer.from(frame))) await Promise.race([once(ff.stdin, "drain"), done]);
  }
  ff.stdin.end();
  const [code] = await done;
  if (code) throw new Error(err.slice(-600));
}
