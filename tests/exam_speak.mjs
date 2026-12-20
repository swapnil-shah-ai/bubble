import * as S from "/home/claude/bubble/web/speak.js"; import {parse} from "/home/claude/bubble/web/harness.js";
const pax = {k: "passengers", ty: "array", sub: [{k: "name", ty: "string"}, {k: "age", ty: "number"}, {k: "gender", ty: "string", en: ["male", "female"]}]};
const fields = [pax, {k: "mobile", ty: "string"}, {k: "email", ty: "string"}];
const CASES = [
 ["me and my wife, I'm Rahul 40, she's Neha 37, number 9820012345", {passengers: [["Rahul", 40, "male"], ["Neha", 37, "female"]], mobile: "9820012345"}],
 ["book for my mother Kamla who is 62", {passengers: [["Kamla", 62, "female"]]}],
 ["2 tickets: Vikas (35) and his son Arjun, 9 years", {passengers: [["Vikas", 35, "male"], ["Arjun", 9, "male"]]}],
 ["main Sunil hoon, umar 45, mera number 9876543210", {passengers: [["Sunil", 45, "male"]], mobile: "9876543210"}],
 ["passenger: Priya Nair, female, age 29, priya.nair@gmail.com", {passengers: [["Priya Nair", 29, "female"]], email: "priya.nair@gmail.com"}],
 ["just me, Imran, 31", {passengers: [["Imran", 31, null]]}],
 ["tickets for grandpa Ramesh aged 71 and grandma Sita aged 68", {passengers: [["Ramesh", 71, "male"], ["Sita", 68, "female"]]}],
 ["use my email anita@yahoo.in and phone 9123456780", {email: "anita@yahoo.in", mobile: "9123456780"}],
 ["kuch bhi", {}],
 ["book it for whoever, doesn't matter", {}],
];
async function llm(system, user, prefix) {
  const tp = await (await fetch("http://localhost:8091/apply-template", {method: "POST", body: JSON.stringify({messages: [{role: "system", content: system}, {role: "user", content: user}]})})).json();
  const r = await (await fetch("http://localhost:8091/completion", {method: "POST", body: JSON.stringify({prompt: tp.prompt + prefix, n_predict: 160, temperature: 0, top_k: 1})})).json();
  return prefix + r.content;
}
let good = 0, wrong = 0, t0 = Date.now();
for (const [said, want] of CASES) {
  const code = S.fillFromWords(fields, said); const pr = S.llmPrompt(fields, said);
  const L = S.checkLLM(fields, parse(await llm(pr.system, pr.user, pr.prefix)), said); const got = {...code}; for (const [k, x] of Object.entries(L)) if (Array.isArray(x) || got[k] == null) got[k] = x; if (process.env.CODEONLY) Object.assign(got, code, {passengers: code.passengers});
  const ppl = (got.passengers || []).map(p => [p.name, p.age, p.gender ?? null]);
  const okP = JSON.stringify(ppl.map(p => [String(p[0]).toLowerCase(), p[1], p[2]])) === JSON.stringify((want.passengers || []).map(p => [p[0].toLowerCase(), p[1], p[2]]));
  const okC = (got.mobile || null) === (want.mobile || null) && (got.email || null) === (want.email || null);
  // a "wrong" is a value that's present but not what was said (worse than missing)
  const bad = ppl.some(p => !(want.passengers || []).some(w => w[0].toLowerCase() === String(p[0]).toLowerCase() && w[1] === p[1]));
  if (okP && okC) good++; if (bad) wrong++;
  console.log((okP && okC ? "OK   " : bad ? "WRONG" : "PART "), said.slice(0, 60).padEnd(60), JSON.stringify({p: ppl, m: got.mobile, e: got.email}).slice(0, 130));
}
console.log(`exact ${good}/${CASES.length}, wrong values ${wrong}, ${((Date.now() - t0) / CASES.length / 1000).toFixed(1)} s each on 2 CPU cores`);
