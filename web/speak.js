// Speak to the agent's own steps. The person can answer a list or a form in their own words instead of tapping.
// Part 1 (code, every device): pick an option by words, fill lists and simple fields from what was said.
// Part 2 (on-device intelligence, when downloaded): free-form details (people, ages, contacts) into the form; code checks every value.
// Nothing here knows a company or a domain: it reads only the options and fields the agent's own tools gave.

const ORD = {first: 1, "1st": 1, pehla: 1, pehli: 1, ek: 1, one: 1, second: 2, "2nd": 2, dusra: 2, dusri: 2, doosra: 2, two: 2, do: 2, third: 3, "3rd": 3, teesra: 3, teesri: 3, three: 3,
  fourth: 4, "4th": 4, chautha: 4, four: 4, fifth: 5, "5th": 5, five: 5, sixth: 6, "6th": 6, six: 6};
const STOP = new Set("the a an one wala wali wale vala vali le lo lelo karo do please pls bhai yaar i me my want need take book pick choose select go with option number no for and to of in on at from se ka ki ke hai".split(" "));
const words = s => (String(s).toLowerCase().match(/[a-z0-9]+/g) || []).filter(w => !STOP.has(w) && w.length > 1);
const priceOf = it => +String(it.price || "").replace(/[^\d.]/g, "") || null;

