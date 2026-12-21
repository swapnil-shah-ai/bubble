import { webkit, chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
import fs from "fs";
const eng = process.env.E === "c" ? chromium : webkit, U = (process.env.U || "http://localhost:8770/") + "?t=1&llm=test";
const chains = JSON.parse(fs.readFileSync(process.argv[2])); const res = [];
const llm = async (p) => { const msgs = [...p.messages, {role: "assistant", content: p.assistantPrefix || ""}];
  const r = await fetch("http://localhost:8091/v1/chat/completions", {method: "POST", headers: {"content-type": "application/json"}, body: JSON.stringify({messages: msgs, max_tokens: p.maxTokens || 160, temperature: 0, chat_template_kwargs: {enable_thinking: false}})});
  const j = await r.json(); return j.choices?.[0]?.message?.content || ""; };
const b = await eng.launch();
for (const chain of chains) { const p = await b.newPage({viewport: {width: 390, height: 844}}); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.exposeFunction("__llm", llm);
  await p.goto(U); await p.waitForSelector("#in"); await p.waitForFunction(() => window.__bubble?.L);
  await p.evaluate(() => window.__bubble.L._useEngine({generate: async (params, cb) => cb({token: await window.__llm(params)})}));
  for (const q of chain) { const n0 = await p.$$eval("#out > *", x => x.length);
    await p.fill("#in", q); await p.keyboard.press("Enter"); let t = "", t0 = Date.now();
    for (let i = 0; i < 240; i++) { await p.waitForTimeout(1000); const busy = await p.evaluate(() => window.__busy || 0);
      t = await p.evaluate(n => [...document.querySelectorAll("#out > *")].slice(n).map(e => e.innerText).join(" ¦ "), n0);
      if (!busy && i > 3 && !/Understanding…|Asking|Checking|Thinking on this device|one moment/.test(t.slice(-300))) break; }
    res.push({chain: chain[0], q, out: t.replace(/\s+/g, " ").slice(0, 700), s: Math.round((Date.now() - t0) / 1000), errs: [...errs]});
    console.log(">>", q, `(${res.at(-1).s}s)`, "\n  ", res.at(-1).out.slice(q.length + 3, 300), errs.length ? "ERR " + errs : ""); }
  await p.close(); }
await b.close(); fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1));
