import {MCP} from "/home/claude/bubble/web/bubble.js"; import * as FD from "/home/claude/bubble/web/finder.js"; import * as B from "/home/claude/bubble/web/bridge.js"; import fs from "fs";
B.setMap(JSON.parse(fs.readFileSync("/home/claude/bubble/web/fieldmap.json")));
const L = JSON.parse(fs.readFileSync("/home/claude/bubble/web/finder.json")); const RELAY = "https://bubble-relay.connectswapnil.workers.dev/";
const prev = JSON.parse(fs.readFileSync("/tmp/allgen.json")); const urls = new Set(prev.filter(x => x.act?.length && /^(cards|text)/.test(x.r)).map(x => x.u));
const within = (p, ms) => Promise.race([p, new Promise((_, r) => setTimeout(() => r(new Error("timeout")), ms))]);
const out = [];
for (const x of L.filter(z => urls.has(z.u))) { const o = {n: x.n};
  try { const m = new MCP({u: x.u, p: !!x.p}, RELAY); m.auth = null; await within(m.init(), 15000); const tools = await within(m.tools(), 15000);
    const acts = tools.filter(t => FD.kind(t) === "act"); const reads = FD.rankTools(tools, x.d).filter(t => FD.kind(t) === "read" && B.startable(t));
    const p0 = prev.find(z => z.u === x.u); const t = tools.find(z => z.name === p0.t) || reads[0];
    const args = await B.fill(t, new URL(x.u).host, {q: "Mumbai", form: {place: "Mumbai", city: "Mumbai"}});
    const raw = await within(m.call(t.name, args), 25000); const items = FD.shapeAll(raw); let json; try { json = JSON.parse(raw); } catch { json = FD.notesOf(raw)?.refs || raw; }
    const viaItem = items[0]?.raw ? B.nextTools(tools, json, items[0].raw).filter(n => FD.kind(n) === "act") : [];
    const direct = acts.filter(a => B.startable(a));   // an action that needs no earlier ID (enquiry, callback, request)
    o.acts = acts.map(a => a.name).join(","); o.chain = viaItem.length ? "pick→" + viaItem[0].name : direct.length ? "form→" + direct[0].name : "none";
    const at = viaItem[0] || direct[0]; if (at) { const f = B.fieldsOf(at.inputSchema); o.form = f.filter(z => z.req).map(z => z.k).join(","); }
  } catch (e) { o.chain = "err " + e.message.slice(0, 40); }
  out.push(o); console.log(o.n.slice(0,24).padEnd(24), String(o.chain).padEnd(34), "| needs:", (o.form||"").slice(0,70)); }
fs.writeFileSync("/tmp/actchain.json", JSON.stringify(out, null, 1));
console.log("reach an action:", out.filter(o => /→/.test(o.chain)).length, "of", out.length);
