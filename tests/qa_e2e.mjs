import { webkit, chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
import fs from "fs";
const eng = process.env.E === "c" ? chromium : webkit, U = process.env.U || "http://localhost:8770/?t=1";
const chains = JSON.parse(fs.readFileSync(process.argv[2])); const res = [];
const b = await eng.launch();
for (const chain of chains) { const p = await b.newPage({viewport:{width:390,height:844}}); const errs = []; p.on("pageerror", e => errs.push(e.message));
  await p.goto(U); await p.waitForSelector("#in");
  for (const q of chain) { const n0 = await p.$$eval("#out > *", x => x.length);
    await p.fill("#in", q); await p.keyboard.press("Enter"); let t = "";
    for (let i = 0; i < 70; i++) { await p.waitForTimeout(700); const busy = await p.evaluate(() => window.__busy || 0);
      t = await p.evaluate(n => [...document.querySelectorAll("#out > *")].slice(n).map(e => e.innerText).join(" ¦ "), n0); if (!busy && i > 2 && !/Understanding…|Asking|Checking|one moment/.test(t)) break; }
    res.push({chain: chain[0], q, out: t.replace(/\s+/g, " ").slice(0, 600), errs: [...errs]}); }
  await p.close(); }
await b.close(); fs.writeFileSync(process.argv[3], JSON.stringify(res, null, 1)); console.log("done", res.length);
