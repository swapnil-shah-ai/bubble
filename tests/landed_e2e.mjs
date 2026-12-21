import { webkit, chromium } from "/opt/npm-tools/node_modules/playwright/index.mjs";
const b = await (process.env.E==="c"?chromium:webkit).launch(); const p = await b.newPage({viewport:{width:390,height:844}}); p.on("pageerror", e=>console.log("PE",e.message));
await p.goto("http://localhost:8770/?t=1"); await p.waitForSelector("#in");
for (const q of ["white sneakers under 15000", "final price of 2 to 411001", "deliver to 12345", "nike running shoes"]) { await p.fill("#in", q); await p.keyboard.press("Enter"); await p.waitForTimeout(22000); }
const t = await p.evaluate(() => document.querySelector("#out").innerText); 
for (const k of ["Delivered to 411001", "411001"]) console.log(k, t.includes(k)); console.log(t.slice(t.indexOf("> final price"), t.indexOf("> final price")+400)); console.log("----", t.slice(t.indexOf("> deliver to"), t.indexOf("> deliver to")+200)); await b.close();
