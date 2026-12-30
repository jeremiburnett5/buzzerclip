import http from "node:http";
import https from "node:https";

// Node's own fetch gives up five minutes after a request starts, even while its pictures are still going out over a slow line,
// and can't say when they were all sent. This does the same job for the Anthropic client and times both halves.

export type Trip = { upload: number; wait: number; bytes: number };
const agents = { "http:": new http.Agent({ keepAlive: true }), "https:": new https.Agent({ keepAlive: true }) };
const PIECE = 256 * 1024, STALLED = 2 * 60_000, SILENT = 5 * 60_000;

export const carrier = (report: (t: Trip) => void): typeof fetch => (url, init) => {
  const body = init?.body;
  if (typeof body !== "string") return fetch(url, init);
  return new Promise<Response>((ok, no) => {
    const to = new URL(url instanceof Request ? url.url : url), data = Buffer.from(body), began = performance.now(), headers = new Headers(init!.headers);
    headers.set("content-length", String(data.length)); headers.set("accept-encoding", "identity");
    let sent = 0, at = 0, over = false, timer: NodeJS.Timeout | undefined;
    const end = () => {
      if (over) return;
      over = true; clearTimeout(timer);
      const now = performance.now(), up = sent || now;
      report({ upload: (up - began) / 1000, wait: (now - up) / 1000, bytes: at });
    };
    const q = (to.protocol === "http:" ? http : https).request(to, { method: init!.method, headers: Object.fromEntries(headers), agent: agents[to.protocol as "https:"], signal: init!.signal ?? undefined }, (r) => {
      const got: Buffer[] = [];
      r.on("data", (d) => got.push(d)); r.on("error", (e) => { end(); no(e); });
      r.on("end", () => {
        end();
        // An answer that came before everything was sent leaves the line unusable for the next request.
        if (!sent) q.destroy();
        const h = new Headers();
        for (const [k, v] of Object.entries(r.headers)) for (const x of [v ?? []].flat()) h.append(k, x);
        ok(new Response(Buffer.concat(got), { status: r.statusCode, statusText: r.statusMessage, headers: h }));
      });
    });
    const watch = (ms: number, why: string) => { clearTimeout(timer); if (!over) timer = setTimeout(() => q.destroy(new Error(why)), ms); };
    q.on("error", (e) => { end(); no(e); });
    const push = () => {
      if (over || q.destroyed) return;
      if (at >= data.length) { sent = performance.now(); q.end(); return watch(SILENT, "Request timed out."); }
      watch(STALLED, "The connection stalled while sending.");
      const piece = data.subarray(at, at + PIECE);
      q.write(piece, (e) => { if (!e) { at += piece.length; push(); } });
    };
    push();
  });
};
