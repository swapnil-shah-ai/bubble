import { chromium, webkit, devices } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const eng = process.argv[2] || "chromium";
const b = await (eng === 'webkit' ? webkit : chromium).launch(); const ctx = await b.newContext(eng === 'webkit' ? (({defaultBrowserType, ...d}) => d)(devices['iPhone 13']) : {});
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 200)));
const net = []; p.on('request', r => { const u = r.url(); if (!u.startsWith('http://localhost')) net.push(new URL(u).host); });
await p.goto('http://localhost:8770/?t=1'); await p.waitForSelector('#in'); await p.waitForTimeout(1500);
const send = async q => { await p.fill('#in', q); await p.press('#in', 'Enter'); await p.waitForTimeout(400); await p.waitForFunction(() => window.__busy === 0, null, {timeout: 120000}).catch(()=>{}); await p.waitForTimeout(1500); };
const txt = async () => (await p.innerText('#out')).replace(/\s+\n/g, "\n");
await send("bus from pune to goa on 10 jan");
let t = await txt(); console.log("STEP1:\n", t.slice(-900));
const picks = await p.$$('#out button:has-text("Pick")'); console.log("Pick buttons:", picks.length);
if (!picks.length) { console.log("errors", errs); await b.close(); process.exit(1); }
await picks[1].click(); await p.waitForTimeout(800);
const F = () => p.locator('.fform').last();
await p.waitForTimeout(6000);
t = await txt(); console.log("STEP2 tail:\n", t.slice(-1200));
console.log("Next buttons:", await p.$$eval('#out button', bs => bs.map(x => x.innerText).slice(-6)));
const q = p.locator('#out button', {hasText: 'quote'}).last(); if (await q.count()) { await q.click(); await p.waitForTimeout(800);
  console.log("QUOTE FORM:", (await F().innerText()).slice(0,900));
  const sels = F().locator('select'); console.log("selects:", await sels.count());
  for (let i = 0; i < await sels.count(); i++) { const opts = await sels.nth(i).locator('option').allInnerTexts(); console.log(" select", i, opts.length, opts.slice(0,3)); await sels.nth(i).selectOption({index: Math.min(2, opts.length-1)}); }
  const seatIn = F().locator('input[data-k=seats]').first(); const seatTxt = (t.match(/\b([LU]\d{1,2})\b/)||[])[1] || "L5"; await seatIn.fill(seatTxt);
  await F().locator('button', {hasText: 'Run'}).click(); await p.waitForTimeout(7000);
  t = await txt(); console.log("QUOTE RESULT:\n", t.slice(-900));
  console.log("Next after quote:", await p.$$eval('#out button', bs => bs.map(x => x.innerText).slice(-5)));
  const bk = p.locator('#out button', {hasText: /create booking|book/i}).last(); if (await bk.count()) { await bk.click(); await p.waitForTimeout(800); console.log("BOOKING FORM:", (await F().innerText()).slice(0,1200)); console.log("prefilled:", await F().locator("input,select").evaluateAll(es => es.filter(e=>e.value).map(e => e.dataset.k+"="+e.value)));
  await p.screenshot({path:"/tmp/booking_form.png", fullPage:false});
    const f = F(); await f.locator('input[data-k="passengers.0.name"]').fill("Test Traveller"); await f.locator('input[data-k="passengers.0.age"]').fill("34");
    await f.locator('select[data-k="passengers.0.gender"]').selectOption("female"); await f.locator('input[data-k=mobile]').fill("9800000000"); await f.locator('input[data-k=email]').fill("test@example.com");
    await f.locator('button', {hasText: 'Review'}).click(); await p.waitForTimeout(1500);
    console.log("REVIEW SCREEN:\n", (await f.innerText()).slice(-700)); console.log("buttons:", await f.locator('button').allInnerTexts()); await p.screenshot({path:"/tmp/review.png"}); }
}
await p.screenshot({path: `/tmp/bus_${eng}.png`, fullPage: false});
console.log("hosts contacted:", [...new Set(net)]); console.log("page errors:", errs); await b.close();
