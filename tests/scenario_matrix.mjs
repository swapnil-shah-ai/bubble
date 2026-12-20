// Scenario matrix: every line is [message, test on the reply text]. Run on chromium and webkit, with and without the intelligence (stand-in engine).
import { chromium, webkit, devices } from '/opt/npm-tools/node_modules/playwright/index.mjs';
const [eng, mode] = [process.argv[2], process.argv[3]];
const BAD = /couldn't tell|something went wrong|undefined|\[object|null ₹|receipt|GST/i, NAN = /\bNaN\b|₹NaN/;   // NaN is case-sensitive: "Anand" is a name, not a broken number
const S = {
 trains: [["trains mumbai to ahmedabad tomorrow", t => /Trains Mumbai/.test(t)], ["sabse sasta", t => /Cheapest/.test(t)], ["fastest?", t => /Fastest|fastest first/.test(t)],
  ["just give me CC and 3A", t => /CC or 3A class/.test(t) && /3A ₹/.test(t)], ["only AC ones", t => /"ac"/.test(t)], ["only tatkal option for cheapeat", t => /Tatkal, cheapest first/.test(t) && /Tatkal ₹/.test(t)],
  ["sleeper class only", t => /SL ₹/.test(t)], ["kis mein seat hai", t => /Seats available|seats available|No confirmed/i.test(t)], ["compare 1 and 3", t => /1\.|3\./.test(t)],
  ["RAC kya hota hai", t => /RAC/.test(t)], ["under 500", t => /under ₹500/.test(t) || /None of/.test(t)], ["morning wali", t => /morning/i.test(t) || /None of/.test(t)], ["book 2", t => /This one|opens|on screen/i.test(t)]],
 flights: [["flights mumbai to goa tomorrow", t => /Flights Mumbai/.test(t)], ["non-stop only", t => /non-stop/.test(t)], ["cheapest non stop", t => /₹/.test(t)], ["under 6000", t => /under ₹6,000|None of/.test(t)]],
 flats: [["2 bhk on rent in andheri west under 70k", t => /BHK|bhk|flat|rent/i.test(t)], ["under 40k", t => /under ₹40,000|None of/.test(t)]],
 shop: [["best price for sony wh-1000xm5", t => /₹/.test(t)], ["under 25000", t => /under ₹25,000|None of/.test(t)]],
 edge: [["asdkjh qwe", t => true], ["", t => true], ["trains bombay to ahmdabad kal", t => /Trains|train/i.test(t)], ["x".repeat(400), t => true], ["what can you do", t => /Live today|Ask for/.test(t)]]};
const LLM = {"which one is most comfortable for my mother": 'pick","by":"price","order":"highest","where":[{"field":"class","op":"eq","value":"AC"}]}', "what's the refund policy?": 'ask_agent","question":"What is the refund policy?"}', "same for sunday": 'new_search","query":"trains Mumbai to Ahmedabad sunday"}', "and from pune?": 'new_search","query":"trains Pune to Ahmedabad tomorrow"}', "is there wifi": 'answer","text":"Costs 99999"}', "kuch acha batao": 'garbage not json'};
if (mode === "llm") S.trains.push(...Object.keys(LLM).map(q => [q, t => !BAD.test(t) && !NAN.test(t)]));
const b = await (eng === 'webkit' ? webkit : chromium).launch(); const ctx = await b.newContext(eng === 'webkit' ? (({defaultBrowserType, ...d}) => d)(devices['iPhone 13']) : {});
const p = await ctx.newPage(); const errs = []; p.on('pageerror', e => errs.push(e.message.slice(0, 150)));
await p.goto(process.env.U || 'http://localhost:8770/'); await p.waitForSelector('.chip');
if (mode === "llm") await p.evaluate(R => window.__bubble.L._useEngine({generate: async (params, cb) => { const q = params.messages[1].content.split("User's new message: ")[1]; cb({token: R[q] || 'clarify","text":"Say that another way?"}'}); }}), LLM);
let pass = 0, n = 0; const fails = [];
for (const [group, cases] of Object.entries(S)) for (const [q, ok] of cases) {
  const before = await p.$$eval('#out > *', e => e.length); await p.fill('#in', q); await p.press('#in', 'Enter'); await p.waitForTimeout(300);
  await p.waitForFunction(() => window.__busy === 0, null, {timeout: 120000}).catch(() => {}); await p.waitForTimeout(900);
  const t = (await p.$$eval('#out > *', (e, b) => e.slice(b).map(x => x.innerText).join(" | "), before)).replace(/\s+/g, ' ');
  n++; const good = ok(t) && !BAD.test(t.replace(/receipt/i, "")) && !NAN.test(t) || q === "";
  if (good) pass++; else fails.push(`[${group}] "${q.slice(0, 40)}" -> ${t.slice(0, 220)}`);
}
console.log(`${eng} ${mode}: ${pass}/${n} passed`); fails.forEach(f => console.log("  FAIL " + f)); if (errs.length) console.log("  page errors:", errs.slice(0, 5)); await b.close();
