import fs from "fs"; import * as P from "/home/claude/bubble/web/plan.js"; import * as IN from "/home/claude/bubble/web/india.js"; import * as S from "/home/claude/bubble/web/scope.js";
const pool = {items: [{text: "Vande Bharat Express · 15:45→21:15 · 5h 30m · CC: WL 82", price: "₹1,385"}, {text: "JAM Humsafar · 00:25→07:45 · SL: WL 46", price: "₹360"}]};
globalThis.poolText = () => pool.items.map(i => i.text + " " + i.price).join(" ");
eval(fs.readFileSync("/tmp/critic.js", "utf8").replace("function critic", "globalThis.critic = function"));
const set = JSON.parse(fs.readFileSync(process.argv[2])), out = [];
const ask = async (u) => { const r = await fetch("http://localhost:8091/v1/chat/completions", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({messages: [{role: "system", content: P.SYS1}, {role: "user", content: u}, {role: "assistant", content: P.PRE1}], max_tokens: 160, temperature: 0, chat_template_kwargs: {enable_thinking: false}})}); const c = (await r.json()).choices?.[0]?.message?.content || ""; return c.trim().startsWith("{") ? c : P.PRE1 + c; };
const map = {new: "new", followup: "followup", decide: "decide", comfort: "followup", outside: "chat", small: "chat", impossible: "refuse", refuse: "refuse", unsure: "followup"};
for (const [q, hp, want] of set) { const hasPool = !!hp; const ctx = {onScreen: hasPool ? "Trains Mumbai → Ahmedabad: 1. Vande Bharat Express ₹1,385 CC; 2. JAM Humsafar ₹360 SL" : "", places: IN.findPlaces(q).places.map(x => x.name)};
  let u = P.check1(await ask(P.user1(q, ctx)), q, {hasPool}); const h = critic(u, q, hasPool); if (h) { const u2 = P.check1(await ask(P.user1(q, ctx) + "\nCheck: " + h), q, {hasPool}); if (u2) u = u2; }
  const ok = want === "*" ? !!u : u && want.split("|").map(k => map[k] || k).some(k => k === u.kind);
  out.push({q, ok}); console.log(ok ? "ok " : "BAD", hasPool ? "pool" : "    ", q.padEnd(40), want.padEnd(16), u?.kind, u?.need, h ? "(retried)" : ""); }
console.log("PASS", out.filter(x => x.ok).length, "/", out.length);
