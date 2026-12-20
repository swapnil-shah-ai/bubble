import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch(); const p = await b.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8770/?t=1'); await p.waitForSelector('#in'); await p.waitForTimeout(1500);
for (const q of ["white sneakers under 8000", "flights mumbai to dubai next friday"]) {
  const before = await p.$$eval('#out > *', e => e.length);
  await p.fill('#in', q); await p.press('#in', 'Enter'); await p.waitForTimeout(500); await p.waitForFunction(() => window.__busy === 0, null, {timeout: 120000}).catch(()=>{}); await p.waitForTimeout(9000);
  const t = await p.$$eval('#out > *', (e, b) => e.slice(b).map(x => x.innerText).join("\n"), before); console.log("=== ", q, "\n", t.slice(0, 2200));
  console.log("links:", await p.$$eval('#out a', as => as.slice(-4).map(a => a.innerText + " -> " + a.href.slice(0, 90))));
}
console.log("errors", errs); await b.close();
