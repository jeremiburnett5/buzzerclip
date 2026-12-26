// Reads each school's public athletics site and saves the basketball staff it lists: npm run coaches -- --limit=100
//   --limit=50        how many programs to read (default: all of them)
//   --division=D3     only one division (D1, D2, D3, NAIA, JUCO)
//   --state=VA        only one state
//   --squad=women     only men's or women's programs
//   --school=text     only schools whose name contains this
//   --ids=a,b,c       only these programs
//   --stale=30        skip programs checked in the last 30 days (default 30, 0 checks everything again)
//   --dry             show what would be saved without saving it
// An email is saved only if the school prints it on the page next to that coach. Nothing is guessed from a name or pattern.
// Pages that are blocked by robots.txt, refuse the request, or hide their emails are left alone.
import path from "node:path";
import { registerHooks } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

const AGENT = "TapdCoachDirectory/1.0";
const PAUSE = 1500, TIMEOUT = 20000, TRIES = 3, AT_ONCE = 12;
const FREE_MAIL = /@(gmail|yahoo|hotmail|outlook|aol|icloud|live|msn|me|comcast|proton(mail)?)\./i;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/* ---------- Reading a page ---------- */

const ENTITY = { amp: "&", quot: '"', apos: "'", nbsp: " ", rsquo: "'", lsquo: "'", ndash: "-", mdash: "-", eacute: "é", ntilde: "ñ" };
const decode = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (all, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : ENTITY[name.toLowerCase()] ?? all));
const text = (html) => decode(html.replace(/<(?:"[^"]*"|'[^']*'|[^'">])*>/g, " ")).replace(/[\u2018\u2019]/g, "'").replace(/\s+/g, " ").trim();
const clean = (html) => html.replace(/<!--[\s\S]*?-->/g, "").replace(/<(script|style|svg|noscript|template)\b[\s\S]*?<\/\1>/gi, "");

