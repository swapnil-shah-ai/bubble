// Conversation about the last answer, on the device. Code works out every fact (cheapest, fastest, a comparison, what a term means,
// why something was flagged). A local chat model, when one is ready, may only re-word that answer, and is rejected if it adds a number.
const H = /\b(which|what|why|how|should|worth|better|best|compare|comparison|difference|diff|vs|versus|explain|mean|means|meaning|recommend|suggest|good|kaunsa|kaun sa|konsa|kya|kyun|kyu|kaise|accha|achha|acha|sahi|matlab|farak|fark|tell me (more )?about|details|batao)\b|\?\s*$/i;
const NEW = /\b(from|to|se|in|near|book|flight|flights|train|trains|bus|buses|rent|buy|order|price of|weather|gold|ipo)\b.*\b(to|tak|in|near|for)\b/i;
export const GLOSSARY = {
  wl: "WL means waitlist: no confirmed seat yet. The number is your place in the queue; it may clear if others cancel.",
  gnwl: "GNWL is the general waitlist, the most common one; it clears more often than other waitlists.",
  rac: "RAC means reservation against cancellation: you can board and share a berth, and get a full one if someone cancels.",
  avl: "AVL means seats are available to book now.",
  "non-stop": "Non-stop means the flight goes straight there with no landing on the way.",
  rera: "RERA is the state real-estate regulator. A project registered with RERA has to disclose its plans and timelines, and buyers can complain to it.",
  bhk: "BHK means bedrooms, hall and kitchen: a 2 BHK has two bedrooms.",
  "carpet area": "Carpet area is the usable floor inside the walls, smaller than the built-up area builders often quote.",
  gmp: "GMP, the grey market premium, is the unofficial price over the issue price that traders pay for IPO shares before listing. It is not a guarantee.",
  "stamp duty": "Stamp duty is the state tax paid to register a property purchase.",
  sl: "SL is sleeper class on Indian trains; 3A, 2A and 1A are AC classes, cheapest to dearest."
};
const num = s => { const m = String(s || "").replace(/,/g, "").match(/\d+(?:\.\d+)?/); return m ? +m[0] : null; };
const nameOf = it => String(it.text || "").split(" · ")[0].replace(/\s+\d{1,2}:\d{2}.*$/, "").trim();
const depOf = it => { const m = String(it.text).match(/\b(\d{1,2}):(\d{2})\b/); return m ? +m[1] + +m[2] / 60 : null; };
const durOf = it => { const m = String(it.text).match(/(\d+)\s*h(?:\s*(\d+)\s*m)?|\b(\d+)\s*m(?:in)?\b/); return m ? (+(m[1] || 0)) * 60 + +(m[2] || m[3] || 0) : null; };
const hhmm = h => `${String(Math.floor(h) % 24).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
let SHOWN = 6;
const desc = (it, i) => `${i < SHOWN ? (i + 1) + ". " : ""}${nameOf(it)}${i < SHOWN ? "" : " (not in the list shown)"}${it.price ? " at " + it.price : ""}${depOf(it) != null ? ", leaves " + hhmm(depOf(it)) : ""}${durOf(it) ? ", " + Math.floor(durOf(it) / 60) + "h " + (durOf(it) % 60) + "m" : ""}${/non.?stop/i.test(it.text) ? ", non-stop" : /\b(\d) stop/i.test(it.text) ? ", " + it.text.match(/\b(\d) stop/i)[0] : ""}`;
export const hinglish = q => /\b(kaunsa|konsa|kya|kyun|kyu|hai|accha|achha|sasta|mehenga|batao|matlab|farak|wala|wali|kaise)\b/i.test(q);
export function isChat(q, hasPool) {
  const t = String(q).trim().toLowerCase();
  if (term(t)) return true;
  if (!hasPool) return false;
  if (NEW.test(t) && !/\b(compare|vs|versus|between)\b/.test(t)) return false;
  return H.test(t) || /^(and|so|ok|hmm)\b/.test(t) || /\b(cheapest|fastest|sasta|jaldi|earliest|latest)\b.*\?/.test(t);
}
function term(t) { for (const k of Object.keys(GLOSSARY).sort((a, b) => b.length - a.length)) if (new RegExp(`\\b${k}\\b`, "i").test(t) && /\b(what|mean|means|meaning|matlab|explain|kya|is)\b|\?/.test(t)) return k; return null; }
const picks = t => [...t.matchAll(/\b(\d{1,2})(?:st|nd|rd|th)?\b|\b(first|second|third|fourth|fifth|sixth|pehla|doosra|teesra|last)\b/gi)].map(m => m[1] ? +m[1] : {first: 1, pehla: 1, second: 2, doosra: 2, third: 3, teesra: 3, fourth: 4, fifth: 5, sixth: 6, last: -1}[m[2].toLowerCase()]);
// answer(q, items) -> {text, facts, kind}
export function answer(q, items, shown = 6, kind = null) {
  SHOWN = shown;
  const t = String(q).toLowerCase(), k = term(t), is = (K, test) => kind ? kind === K : test;
  if (kind === "term" && !k) return {kind: "term", text: "I can explain WL, GNWL, RAC, AVL, SL, non-stop, RERA, BHK, carpet area, GMP and stamp duty. Which one?", facts: {}};
  if (k && (!kind || kind === "term")) return {kind: "term", text: GLOSSARY[k], facts: {term: k, meaning: GLOSSARY[k]}};
  const L = (items || []).slice(0, 40); if (!L.length) return null;
  const opts = L.map(desc), facts = {options: opts};
  const priced = L.map((it, i) => ({it, i, p: num(it.price)})).filter(x => x.p != null), timed = L.map((it, i) => ({it, i, d: durOf(it)})).filter(x => x.d);
  const cheap = priced.length ? priced.reduce((a, b) => b.p < a.p ? b : a) : null, fast = timed.length ? timed.reduce((a, b) => b.d < a.d ? b : a) : null;
  const idx = picks(t).map(n => n === -1 ? L.length : n).filter(n => n >= 1 && n <= L.length);
  if (is("flag", /\b(why|kyun|kyu)\b/.test(t) && /\b(cheap|sasta|low|kam)\b/.test(t))) {
    const f = L.map((it, i) => ({it, i})).find(x => /⚠/.test(x.it.text) && (!idx.length || idx.includes(x.i + 1)));
    if (f) { const w = String(f.it.text).split("⚠")[1].trim(); return {kind: "flag", text: `${nameOf(f.it)} (${f.it.price || "no price"}) was flagged: ${w}. Bubble flags rents far below what similar flats nearby ask; such listings are often bait or have a catch. See the flat and the owner's papers before paying anything.`, facts: {...facts, flagged: desc(f.it, f.i), reason: w}}; }
    return {kind: "flag", text: "None of these was flagged as suspiciously cheap. Prices differ by timing, operator and demand.", facts};
  }
  if (idx.length >= 2 || is("compare", /\b(compare|vs|versus|difference|farak|fark|worth)\b/.test(t))) {
    let [a, b] = idx.length >= 2 ? idx : idx.length === 1 ? [cheap ? cheap.i + 1 : 1, idx[0]] : [1, 2];
    if (a === b) b = a === 1 ? 2 : 1; if (b > L.length) return {kind: "compare", text: "There's only one option to compare.", facts};
    const A = L[a - 1], Bi = L[b - 1], pa = num(A.price), pb = num(Bi.price), da = durOf(A), db = durOf(Bi), ha = depOf(A), hb = depOf(Bi);
    const parts = [];
    if (pa != null && pb != null) parts.push(pa === pb ? "same price" : `${pa < pb ? a : b} is ₹${Math.abs(pa - pb).toLocaleString("en-IN")} cheaper`);
    if (da && db && da !== db) parts.push(`${da < db ? a : b} is ${Math.abs(da - db) >= 60 ? Math.floor(Math.abs(da - db) / 60) + "h " : ""}${Math.abs(da - db) % 60}m faster`);
    if (ha != null && hb != null) parts.push(`${a} leaves ${hhmm(ha)}, ${b} leaves ${hhmm(hb)}`);
    const worth = /\bworth\b/.test(t) && pa != null && pb != null && pa !== pb ? ` Whether ₹${Math.abs(pa - pb).toLocaleString("en-IN")} more is worth it depends on whether the ${(pa > pb ? a : b) === a ? "first" : "second"} one's timing or duration matters to you.` : "";
    return {kind: "compare", text: `${desc(A, a - 1)}\n${desc(Bi, b - 1)}\n${parts.length ? parts.join("; ") + "." : ""}${worth}`, facts: {...facts, compare: [desc(A, a - 1), desc(Bi, b - 1)], result: parts}};
  }
  if (kind === "detail" && idx.length !== 1) return {kind: "detail", text: "Which one? Say its number, like 'details of 2'.", facts};
  if (idx.length === 1 && is("detail", /\b(about|details|more|batao|tell)\b/.test(t))) { const it = L[idx[0] - 1]; return {kind: "detail", text: `${idx[0]}. ${it.text}${it.price ? " - " + it.price : ""}`, facts: {...facts, detail: it.text}}; }
  if (is("avail", /\b(availab\w*|avl|seats?|berths?|confirm\w*|milegi|waitlist)\b/.test(t))) {
    const av = L.map((it, i) => ({it, i})).filter(x => /\bAVL\b|\bCNF\b|available/i.test(x.it.text));
    if (av.length) return {kind: "avail", text: `Seats available now: ${av.slice(0, 4).map(x => desc(x.it, x.i)).join("; ")}.`, facts: {...facts, available: av.map(x => desc(x.it, x.i))}};
    const wl = L.map((it, i) => ({it, i, w: +(String(it.text).match(/\bWL\s*(\d+)/i) || [])[1]})).filter(x => x.w).sort((a, b) => a.w - b.w)[0];
    const rac = L.map((it, i) => ({it, i})).find(x => /\bRAC\b/i.test(x.it.text));
    return {kind: "avail", text: `No confirmed seats right now - every option is waitlisted.${rac ? ` ${desc(rac.it, rac.i)} has RAC, so you can board and share a berth.` : ""}${wl ? ` Shortest waitlist: ${desc(wl.it, wl.i)} (WL ${wl.w}).` : ""} Waitlists often clear closer to the date; Tatkal opens a day before.`, facts: {...facts, waitlisted: true}};
  }
  if (is("fastest", /\b(fastest|quickest|jaldi|shortest)\b/.test(t)) && fast) return {kind: "fastest", text: `Fastest: ${desc(fast.it, fast.i)}.`, facts: {...facts, fastest: desc(fast.it, fast.i)}};
  if (is("earliest", /\b(earliest|first one to leave|subah sabse pehle)\b/.test(t))) { const e = L.map((it, i) => ({it, i, h: depOf(it)})).filter(x => x.h != null).sort((a, b) => a.h - b.h)[0]; if (e) return {kind: "earliest", text: `Earliest: ${desc(e.it, e.i)}.`, facts: {...facts, earliest: desc(e.it, e.i)}}; }
  if (is("cheapest", /\b(cheapest|sasta|sabse sasta|lowest|cheap)\b/.test(t)) && cheap) return {kind: "cheapest", text: `Cheapest: ${desc(cheap.it, cheap.i)}.`, facts: {...facts, cheapest: desc(cheap.it, cheap.i)}};
  if (is("comfort", /\b(comfort|comfortable|comfy|luxury|luxurious|premium|aaram|aram|relaxed|spacious|best class|highest class)\b/.test(t))) {
    const RANK = ["1A", "EC", "2A", "3A", "CC", "3E", "SL", "2S"], cls = it => RANK.find(c => new RegExp("\\b" + c + "\\b").test(String(it.text)));
    const withC = L.map((it, i) => ({it, i, r: RANK.indexOf(cls(it) || "")})).filter(x => x.r >= 0);
    if (withC.length) { const top = Math.min(...withC.map(x => x.r)), best = withC.filter(x => x.r === top), av = best.find(x => new RegExp(RANK[top] + "[^;]*\\b(AVL|CNF|available)", "i").test(x.it.text)) || best[0];
      return {kind: "comfort", text: `Most comfortable: ${desc(av.it, av.i)}, in ${RANK[top]}${{"1A": " (first class AC, private cabin)", "EC": " (executive chair car)", "2A": " (two-tier AC, curtains and more space)", "3A": " (three-tier AC)"}[RANK[top]] || ""}.`, facts}; }
    const soft = L.map((it, i) => ({it, i})).filter(x => /sleeper|non.?stop|business|premium|volvo|ac\b/i.test(x.it.text));
    if (soft.length) return {kind: "comfort", text: `Most comfortable: ${desc(soft[0].it, soft[0].i)}.`, facts};
    return {kind: "comfort", text: "These results don't say enough about comfort to pick one. Fewer stops usually means an easier trip.", facts};
  }
  if (kind === "decide" || is("decide", /^(you (decide|choose|pick)|decide for me|choose for me|pick for me|what would you (pick|take)|which (one )?should i (take|book|pick))/.test(t))) {
    const pool = L.map((it, i) => ({it, i, p: num(it.price), d: durOf(it)})).filter(x => x.p != null);
    if (!pool.length) return {kind: "decide", text: `I'd take 1: ${desc(L[0], 0)}. It's the top result and nothing here tells the others apart.`, facts};
    const pm = Math.min(...pool.map(x => x.p)), dm = Math.min(...pool.filter(x => x.d).map(x => x.d)) || 0;
    const sc = x => x.p / pm + (dm && x.d ? x.d / dm : 1) + (/\bWL\b|sold out|not available/i.test(x.it.text) && !/\bAVL\b|\bCNF\b/.test(x.it.text) ? 2 : 0) + (/\b2S\b|general|unreserved/i.test(x.it.text) ? 1.2 : 0);
    const pick = pool.reduce((a, b) => sc(b) < sc(a) ? b : a), why = [];
    if (cheap && pick.i !== cheap.i) { const more = pick.p === cheap.p ? "Same price as the cheapest" : `₹${(pick.p - cheap.p).toLocaleString("en-IN")} more than the cheapest`, cd = durOf(cheap.it), gain = cd && pick.d ? cd - pick.d : 0;
      why.push(/\b2S\b/.test(cheap.it.text) && !/\b2S\b/.test(pick.it.text) ? `${more}, but a proper berth or seat instead of second sitting` : gain >= 30 ? `${more}, but ${gain >= 60 ? Math.floor(gain / 60) + "h " : ""}${gain % 60 ? gain % 60 + "m" : ""} faster`.replace(/ $/, "") : /\bWL\b/.test(cheap.it.text) && /\bAVL\b|\bCNF\b/.test(pick.it.text) ? `${more}, but seats are available` : `${more}, with better timing`); }
    else if (cheap && pick.i === cheap.i) why.push(!pick.d ? "it's the lowest price here" : fast && fast.i === pick.i ? "it's both the cheapest and the fastest" : "it's the cheapest without a much longer trip");
    const seat = (String(pick.it.text).match(/\b(?:1A|2A|3A|3E|SL|CC|EC|2S)\b[^·]*$/) || [])[0];
    return {kind: "decide", text: `I'd take ${desc(pick.it, pick.i)}.\nWhy: ${why[0] || "the best balance of price and time here"}.${seat ? `\nSeats: ${seat.trim()}.` : ""}`, facts};
  }
  if (is("best", /\b(best|better|recommend|suggest|good|accha|achha|acha|sahi|which one|kaunsa|konsa|kaun sa)\b/.test(t))) {
    const lines = []; if (cheap) lines.push(`Cheapest: ${desc(cheap.it, cheap.i)}`); if (fast && (!cheap || fast.i !== cheap.i)) lines.push(`Fastest: ${desc(fast.it, fast.i)}`);
    const ns = priced.filter(x => /non.?stop/i.test(x.it.text)).sort((a, b) => a.p - b.p)[0]; if (ns && cheap && ns.i !== cheap.i && (!fast || ns.i !== fast.i)) lines.push(`Cheapest non-stop: ${desc(ns.it, ns.i)}`);
    const verdict = cheap && fast && cheap.i === fast.i ? `${cheap.i < SHOWN ? cheap.i + 1 : nameOf(cheap.it)} is both the cheapest and the fastest, so it's the clear pick.` : cheap && fast ? `Pick ${cheap.i < SHOWN ? cheap.i + 1 : nameOf(cheap.it)} to save money, ${fast.i < SHOWN ? fast.i + 1 : nameOf(fast.it)} to save time.` : "";
    return {kind: "best", text: `${lines.join("\n")}${verdict ? "\n" + verdict : ""}`, facts: {...facts, summary: lines, verdict}};
  }
  return {kind: "unknown", text: "I can't tell that from these results. I can say which is cheapest or fastest, compare two ('compare 1 and 2'), give details ('tell me about 2'), or explain terms like WL or RERA.", facts};
}
// Reject a model's re-wording if it contains any number that is not in the facts.
export function grounded(out, facts) {
  const N = s => new Set((String(s).match(/\d[\d,]*(?:\.\d+)?/g) || []).map(x => x.replace(/,/g, "").replace(/\.$/, "")).filter(x => x.length));
  const have = N(JSON.stringify(facts)), got = N(out);
  for (const n of got) if (!have.has(n) && !/^[1-9]$/.test(n) && !/^(\d{1,2})$/.test(n) && !have.has(String(+n))) return false;
  return String(out).trim().length > 3 && String(out).length < 700;
}
