import { chromium } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const b = await chromium.launch(); const p = await b.newPage(); const errs=[]; p.on('pageerror', e => errs.push(e.message));
await p.goto('http://localhost:8770/?t=1'); await p.waitForSelector('#in'); await p.waitForTimeout(1500);
await p.fill('#in', 'biryani near malad'); await p.press('#in', 'Enter'); await p.waitForTimeout(500); await p.waitForFunction(() => window.__busy === 0, null, {timeout: 120000}).catch(()=>{}); await p.waitForTimeout(2500);
console.log((await p.innerText('#out')).split("> biryani")[1].slice(0,900)); 
const btn = p.locator('button', {hasText: 'Connect Zomato'}); console.log("connect button:", await btn.count());
if (await btn.count()) { const [nav] = await Promise.all([p.waitForURL(/zomato/, {timeout: 20000}).then(()=>p.url()).catch(e=>"no nav: "+e.message.slice(0,60)), btn.first().click()]); console.log("went to:", String(nav).slice(0,120)); console.log("title:", await p.title()); }
console.log("errors", errs); await b.close();
