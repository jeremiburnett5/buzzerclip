import fsp from "node:fs/promises";
import path from "node:path";
import type { InferenceSession, Tensor } from "onnxruntime-node";

// Reads printed text in a picture, on this computer. The reader is PaddleOCR's PP-OCRv4 (Apache 2.0), run by ONNX Runtime (MIT).

/** A picture as red, green and blue bytes. */
export type Raw = { px: Uint8Array; w: number; h: number };
export type Box = { x: number; y: number; w: number; h: number };
export type Reader = { find: (p: Raw) => Promise<Box[]>; read: (p: Raw, b: Box) => Promise<{ text: string; sure: number }>; close: () => Promise<void> };

/** Loads the reader, or gives null where it can't run. It holds about 100 MB until it's closed. */
export async function openReader(): Promise<Reader | null> {
  try {
    const ort = await import("onnxruntime-node"), at = path.join(/* turbopackIgnore: true */ process.cwd(), "node_modules", "@gutenye", "ocr-models", "assets");
    const open = (f: string) => ort.InferenceSession.create(path.join(at, f), { intraOpNumThreads: 2, interOpNumThreads: 1, logSeverityLevel: 3 });
    const [det, rec, list] = await Promise.all([open("ch_PP-OCRv4_det_infer.onnx"), open("ch_PP-OCRv4_rec_infer.onnx"), fsp.readFile(path.join(at, "ppocr_keys_v1.txt"), "utf8")]);
    const letters = ["", ...list.replace(/\r?\n$/, "").split(/\r?\n/), " "];
    const run = async (s: InferenceSession, t: Tensor) => (await s.run({ [s.inputNames[0]]: t }))[s.outputNames[0]];
    /** One piece of a picture, resized and with its colors spread around zero, as the models expect. */
    const input = ({ px, w: across }: Raw, b: Box, w: number, h: number, mean: number[], spread: number[]) => {
      const out = new Float32Array(3 * w * h);
      const along = (n: number, from: number, to: number) => { const p = Math.min(from - 1, Math.max(0, ((n + 0.5) * from) / to - 0.5)), a = Math.floor(p); return [a, Math.min(from - 1, a + 1), p - a]; };
      const xs = Array.from({ length: w }, (_, x) => along(x, b.w, w));
      for (let y = 0; y < h; y++) {
        const [ya, yb, fy] = along(y, b.h, h), top = (b.y + ya) * across + b.x, low = (b.y + yb) * across + b.x;
        for (let x = 0; x < w; x++) {
          const [xa, xb, fx] = xs[x];
          for (let c = 0; c < 3; c++) {
            // The models read blue first.
            const at = (row: number, col: number) => px[(row + col) * 3 + 2 - c];
            out[c * w * h + y * w + x] = (((at(top, xa) * (1 - fx) + at(top, xb) * fx) * (1 - fy) + (at(low, xa) * (1 - fx) + at(low, xb) * fx) * fy) / 255 - mean[c]) / spread[c];
          }
        }
      }
      return new ort.Tensor("float32", out, [1, 3, h, w]);
    };
    return {
      async find(p) {
        const round = (n: number) => Math.max(32, Math.round(n / 32) * 32), w = round(p.w), h = round(p.h);
        const heat = (await run(det, input(p, { x: 0, y: 0, w: p.w, h: p.h }, w, h, [0.406, 0.456, 0.485], [0.225, 0.224, 0.229]))).data as Float32Array, seen = new Uint8Array(w * h), out: Box[] = [];
        for (let i = 0; i < heat.length; i++) {
          if (seen[i] || heat[i] < 0.3) continue;
          const todo = [i];
          let left = w, right = 0, top = h, bottom = 0, n = 0, sum = 0;
          seen[i] = 1;
          while (todo.length) {
            const k = todo.pop()!, x = k % w, y = (k - x) / w;
            n++; sum += heat[k];
            left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y);
            for (const j of [x > 0 ? k - 1 : -1, x < w - 1 ? k + 1 : -1, k - w, k + w]) if (j >= 0 && j < heat.length && !seen[j] && heat[j] >= 0.3) { seen[j] = 1; todo.push(j); }
          }
          if (n < 10 || sum / n < 0.5) continue;
          // It marks the heart of each piece of text, which is smaller than the text itself.
          const bw = right - left + 1, bh = bottom - top + 1, grow = Math.round((bw * bh * 1.6) / (2 * (bw + bh)));
          const x = Math.max(0, Math.round(((left - grow) * p.w) / w)), y = Math.max(0, Math.round(((top - grow) * p.h) / h));
          out.push({ x, y, w: Math.min(p.w, Math.round(((right + 1 + grow) * p.w) / w)) - x, h: Math.min(p.h, Math.round(((bottom + 1 + grow) * p.h) / h)) - y });
        }
        return out;
      },
      async read(p, b) {
        const half = [0.5, 0.5, 0.5], got = await run(rec, input(p, b, Math.min(960, Math.max(64, Math.round((48 * b.w) / b.h))), 48, half, half)), [, steps, kinds] = got.dims, d = got.data as Float32Array;
        let text = "", last = 0, sum = 0, n = 0;
        for (let i = 0; i < steps; i++) {
          let k = 0;
          for (let c = 1; c < kinds; c++) if (d[i * kinds + c] > d[i * kinds + k]) k = c;
          if (k && k !== last) { text += letters[k]; sum += d[i * kinds + k]; n++; }
          last = k;
        }
        return { text: text.trim(), sure: n ? sum / n : 0 };
      },
      close: async () => { await Promise.all([det.release(), rec.release()]); },
    };
  } catch (e) {
    console.warn("[autoclip] the text reader can't run here:", (e as Error).message);
    return null;
  }
}