// Which shown option did they mean? "2", "the second", "dusra wala", "VRL wala", "cheapest", "last". Returns an index or -1.
export function pickIndex(items, text) {
  const t = String(text).toLowerCase().trim(); if (!items?.length || !t) return -1;
  const n = t.match(/^(?:option\s*|no\.?\s*|number\s*|#)?(\d{1,2})(?:st|nd|rd|th)?(?:\s+(?:wala|wali|one|please|pls))?$/) || t.match(/\b(?:option|number|no\.?|#)\s*(\d{1,2})\b/);
  if (n && +n[1] >= 1 && +n[1] <= items.length) return +n[1] - 1;
  const BARE = new Set(["one", "two", "three", "four", "five", "six", "ek", "do"]);   // plain numbers count only on their own ("one", "option two"), never inside "the second one"
  for (const [w, k] of Object.entries(ORD).sort((a, b) => BARE.has(a[0]) - BARE.has(b[0]))) {
    if (!new RegExp(`\\b${w}\\b`).test(t) || k > items.length) continue;
    if (BARE.has(w) && !new RegExp(`^(?:option |number |no\\.? )?${w}(?: (?:wala|wali|please|pls))?$`).test(t)) continue;
    return k - 1; }
  if (/\b(last|aakhri|akhri)\b/.test(t)) return items.length - 1;
  if (/\b(cheapest|sabse sasta|sasta|lowest|least|cheap)\b/.test(t)) { let b = -1, bp = Infinity; items.forEach((it, i) => { const p = priceOf(it); if (p && p < bp) { bp = p; b = i; } }); if (b >= 0) return b; }
  if (/\b(costliest|most expensive|mehenga|highest)\b/.test(t)) { let b = -1, bp = -1; items.forEach((it, i) => { const p = priceOf(it); if (p && p > bp) { bp = p; b = i; } }); if (b >= 0) return b; }
  const tw = words(t); if (!tw.length || tw.length > 3) return -1;   // by name, and only for a short reply (a longer message is a new request): the option whose own words match most of what was said
  const sc = items.map(it => { const iw = new Set(words(it.text || "")); return tw.filter(w => iw.has(w)).length; });
  const best = Math.max(...sc); if (best < 1) return -1;
  return sc.filter(x => x === best).length === 1 ? sc.indexOf(best) : -1;   // two equally good matches: don't guess
}

// One list field (boarding point, size, slot...): the option that matches what they said, or null.
export function matchOption(options, labels, text) {
  const tw = words(text); if (!tw.length || !options?.length) return null;
  const sc = options.map((o, i) => { const ow = new Set(words((labels?.[i] || "") + " " + o)); return tw.filter(w => ow.has(w)).length; });
  const best = Math.max(...sc); if (best < 1) return null;
  return sc.filter(x => x === best).length === 1 ? options[sc.indexOf(best)] : null;
}

// Fill what code can be sure of: list fields from their own options, seat-like codes, counts and genders, emails and phone numbers.
// fields: [{k, ty, en, lab, sub}]; returns {values, used} where values use the form's own keys ("passengers.0.age" for people).
export const looksNew = t => /\b(flights?|trains?|buses|bus from|hotels?|rent|buy|order|price of|restaurants?|biryani|pizza|tickets? for)\b/i.test(t) && !/\b(seat|board|drop|passenger|age|mobile|email|name)\b/i.test(t);   // a fresh request, not an answer to the open step
export function fillFromWords(fields, text) {
  const v = {}, t = String(text); if (looksNew(t)) return v;
  for (const f of fields) {
    if (f.en) {   // each clause can match a different list: "board at swargate, drop at kudal"
      const near = clauseFor(f, t); const m = matchOption(f.en, f.lab, near || t); if (m != null && (near || fields.filter(z => z.en).length === 1)) v[f.k] = m; continue; }
    if (f.sub && f.sub.some(z => /name/i.test(z.k)) && f.sub.some(z => /age/i.test(z.k))) {   // people said as "Asha Shah 34 female, Ravi 41 male"
      const nk = f.sub.find(z => /name/i.test(z.k)).k, ak = f.sub.find(z => /age/i.test(z.k)).k, gk = f.sub.find(z => /gender|sex/i.test(z.k))?.k, gen = f.sub.find(z => /gender|sex/i.test(z.k))?.en || ["male", "female"];
      // a name is capitalised words right before the age; fillers between them are skipped ("Kamla who is 62", "Vikas (35)", "Ramesh aged 71")
      const rows = [...t.matchAll(/\b([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\s*(?:,|\(|\s)\s*(?:who is|aged|age|umar|is)?\s*(\d{1,2})\)?\s*(?:yrs?|years?|saal)?\s*,?\s*(male|female|man|woman|m|f)?\b/g)]
        .filter(m => !/^(I|Me|Mobile|Phone|Number|Seat|Age|Passenger|Main|Mera|Book|Tickets?)$/.test(m[1].split(/\s+/)[0]) && +m[2] > 0 && +m[2] < 100)
        .map(m => { const o = {[nk]: m[1], [ak]: +m[2]}; if (gk && m[3]) { const g = /^(f|female|woman)$/i.test(m[3]) ? "female" : "male"; const e = gen.find(x => String(x).toLowerCase() === g); if (e) o[gk] = e; } return o; });
      if (rows.length) v[f.k] = rows; continue; }
    if (/seat/i.test(f.k) && f.ty === "array") { const codes = [...t.matchAll(/\b([A-Z]{0,2}\d{1,2}[A-Z]?)\b/g)].map(x => x[1]).filter(c => /[A-Z]/.test(c) || /seat/i.test(t)); if (codes.length) v[f.k] = codes; continue; }
    if (/email/i.test(f.k)) { const e = t.match(/[\w.+-]+@[\w-]+\.[\w.]+/); if (e) v[f.k] = e[0]; continue; }
    if (/phone|mobile|whatsapp/i.test(f.k)) { const p = t.replace(/[\s-]/g, "").match(/(?:\+91)?([6-9]\d{9})/); if (p) v[f.k] = p[1]; continue; }
  }
  return v;
}
// The part of the sentence about this field: "board at X", "boarding X", "drop at Y", "get off at Y", "size 9".
function clauseFor(f, t) {
  const k = String(f.k).replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  const fwd = /board|pick/.test(k) ? "board(?:ing)?|pick ?up|from" : /drop|off/.test(k) ? "drop(?:ping)?|get off|to" : k.split(/\s+/)[0];
  const back = /board|pick/.test(k) ? "chadh\\w*|baith\\w*" : /drop|off/.test(k) ? "utar\\w*|utr\\w*" : null;   // Hindi verbs come after the place: "swargate se chadhunga"
  if (back) { const b = t.match(new RegExp(`((?:\\S+\\s+){0,2}?\\S+)\\s+(?:se|pe|par|mein)?\\s*(?:${back})`, "i")); if (b) return b[1].replace(/^.*\b(aur|and|then|phir)\s+/i, ""); }
  const m = t.match(new RegExp(`\\b(?:${fwd})\\s*(?:point|at|se|pe|par|is|:)?\\s+([^,.;]+?)(?=\\s+(?:and|aur|then|phir|,)|[,.;]|$)`, "i")); return m ? m[1] : null;
}

// Part 2: the on-device intelligence turns a free sentence into the form's fields; code keeps only values that pass the form's own rules.
export function llmPrompt(fields, text) {
  const spec = fields.map(f => f.sub ? `${f.k}: list of {${f.sub.map(s => s.k + (s.en ? ` (one of ${s.en.join("/")})` : "")).join(", ")}}` : `${f.k}${f.en ? ` (one of: ${f.en.slice(0, 12).join(" | ")})` : ` (${f.ty})`}`).join("\n");
  return {system: "Fill a booking form from what the person said. Reply with one JSON object using only the field names given. Leave out anything not said. Never invent values. Ages and counts are numbers.",
    user: `Fields:\n${spec}\n\nPerson said: ${text}`, prefix: "{\""};
}
const FILL = /\b(main|mai|hoon|hun|mera|meri|my|our|i'?m|i am|she'?s|he'?s|is|was|grandpa|grandma|grandfather|grandmother|nana|nani|dada|dadi|mother|father|mom|dad|maa|papa|wife|husband|son|daughter|brother|sister|uncle|aunt|mr|mrs|ms|dr)\b\.?/gi;
const SHE = /\b(female|woman|lady|girl|she|her|wife|mother|mom|maa|mummy|daughter|sister|grandma|grandmother|nani|dadi|aunt|mrs|ms|f)\b/i, HE = /\b(male|man|boy|he|his|him|husband|father|dad|papa|son|brother|grandpa|grandfather|nana|dada|uncle|mr|m)\b/i;
export function checkLLM(fields, obj, said = "") {
  const out = {}; if (!obj || typeof obj !== "object") return out;
  const low = String(said).toLowerCase(), digits = String(said).replace(/\D/g, "");
  const grounded = (y, en) => en || (typeof y === "number" || /^\d+$/.test(String(y)) ? digits.includes(String(y).replace(/\D/g, "")) : low.includes(String(y).toLowerCase().trim()));   // only what was actually said
  for (const f of fields) { let x = obj[f.k]; if (x == null || x === "") continue;
    if (f.sub && Array.isArray(x)) { const rows = x.filter(r => r && typeof r === "object").slice(0, 9).map(r => { const o = {}; for (const s of f.sub) { let y = r[s.k]; if (y == null || y === "") continue;
        if (/name/i.test(s.k)) { y = String(y).replace(FILL, " ").replace(/\s+/g, " ").trim(); if (!y) continue; }
        if (/gender|sex/i.test(s.k) && !(/^f/i.test(String(y)) ? SHE : HE).test(said)) continue;   // a gender only when the sentence says it, never guessed from a name
        if (s.en) { y = s.en.find(e => String(e).toLowerCase() === String(y).toLowerCase()); if (y == null) continue; }
        if ((s.ty === "number" || s.ty === "integer" || /age/i.test(s.k)) && !(+y > 0 && +y < 120)) continue; if (!grounded(y, s.en)) continue; o[s.k] = typeof y === "string" ? y.trim().slice(0, 60) : y; } return o; }).filter(o => Object.keys(o).length);
      if (rows.length) out[f.k] = rows; continue; }
    if (f.en) { x = f.en.find(e => String(e).toLowerCase() === String(x).toLowerCase()); if (x == null) continue; }
    if (!f.en && !grounded(x, false)) continue;
    if ((f.ty === "number" || f.ty === "integer") && !Number.isFinite(+x)) continue;
    if (/email/i.test(f.k) && !/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(String(x))) continue;
    if (/phone|mobile/i.test(f.k) && !/^(\+91)?[6-9]\d{9}$/.test(String(x).replace(/[\s-]/g, ""))) continue;
    out[f.k] = typeof x === "string" ? x.trim().slice(0, 120) : x;
  }
  return out;
}
