import {MCP} from "/home/claude/bubble/web/bubble.js"; import * as FD from "/home/claude/bubble/web/finder.js"; import * as B from "/home/claude/bubble/web/bridge.js"; import fs from "fs";
B.setMap(JSON.parse(fs.readFileSync("/home/claude/bubble/web/fieldmap.json")));
const L = JSON.parse(fs.readFileSync("/home/claude/bubble/web/finder.json")); const RELAY = "https://bubble-relay.connectswapnil.workers.dev/";
const exampleOf = t => { const d = (t.description || "") + " " + JSON.stringify(t.inputSchema || {}); const m = d.match(/e\.g\.?\s*[\\"'(]*([A-Za-z][\w\s,'-]{2,40}?)[\\"')]/); return m ? m[1] : null; };
const within = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("timeout")), ms))]);
async function one(x) {
  const o = {n: x.n, u: x.u};
  try { const m = new MCP({u: x.u, p: !!x.p}, RELAY); m.auth = null; await within(m.init(), 15000); const tools = await within(m.tools(), 15000);
    const reads = FD.rankTools(tools, x.d).filter(t => FD.kind(t) === "read" && !/^(about|get_?info|health|ping|capabilities|list_categories|about_dataset)/i.test(t.name));
    const t = reads.find(t => FD.startable ? true : true) || reads[0]; if (!t) { o.r = "no-read-tool"; return o; }
    const ex = exampleOf(t); const q = (ex ? ex + " " : "") + (/india|indian|mumbai|delhi/i.test(x.d) ? "Mumbai" : "");
    const args = await B.fill(t, new URL(x.u).host, {q: q || x.n, form: {item: ex || "", place: "Mumbai", city: "Mumbai"}});
    const missing = B.fieldsOf(t.inputSchema).filter(f => f.req && args[f.k] == null).map(f => f.k);
    if (missing.length) { o.r = "missing:" + missing.join(","); o.t = t.name; return o; }
    const raw = await within(m.call(t.name, args), 25000); o.t = t.name;
    if (/^ERROR:/.test(raw)) { o.r = "error:" + raw.slice(7, 110); return o; }
    const sh = FD.shape(raw); o.r = sh.items.length ? "cards:" + sh.items.length : (sh.text || "").trim().length > 40 ? "text" : "empty";
    o.notes = !!FD.notesOf(raw); o.act = tools.filter(t => FD.kind(t) === "act").map(t => t.name).slice(0, 3);
  } catch (e) { o.r = "fail:" + e.message.slice(0, 60); }
  return o;
}
const out = []; const Q = [...L]; const W = 12;
await Promise.all(Array.from({length: W}, async () => { while (Q.length) { const x = Q.shift(); out.push(await one(x)); } }));
fs.writeFileSync("/tmp/allgen.json", JSON.stringify(out, null, 1));
const c = {}; for (const o of out) { const k = o.r.split(":")[0]; c[k] = (c[k] || 0) + 1; } console.log("agents", out.length, c);
