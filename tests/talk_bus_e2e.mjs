import { chromium, webkit, devices } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const eng = process.argv[2] || "chromium";
const b = await (eng === 'webkit' ? webkit : chromium).launch(); const ctx = await b.newContext(eng === 'webkit' ? (({defaultBrowserType, ...d}) => d)(devices['iPhone 13']) : {});
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
await p.goto('http://localhost:8770/?t=1'); await p.waitForSelector('#in'); await p.waitForTimeout(1500);
const send = async q => { const before = await p.$$eval('#out > *', e => e.length); await p.fill('#in', q); await p.press('#in', 'Enter'); await p.waitForTimeout(400); await p.waitForFunction(() => window.__busy === 0, null, {timeout: 120000}).catch(()=>{}); await p.waitForTimeout(6000);
  return (await p.$$eval('#out > *', (e, b) => e.slice(b).map(x => x.innerText).join("\n"), before)); };
const F = () => p.locator('.fform').last();
let t = await send("bus from pune to goa on 10 jan"); console.log("1>", t.split("\n").slice(1, 4).join(" | "));
t = await send("VRL wala"); console.log("2> VRL wala ->", t.replace(/\n+/g, " | ").slice(0, 400));
t = await send("seat L5, board at swargate, drop at panjim"); console.log("3> words ->", t.replace(/\n+/g, " | ").slice(0, 300));
t = (await p.innerText('#out')).split("Your trip").pop() || ""; console.log("4> quote:", t.replace(/\n+/g, " | ").slice(0, 260));
t = await send("Asha Shah 34 female, mobile 98200 12345, asha@example.com"); console.log("5> details ->", t.replace(/\n+/g, " | ").slice(0, 200));
console.log("   form values:", await F().locator("input,select").evaluateAll(es => es.filter(e => e.value && e.dataset.k).map(e => e.dataset.k + "=" + e.value)));
if (await F().count()) { await F().locator('button', {hasText: 'Review'}).click().catch(()=>{}); await p.waitForTimeout(1200); console.log("6> review:", (await F().innerText()).split("AbhiBus will:")[1]?.replace(/\n+/g, " | ").slice(0, 500)); }
console.log("errors", errs); await b.close();
