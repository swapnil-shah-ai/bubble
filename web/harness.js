// The harness: the on-device intelligence proposes one action; this code checks it against the results, fixes predictable
// small-model slips, carries it out, and refuses anything it can't ground in the results. The intelligence never touches data.
import { AC_CLASSES } from "./structure.js";
export const ACTIONS = ["pick", "filter", "compare", "answer", "ask_agent", "new_search", "clarify"];
const has = (F, field) => F.some(f => f[field] !== undefined || ((field === "class" || field === "tatkal") && f.fares));
const lc = v => String(v).toLowerCase().trim();
const statusWord = s => lc(s).split(/\s+/)[0];          // "WL 80" -> "wl", "AVL 40" -> "avl"

// fix what small models predictably get wrong, using only what's in the results
function normWhere(where, F) {
  let conds = (Array.isArray(where) ? where : []).filter(c => c && typeof c === "object" && c.field != null && c.value !== undefined);
  conds = conds.map(c => {
    let {field, op = "eq", value} = c; field = String(field).toLowerCase().replace(/\s+/g, "_");
    const vals = Array.isArray(value) ? value : [value];
    // "class = AC" / "AC trains" -> the AC flag (CC, 3A, 2A, 1A on trains; "AC Sleeper" on buses)
    if ((field === "class" || field === "type" || field === "ac") && vals.some(v => /^ac$|^a\/?c$/i.test(String(v).trim()))) return {field: "ac", op: "eq", value: true};
    if ((field === "class" || field === "type" || field === "ac") && vals.some(v => /^non[- ]?ac$/i.test(String(v).trim()))) return {field: "ac", op: "eq", value: false};
    if (field === "price" || field === "rent") field = "price";
    if (["stops", "bhk", "price", "duration_min", "carpet_sqft", "rating", "seats_left", "eta_min"].includes(field)) value = Array.isArray(value) ? value.map(Number) : Number(value);
    return {field, op: ["eq", "in", "lt", "gt"].includes(op) ? op : "eq", value};
  }).filter(c => has(F, c.field));
  // two "eq" on the same field mean "either": class = CC and class = 3A -> class in [CC, 3A]
  const byField = {}; const out = [];
  for (const c of conds) if (c.op === "eq" || c.op === "in") (byField[c.field] = byField[c.field] || []).push(...(Array.isArray(c.value) ? c.value : [c.value])); else out.push(c);
  for (const [field, vals] of Object.entries(byField)) out.push(vals.length === 1 ? {field, op: "eq", value: vals[0]} : {field, op: "in", value: [...new Set(vals)]});
  return out;
}
const codeOf = n => String(n).toUpperCase().split(/\s+/)[0];
function match(f, c) {
  if (c.field === "class" && f.fares) { const vals = (Array.isArray(c.value) ? c.value : [c.value]).map(codeOf); return Object.keys(f.fares).some(k => !/tatkal/i.test(k) && vals.includes(codeOf(k))) || (f.class && vals.includes(f.class)); }
  if (c.field === "tatkal" && f.fares) return Object.keys(f.fares).some(k => /tatkal/i.test(k));
  const x = f[c.field]; if (x === undefined) return false;
  const vals = (Array.isArray(c.value) ? c.value : [c.value]);
  if (c.op === "eq" || c.op === "in") return c.field === "status" ? vals.some(v => statusWord(v) === statusWord(x)) : vals.some(v => lc(v) === lc(x) || (typeof x === "string" && String(v).length > 2 && lc(x).includes(lc(v))));   // a brand or word inside a name counts
  if (typeof x === "number") return c.op === "lt" ? x < Number(c.value) : x > Number(c.value);
  return c.op === "lt" ? String(x) < String(c.value) : String(x) > String(c.value);   // "HH:MM" compares correctly as text
}
const select = (F, where) => F.map((f, i) => i).filter(i => where.every(c => match(F[i], c)));
const nums = s => (String(s).match(/\d[\d,]*/g) || []).map(x => x.replace(/,/g, ""));
// every number in a written answer must appear in the results or the question (small counts 0-10 excepted)
export function grounded(text, F, q = "") {
  const have = new Set(nums(q)); for (const f of F) for (const v of Object.values(f)) for (const n of nums(v)) { have.add(n); have.add(n.replace(/^0+(?=\d)/, "")); }
  return nums(text).every(n => have.has(n) || have.has(n.replace(/^0+(?=\d)/, "")) || +n <= 10);
}
// check + carry out. Returns what to show; never throws.
export function run(a, F, q = "") {
  if (!a || !ACTIONS.includes(a.action)) return {type: "invalid", why: "not an action"};
  const n = F.length;
  if (a.action === "pick") {
    let by = String(a.by || "").toLowerCase(); if (by === "rent" || by === "cost" || by === "fare") by = "price"; if (by === "duration" || by === "time_taken") by = "duration_min"; if (by === "size" || by === "area_sqft") by = "carpet_sqft";
    if (!has(F, by)) return {type: "invalid", why: `no ${by} in results`};
    const where = normWhere(a.where, F), c = select(F, where).filter(i => F[i][by] !== undefined);
    if (!c.length) return {type: "none", where};
    const cw = where.find(w => w.field === "class"), acw = where.find(w => w.field === "ac" && w.value === true), tk = where.some(w => w.field === "tatkal");
    const val = i => { const f = F[i]; if (by !== "price" || !f.fares || !(cw || acw || tk)) return f[by];
      const ok = Object.entries(f.fares).filter(([k]) => (tk ? /tatkal/i.test(k) : !/tatkal/i.test(k)) && (!cw || (Array.isArray(cw.value) ? cw.value : [cw.value]).map(codeOf).includes(codeOf(k))) && (!acw || AC_CLASSES.includes(codeOf(k))));
      return ok.length ? Math.min(...ok.map(([, v]) => v)) : Infinity; };
    const hi = a.order === "highest", best = c.reduce((b, i) => (hi ? val(i) > val(b) : val(i) < val(b)) ? i : b, c[0]);
    return {type: "pick", index: best, by, order: hi ? "highest" : "lowest", where, value: val(best)};
  }
  if (a.action === "filter") { const where = normWhere(a.where, F); if (!where.length) return {type: "invalid", why: "no usable condition"}; return {type: "filter", indices: select(F, where), where}; }
  if (a.action === "compare") { const ix = [...new Set((a.items || []).map(Number).filter(x => x >= 1 && x <= n))].slice(0, 3); return ix.length >= 2 ? {type: "compare", indices: ix.map(x => x - 1)} : {type: "invalid", why: "compare needs two results"}; }
  if (a.action === "answer") { const t = String(a.text || "").trim(); if (!t) return {type: "invalid", why: "empty"}; return grounded(t, F, q) ? {type: "answer", text: t} : {type: "invalid", why: "a number not in the results"}; }
  if (a.action === "ask_agent") return {type: "ask_agent", question: String(a.question || q).trim()};
  if (a.action === "new_search") { const s = String(a.query || "").trim(); return s.length > 2 ? {type: "new_search", query: s} : {type: "invalid", why: "empty search"}; }
  return {type: "clarify", text: String(a.text || "Could you say that another way?").trim()};
}
// the reply comes back as text: take the first complete JSON object (it starts with {"action":" which Bubble writes for it)
export function parse(txt) {
  const s = String(txt || "").trim(), i = s.indexOf("{"); if (i < 0) return null;
  let d = 0, inStr = false, esc = false;
  for (let j = i; j < s.length; j++) { const ch = s[j];
    if (inStr) { if (esc) esc = false; else if (ch === "\\") esc = true; else if (ch === '"') inStr = false; continue; }
    if (ch === '"') inStr = true; else if (ch === "{") d++; else if (ch === "}" && --d === 0) { try { return JSON.parse(s.slice(i, j + 1)); } catch { return null; } } }
  return null;
}