/** The one address printed in a coach's own row, or null if there's none, or more than one to choose from. */
export function emailIn(html) {
  const found = new Set();
  for (const m of html.matchAll(/mailto:([^"'?>\s]+)/gi)) found.add(decodeURIComponent(decode(m[1])).trim().toLowerCase());
  if (!found.size) for (const m of text(html).matchAll(/[\w.+'-]+@[\w-]+(?:\.[\w-]+)+/g)) found.add(m[0].toLowerCase());
  const good = [...found].filter((e) => /^[\w.+'-]+@[\w-]+(\.[\w-]+)*\.(edu|org|com|net|us|gov)$/.test(e) && !FREE_MAIL.test(e));
  return good.length === 1 ? good[0] : null;
}

const NAME = /^(?:(?:dr|mr|mrs|ms|coach)\.? )?[A-ZÀ-Þ][\p{L}'.-]*(?: (?:"[^"]+"|\([^)]+\)|[\p{L}'.,-]+)){1,4}$/u;
const nameOf = (s) => {
  const n = s.replace(/\s*['’]\d{2}\b.*$/, "").replace(/\s*\(?\b(?:class of )?(?:19|20)\d{2}\)?$/i, "").replace(/^coach /i, "").replace(/,$/, "").trim();
  return n.length < 50 && NAME.test(n) && !/\b(coach|vacant|tba|tbd|staff|open|position|basketball|director|assistant|view|bio|email|phone|department|university|college|office|athletics?)\b/i.test(n) ? n : null;
};
const TITLE = /\bcoach(es)?\b|recruit|\bbasketball operations\b/i;
const OTHER_JOB = /strength|conditioning|athletic train|graduate (assistant|manager)|student|video|equipment|sports? (information|performance)|manager|volunteer|emerit|nutrition|academic|director of (operations|basketball operations|player)|cheer|dance/i;
const OTHER_SPORT = /baseball|softball|football|soccer|volleyball|lacrosse|tennis|golf|track|cross country|swim|wrestl|hockey|row(ing)?\b|bowling|gymnast|esports|rugby|triathlon|water polo|fencing|rifle|ski|diving|beach|equestrian|cheer|dance|squash|sailing/i;

// Titles can hold two jobs, such as "Head Coach / Assistant Athletic Director", so each part is read on its own.
const isHead = (t) => t.split(/[\/,&;|]/).some((x) => /\bhead\b/i.test(x) && /coach|basketball/i.test(x) && !/associate|assistant|asst|\bto\b/i.test(x));
const mine = (squad) => (squad === "women" ? /\bwomen'?s\b.*basketball|basketball.*\bwomen'?s\b|\bwbb\b/i : /(?<!wo)\bmen'?s\b.*basketball|basketball.*(?<!wo)\bmen'?s\b|\bmbb\b/i);

/**
 * Every coach the page lists, as { name, title, email }. A team page lists one staff. On a whole-department
 * directory (`all`), a row counts only under this team's heading or with the team in its title.
 */
export function readStaff(html, squad, all = false) {
  const page = clean(html), staff = [], want = mine(squad), other = mine(squad === "women" ? "men" : "women");
  const add = (name, title, email) => {
    if (!name || !title || title.length > 140 || !TITLE.test(title) || OTHER_JOB.test(title)) return;
    if (!all && (OTHER_SPORT.test(title) || (other.test(title) && !want.test(title)))) return;
    const had = staff.find((s) => s.name === name);
    if (!had) staff.push({ name, title, email }); else had.email ??= email;
  };
  let under = "";
  for (const [, row] of page.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const cells = [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => m[1]);
    const words = cells.map(text), full = words.filter(Boolean);
    if (full.length === 1 && !/mailto:/i.test(row)) { under = full[0]; continue; }
    const at = words.findIndex((w) => nameOf(w));
    if (at < 0) continue;
    const title = words.find((w, i) => i !== at && w.length < 140 && TITLE.test(w) && !w.includes("@")) ?? "";
    if (all && !want.test(title) && !(want.test(under) && !OTHER_SPORT.test(title))) continue;
    add(nameOf(words[at]), title, emailIn(row));
  }
  // Newer sites draw cards instead of a table. Each card starts at the link to that coach's bio.
  if (!staff.length && !all) {
    const bios = [...page.matchAll(/<a\b[^>]*href=["'][^"']*\/(?:coaches|bios?|staff)\/[^"']+["'][^>]*>([\s\S]*?)<\/a>/gi)].map((m) => ({ at: m.index, end: m.index + m[0].length, name: nameOf(text(m[1])) })).filter((b) => b.name);
    const first = bios.filter((b, i) => bios.findIndex((x) => x.name === b.name) === i);
    // The last card has nothing after it to end at, so it's held to the size of the others. Otherwise it could pick up an address from the footer.
    const gaps = first.slice(1).map((b, i) => b.at - first[i].end), most = Math.min(4000, gaps.length ? Math.max(...gaps) : 1500);
    first.forEach((b, i) => {
      const card = page.slice(b.end, Math.min(first[i + 1]?.at ?? Infinity, b.end + most));
      const line = card.split(/<\/(?:p|div|span|li|h\d|dd|dt|strong|em)>|<br\s*\/?>/i).map(text).find((l) => l && l.length < 120 && TITLE.test(l));
      add(b.name, line ?? "", emailIn(card));
    });
  }
  return staff;
}

/** Published addresses by name, for a team page that lists its coaches without them. */
export function addresses(html) {
  const found = new Map();
  for (const [, row] of clean(html).matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)) {
    const name = [...row.matchAll(/<t[hd]\b[^>]*>([\s\S]*?)<\/t[hd]>/gi)].map((m) => nameOf(text(m[1]))).find(Boolean), email = emailIn(row);
    if (name && email) found.set(name, email);
  }
  return found;
}

/** The head coach, and whoever handles recruiting: the person with recruiting in their title, then the associate head coach, then an assistant. */
export function pickCoaches(staff) {
  const head = staff.find((s) => isHead(s.title)) ?? null;
  const rank = (s) => (/recruit/i.test(s.title) ? 0 : /associate/i.test(s.title) ? 1 : /special assistant/i.test(s.title) ? 3 : /assistant|asst/i.test(s.title) ? 2 : 9);
  const rest = staff.filter((s) => s !== head && rank(s) < 9);
  // Someone reachable comes before someone with no published address.
  const recruiting = rest.sort((a, b) => !a.email - !b.email || rank(a) - rank(b))[0] ?? null;
  return { head, recruiting };
}

const NOT_RECRUITS = /alumni|donat|camp\b|camps|ticket|parent/i;
const FORM_HOST = /armssoftware|jumpforward|frontrush|sb_output\.aspx|questionnaire|recruit-?me|teamworksapp|scoutforms?/i;
/** Many sites keep the team's menu as data in the page. It says which sport it belongs to, so its recruiting link is certain. */
function menuForm(html, base, squad) {
  const found = [];
  for (const m of html.matchAll(/var obj = (\{.*?\});?\s*\n/g)) {
    let menu; try { menu = JSON.parse(m[1]); } catch { continue; }
    if (menu.name !== "sports-nav" || !mine(squad).test(text(menu.extra?.sport?.title ?? ""))) continue;
    const walk = (x) => {
      if (!x || typeof x !== "object") return;
      if (typeof x.title === "string" && typeof x.url === "string" && x.url && !NOT_RECRUITS.test(x.title + x.url)) {
        const form = FORM_HOST.test(x.url), named = /questionnaire|recruit(ing|ment)? (form|info)|recruit me/i.test(x.title);
        if (named || (form && /recruit|prospect/i.test(x.title))) try { found.push({ url: new URL(decode(x.url), base).href, rank: form ? 0 : 1 }); } catch { /* not an address */ }
      }
      Object.values(x).forEach(walk);
    };
    walk(menu.data);
  }
  return found.filter((f) => /^https?:/.test(f.url)).sort((a, b) => a.rank - b.rank)[0]?.url ?? null;
}

/** The team's own recruiting form, if the page links to one. A form that belongs to another sport, or can't be told apart, is ignored. */
export function questionnaire(html, base, squad) {
  const menu = menuForm(html, base, squad);
  if (menu) return menu;
  const page = clean(html), want = mine(squad), slug = squad === "women" ? /womens-basketball|wbkb|wbball|w-baskbl/i : /(?<!wo)mens-basketball|mbkb|mbball|m-baskbl/i;
  let sport = "";
  const found = [];
  for (const m of page.matchAll(/<a\b([^>]*?)href\s*=\s*["']([^"']+)["']([^>]*)>([\s\S]*?)<\/a>/gi)) {
    let url; try { url = new URL(decode(m[2]), base); } catch { continue; }
    if (!/^https?:$/.test(url.protocol) || url.href.split("#")[0] === String(base).split("#")[0] || NOT_RECRUITS.test(text(m[4]) + url.href)) continue;
    const label = text(m[4]) || decode((m[1] + m[3]).match(/(?:aria-label|title)=["']([^"']+)/i)?.[1] ?? "");
    const words = `${label} ${url.pathname}${url.search}`.replace(/%20|[-_+/]/g, " ");
    const asks = /questionnaire|recruit(ing|ment)? (form|info(rmation)? form)|recruit me|prospective (student )?athlete (form|question)/i.test(label) || /questionnaire/i.test(url.href) || (FORM_HOST.test(url.href) && /recruit|prospect/i.test(label));
    if (asks) {
      const own = want.test(words) || slug.test(url.href), elsewhere = !own && (OTHER_SPORT.test(words) || mine(squad === "women" ? "men" : "women").test(words));
      if (!elsewhere) found.push({ url: url.href, rank: own ? 0 : slug.test(sport) ? 1 : 2 });
    }
    const s = url.pathname.match(/\/sports\/([a-z][\w-]*)/i)?.[1];
    if (s) sport = s;
  }
  const best = found.sort((a, b) => a.rank - b.rank)[0];
  if (!best) return null;
  // Several unlabeled forms means one per sport with no way to tell which is basketball's.
  return best.rank === 2 && new Set(found.map((f) => f.url)).size > 1 ? null : best.url;
}

/* ---------- Asking politely ---------- */

const next = new Map(), rules = new Map(), cookies = new Map();
class Refused extends Error {}
/** One company runs all the sites with /sports/mbkb addresses. When it starts turning visits away, the rest are left for another day. */
class Closed extends Refused {}
const shared = (url) => /\/sports\/[mw]bkb\b/.test(url);
let closed = 0;
/** One request at a time per site with a pause between, and a longer wait when a site is busy. */
async function get(url) {
  const host = new URL(url).host;
  for (let n = 1; ; n++) {
    const start = Math.max(Date.now(), next.get(host) ?? 0);
    next.set(host, start + (rules.get(new URL(url).origin)?.delay ?? PAUSE));
    await wait(start - Date.now());
    let why;
    try {
      const ask = () => fetch(url, { headers: { "user-agent": AGENT, accept: "text/html", ...(cookies.has(host) && { cookie: cookies.get(host) }) }, signal: AbortSignal.timeout(TIMEOUT), redirect: "follow" });
      let r = await ask();
      // Some sites show an announcement before the first page, then remember it was seen.
      if (r.ok && /\/splash\.aspx/i.test(r.url) && !cookies.has(host)) {
        cookies.set(host, r.headers.getSetCookie().map((c) => c.split(";")[0]).join("; "));
        await wait(PAUSE);
        r = await ask();
      }
      // An empty page with this header is a check for robots. It's a no, not something to solve.
      if (r.headers.has("x-amzn-waf-action") || (r.status === 202 && r.headers.get("content-length") === "0")) { if (shared(url)) closed++; throw new Closed("the site is turning away automated visits"); }
      if (r.ok) return { url: r.url, html: await r.text() };
      if ([401, 403, 451].includes(r.status)) throw new Refused(`the site refused (${r.status})`);
      if (r.status !== 429 && r.status < 500) return null;
      why = `status ${r.status}`;
      next.set(host, Date.now() + Math.min(60000, (Number(r.headers.get("retry-after")) || 5 * n) * 1000));
    } catch (e) {
      if (e instanceof Refused) throw e;
      why = e.name === "TimeoutError" ? "timed out" : e.cause?.code ?? e.message;
    }
    if (n >= TRIES) throw new Error(`${why} after ${TRIES} tries`);
    await wait(1000 * 2 ** n);
  }
}

export function parseRobots(txt) {
  const groups = []; let g = null, open = false;
  for (const l of txt.split(/\r?\n/)) {
    const m = l.replace(/#.*/, "").match(/^\s*(user-agent|allow|disallow|crawl-delay)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const k = m[1].toLowerCase();
    if (k === "user-agent") { if (!open) groups.push((g = { agents: [], paths: [], delay: 0 })); g.agents.push(m[2].toLowerCase()); open = true; continue; }
    open = false;
    if (!g) continue;
    if (k === "crawl-delay") g.delay = Number(m[2]) * 1000 || 0; else if (m[2]) g.paths.push([k === "allow", m[2]]);
  }
  const named = groups.filter((x) => x.agents.some((a) => a !== "*" && AGENT.toLowerCase().includes(a)));
  const use = named.length ? named : groups.filter((x) => x.agents.includes("*"));
  return { paths: use.flatMap((x) => x.paths), delay: Math.max(PAUSE, ...use.map((x) => x.delay)) };
}
export function permitted({ paths }, url) {
  const at = new URL(url).pathname + new URL(url).search;
  let best = [true, -1];
  for (const [ok, p] of paths) {
    const re = new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$"));
    if (re.test(at) && (p.length > best[1] || (p.length === best[1] && ok))) best = [ok, p.length];
  }
  return best[0];
}
async function visit(url) {
  if (closed >= 3 && shared(url)) throw new Closed("left for another day, since sites like it are turning visits away");
  const { origin } = new URL(url);
  if (!rules.has(origin)) {
    const r = await get(`${origin}/robots.txt`);
    rules.set(origin, parseRobots(r && !/<html/i.test(r.html) ? r.html : ""));
  }
  const rule = rules.get(origin);
  if (rule.delay > 30000) throw new Refused("robots.txt asks for very slow visits");
  if (!permitted(rule, url)) throw new Refused("robots.txt says not to read it");
  return get(url);
}

/* ---------- One program ---------- */

async function check(p) {
  const team = (p.team_url || new URL(`/sports/${p.squad === "women" ? "womens" : "mens"}-basketball`, p.athletics_url).href).replace(/\/(index)?$/, "");
  const want = mine(p.squad), short = /\/(mbkb|wbkb|m-baskbl|w-baskbl)$/.test(team);
  const other = new URL(`/sports/${p.squad === "women" ? "wbkb" : "mbkb"}/coaches/index`, team).href;
  let form = null;
  for (const url of new Set([`${team}/coaches${short ? "/index" : ""}`, ...(p.staff_url ? [p.staff_url] : [other])])) {
    const r = await visit(url);
    if (!r) continue;
    const all = url === p.staff_url, title = text(r.html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? "");
    // Sent to a front page, or to the other team's page: not this staff.
    if (!all && !want.test(title) && !/coaches/i.test(new URL(r.url).pathname)) continue;
    if (!all && mine(p.squad === "women" ? "men" : "women").test(title) && !want.test(title)) continue;
    if (!all) form = questionnaire(r.html, r.url, p.squad);
    const { head, recruiting } = pickCoaches(readStaff(r.html, p.squad, all));
    if (!all && (head || recruiting) && !head?.email && !recruiting?.email) {
      const link = p.staff_url ?? [...r.html.matchAll(/href=["']([^"']*(?:staff-directory|information\/directory\/index)[^"']*)["']/gi)].map((m) => new URL(decode(m[1]), r.url)).find((u) => u.host === new URL(r.url).host)?.href;
      const list = link && await visit(link).catch(() => null);
      if (list) { const known = addresses(list.html); for (const c of [head, recruiting]) if (c) c.email = known.get(c.name) ?? null; }
    }
    if (head || recruiting) return { head, recruiting, form, source: r.url };
  }
  return { head: null, recruiting: null, form, source: null };
}

async function main() {
  const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
  const opt = Object.fromEntries(process.argv.slice(2).map((a) => a.replace(/^--/, "").split("=")).map(([k, ...v]) => [k, v.join("=") || true]));
  process.env.TAPD_SCRIPT = "1";
  // The app's own code sets up the database, so this works before the app has ever been opened.
  const src = pathToFileURL(path.join(root, "src/lib/")).href;
  registerHooks({
    resolve(s, ctx, go) {
      if (s === "server-only") return { url: "data:text/javascript,", shortCircuit: true };
      return go(s.startsWith("./") && ctx.parentURL?.startsWith(src) && !/\.\w+$/.test(s) ? `${s}.ts` : s, ctx);
    },
  });
  const { all, run } = await import("../src/lib/db.ts");
  const where = ["athletics_url IS NOT NULL"], args = [];
  const only = (sql, v) => { where.push(sql); args.push(v); };
  if (opt.division) only("division=?", String(opt.division).toUpperCase());
  if (opt.state) only("state=?", String(opt.state).toUpperCase());
  if (opt.squad) only("squad=?", opt.squad);
  if (opt.school) only("name LIKE ?", `%${opt.school}%`);
  if (opt.ids) only("id IN (SELECT value FROM json_each(?))", JSON.stringify(String(opt.ids).split(",")));
  only("(last_checked_at IS NULL OR last_checked_at <= datetime('now', ?))", `-${Number(opt.stale ?? 30)} days`);
  // Never-checked programs first, taking turns between divisions so a short run covers all of them.
  const list = all(`SELECT * FROM (SELECT *, row_number() OVER (PARTITION BY division, squad ORDER BY last_checked_at IS NOT NULL, last_checked_at, team_url LIKE '%/sports/_bkb', name) turn FROM programs WHERE ${where.join(" AND ")})
    ORDER BY turn, division, squad LIMIT ?`, ...args, Number(opt.limit) || -1);
  if (!list.length) return console.log("Nothing to check. Every matching program was read recently (use --stale=0 to read them again).");

  console.log(`Reading ${list.length} programs, ${AT_ONCE} sites at a time.\n`);
  const count = { verified: 0, email: 0, form: 0, none: 0, failed: 0 }, began = Date.now();
  // One school's teams share a site, so they go in the same line.
  const sites = [...Map.groupBy(list, (p) => new URL(p.athletics_url).host).values()];
  let done = 0;
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, sites.length) }, async () => {
    for (let site; (site = sites.shift());) for (const p of site) {
      let line;
      try {
        const r = await check(p), to = r.recruiting?.email ? r.recruiting : r.head?.email ? r.head : null;
        if (r.source) {
          count.verified++; if (to) count.email++;
          line = `${r.head?.name ?? r.recruiting.name}${to ? `, ${to.name} <${to.email}>` : ", no email published"}`;
          // A page that was read replaces everything known about the staff, so someone who left doesn't linger.
          if (!opt.dry) run(`UPDATE programs SET head_coach_name=?, head_coach_title=?, head_coach_email=?, recruiting_coach_name=?, recruiting_coach_title=?, recruiting_coach_email=?,
            questionnaire_url=?, source_url=?, last_verified_at=datetime('now'), last_checked_at=datetime('now') WHERE id=?`,
          r.head?.name ?? null, r.head?.title ?? null, r.head?.email ?? null, r.recruiting?.name ?? null, r.recruiting?.title ?? null, r.recruiting?.email ?? null, r.form, r.source, p.id);
        } else {
          count.none++; line = "no staff list found";
          if (!opt.dry) run("UPDATE programs SET questionnaire_url=coalesce(?,questionnaire_url), last_checked_at=datetime('now') WHERE id=?", r.form, p.id);
        }
        if (r.form) { count.form++; line += ", has a questionnaire"; }
      } catch (e) {
        count.failed++; line = `skipped: ${e.message}`;
        // A plain refusal is an answer. A timeout or a busy day isn't, so those programs are tried again next run.
        if (e instanceof Refused && !(e instanceof Closed) && !opt.dry) run("UPDATE programs SET last_checked_at=datetime('now') WHERE id=?", p.id);
      }
      console.log(`${String(++done).padStart(4)}/${list.length}  ${p.division} ${p.squad}  ${p.name}: ${line}`);
    }
  }));
  console.log(`\nDone in ${Math.round((Date.now() - began) / 1000)}s. ${count.verified} staffs verified, ${count.email} with a published email, ${count.form} questionnaires, ${count.none} without a staff list, ${count.failed} skipped.`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) await main();
