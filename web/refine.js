// Follow-ups for every answer, from any agent: "only morning", "under 5000", "non-stop", "only boAt", "cheapest", "after 6 pm".
// Works on the last answer's full list, on this device, with no new request and no per-agent code.
const NUM = s => { const m = String(s).replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k|l|lakh|lac|cr|crore)?\b/i); return m ? +m[1] * ({k: 1e3, l: 1e5, lakh: 1e5, lac: 1e5, cr: 1e7, crore: 1e7}[String(m[2] || "").toLowerCase()] || 1) : null; };
const BANDS = {morning: [5, 12], subah: [5, 12], afternoon: [12, 17], dopahar: [12, 17], evening: [17, 21], shaam: [17, 21], night: [20, 29], raat: [20, 29], overnight: [20, 29], "late night": [22, 29], "early morning": [3, 8]};
const FILLER = new Set("show me only just sirf the a an with please pls wala wali wale ones one options option flights flight buses bus trains train results result list give dikhao batao chahiye ke kam se andar tak me mein and or departing leaving that are is in".split(" "));
const KNOWN = /\b(available|availability|avl|confirmed|confirm|seats?|berths?|waitlist|tickets?|under|below|less than|upto|up to|max|within|budget|above|over|more than|min|cheap|cheapest|sasta|sabse sasta|fastest|quickest|earliest|latest|morning|subah|afternoon|dopahar|evening|shaam|night|raat|overnight|before|after|non.?stop|direct|ac|non.?ac|sleeper|seater|veg|non.?veg|refundable|rated|top rated)\b/i;
export function parse(q) {
  const t = String(q).toLowerCase().trim(), r = {words: [], not: []};
  let m;
  if ((m = t.match(/\b(?:under|below|less than|upto|up to|max|within|budget|ke andar|se kam|tak)\s*(?:rs\.?|₹|inr)?\s*([\d,.]+\s*(?:k|l|lakh|lac|cr|crore)?)/)) || (m = t.match(/(?:rs\.?|₹)?\s*([\d,.]+\s*(?:k|l|lakh)?)\s*(?:se kam|ke andar|tak)\b/))) r.max = NUM(m[1]);
  if ((m = t.match(/\b(?:above|over|more than|min|minimum)\s*(?:rs\.?|₹)?\s*([\d,.]+\s*(?:k|l|lakh)?)/))) r.min = NUM(m[1]);
  for (const [w, b] of Object.entries(BANDS).sort((a, b) => b[0].length - a[0].length)) if (new RegExp(`\\b${w}\\b`).test(t)) { r.band = b; break; }
  if ((m = t.match(/\b(before|after)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/))) { let h = +m[2]; if (m[4] === "pm" && h < 12) h += 12; if (m[4] === "am" && h === 12) h = 0; r[m[1]] = h + (+(m[3] || 0)) / 60; }
  if (/\b(cheap\w*|sasta|lowest price)\b/.test(t)) r.sort = "price";
  if (/\btatkal\b/.test(t)) r.tatkal = true; if (/\b(fastest|quickest|shortest)\b/.test(t)) r.sort = "time"; if (/\b(earliest|first)\b/.test(t) && !/first one/.test(t)) r.sort = "early"; if (/\blatest\b/.test(t)) r.sort = "late";
  if (/\bnon.?stop|direct\b/.test(t)) r.words.push("non-stop");
  if (/\b(available|availability|avl|confirmed?|seats? (left|available)|no waitlist|without waitlist|not waitlisted|milegi|mil jayegi)\b/.test(t)) r.avail = true;
  const cls = [...new Set((t.match(/\b(1a|2a|3a|3e|cc|ec|sl|2s)\b/g) || []).map(x => x.toUpperCase()))]; if (cls.length) r.cls = cls;
  if (/\bnon.?ac\b/.test(t)) r.words.push("non-ac"); else if (/\bac\b/.test(t)) r.words.push("ac");
  for (const w of ["sleeper", "seater", "refundable"]) if (new RegExp(`\\b${w}\\b`).test(t)) r.words.push(w);
  if (/\bnon.?veg\b/.test(t)) r.not.push("veg"); else if (/\bveg\b/.test(t)) r.veg = true;
  if ((m = t.match(/\b(?:only|sirf|just)\s+([a-z][\w&.-]{1,20})\b/)) && !KNOWN.test(m[1]) && !FILLER.has(m[1]) && !/^(less|more|under|below|above|over|before|after|non|no|1a|2a|3a|3e|cc|ec|sl|2s|tatkal|ac)$/.test(m[1])) r.words.push(m[1]);
  if ((m = t.match(/\b(?:no|without|except)\s+([a-z][\w&.-]{1,20})\b/))) r.not.push(m[1]);
  const any = r.cls || r.tatkal || r.avail || r.max != null || r.min != null || r.band || r.before != null || r.after != null || r.sort || r.words.length || r.not.length || r.veg;
  // a refinement only: every word is a refine word, a number or the one named brand; anything else is a new request
  const left = t.replace(/(rs\.?|₹|inr)/g, " ").split(/[^\p{L}\p{N}.:-]+/u).filter(Boolean).filter(w => !FILLER.has(w) && !KNOWN.test(w) && !/^[\d,.:]+(k|l|am|pm)?$/.test(w) && !/^(am|pm|k|lakh|less|than|up|to|more|top|rated|no|without|except|before|after|late|early|non|stop|price|lowest|minimum|ke|andar|kam|se|tak|ones?|those|these|which|are|left|not|waitlisted|milegi|mil|jayegi|wale|wala|wali|seat|where|with|have|has|that|there|is|any|only|give|me|and|or|show|dikhao|do|chahiye|class|classes|1a|2a|3a|3e|cc|ec|sl|2s|trains?|options?|for|in|of|tatkal|cheap\w*|fare|fares)$/.test(w) && !r.words.includes(w) && !r.not.includes(w));
  return any && !left.length ? r : null;
}
const priceOf = it => { const n = String(it.price || "").replace(/[^\d.]/g, ""); return n ? +n : null; };
const hourOf = it => { const m = String(it.text || "").match(/\b(\d{1,2}):(\d{2})\b/); return m ? +m[1] + +m[2] / 60 : null; };
const minsOf = it => { const m = String(it.text || "").match(/(\d+)\s*h(?:\s*(\d+)\s*m)?|(\d+)\s*m(?:in)?\b/); return m ? (+(m[1] || 0)) * 60 + +(m[2] || m[3] || 0) : null; };
const has = (it, w) => { const s = (String(it.text) + " " + JSON.stringify(it.raw || {})).toLowerCase(); if (w === "ac") return (/\bac\b/.test(s) && !/non.?ac/.test(s)) || /\b(1a|2a|3a|3e|cc|ec)\s*:/.test(s); if (w === "non-ac") return /non.?ac/.test(s) || (/\b(sl|2s)\s*:/.test(s) && !/\b(1a|2a|3a|3e|cc|ec)\s*:/.test(s)); if (w === "sleeper" && /\bsl\s*:/.test(s)) return true; if (w === "non-stop") return /non.?stop|"stops":0\b|direct/.test(s); return s.includes(w.toLowerCase()); };
const AC = ["1A", "2A", "3A", "3E", "CC", "EC"];
const code = n => String(n).toUpperCase().split(/\s+/)[0];
// the classes a train offers that fit the filter (classes from the train agent; falls back to the shown line)
function fits(it, r) {
  let cs = (it.classes || []).filter(c => !/tatkal/i.test(c.name) || r.tatkal);
  if (!cs.length) return null;
  if (r.tatkal) cs = cs.filter(c => /tatkal/i.test(c.name));
  if (r.cls) cs = cs.filter(c => r.cls.includes(code(c.name)));
  if (r.words.includes("ac")) cs = cs.filter(c => AC.includes(code(c.name)));
  if (r.words.includes("non-ac")) cs = cs.filter(c => !AC.includes(code(c.name)));
  if (r.words.includes("sleeper")) cs = cs.filter(c => code(c.name) === "SL");
  return cs.sort((a, b) => a.price - b.price);
}
const CLASSY = r => r.cls || r.tatkal || r.words.some(w => ["ac", "non-ac", "sleeper"].includes(w));
export function apply(items, r) {
  if (CLASSY(r) && items.some(it => it.classes?.length)) {   // trains with full class data: filter on it and show the fitting class's fare
    const keep = []; for (const it of items) { const cs = fits(it, r); if (cs === null) continue; if (!cs.length) continue;
      const best = cs[0]; keep.push({...it, price: "₹" + best.price.toLocaleString("en-IN"), text: `${it.text} · ${cs.map(c => `${c.name} ₹${c.price.toLocaleString("en-IN")}`).join(", ")}`}); }
    const r2 = {...r, cls: null, tatkal: false, words: r.words.filter(w => !["ac", "non-ac", "sleeper"].includes(w))};
    return apply(keep.map(x => ({...x, classes: null})), r2);
  }
  let out = items.filter(it => {
    const p = priceOf(it), h = hourOf(it);
    if (r.max != null && (p == null || p > r.max)) return false; if (r.min != null && (p == null || p < r.min)) return false;
    if (r.band && (h == null || !((h >= r.band[0] && h < r.band[1]) || (r.band[1] > 24 && h + 24 >= r.band[0] && h + 24 < r.band[1])))) return false;
    if (r.before != null && (h == null || h >= r.before)) return false; if (r.after != null && (h == null || h < r.after)) return false;
    if (r.veg && it.veg === false) return false;
    if (r.cls && !r.cls.some(c => new RegExp(`\\b${c}\\s*:`).test(String(it.text)))) return false;
    if (r.avail && !(/\bAVL\b|available|\bCNF\b|confirmed|seats? left/i.test(it.text) || (!/\b(WL|RAC|GNWL|waitlist|sold out|full)\b/i.test(it.text) && !/\b(train|express|SL|2S|CC|3A|2A|1A)\b/i.test(it.text)))) return false;
    return r.words.every(w => has(it, w)) && !r.not.some(w => has(it, w));
  });
  const by = {price: (a, b) => (priceOf(a) ?? 1e12) - (priceOf(b) ?? 1e12), time: (a, b) => (minsOf(a) ?? 1e9) - (minsOf(b) ?? 1e9), early: (a, b) => (hourOf(a) ?? 99) - (hourOf(b) ?? 99), late: (a, b) => (hourOf(b) ?? -1) - (hourOf(a) ?? -1)}[r.sort];
  if (by) out = [...out].sort(by);
  return out;
}
export function describe(r) {
  const b = []; if (r.max != null) b.push(`under ₹${r.max.toLocaleString("en-IN")}`); if (r.min != null) b.push(`above ₹${r.min.toLocaleString("en-IN")}`);
  if (r.cls) b.push(r.cls.join(" or ") + " class"); if (r.tatkal) b.push("Tatkal"); if (r.avail) b.push("seats available");
  if (r.band) b.push(`${r.band[0] >= 20 ? "night" : r.band[0] >= 17 ? "evening" : r.band[0] >= 12 ? "afternoon" : r.band[0] < 5 ? "early morning" : "morning"}`);
  if (r.before != null) b.push(`before ${Math.floor(r.before)}:00`); if (r.after != null) b.push(`after ${Math.floor(r.after)}:00`);
  b.push(...r.words.map(w => w === "non-stop" ? "non-stop" : `"${w}"`)); b.push(...r.not.map(w => `no ${w}`)); if (r.veg) b.push("veg");
  if (r.sort) b.push({price: "cheapest first", time: "fastest first", early: "earliest first", late: "latest first"}[r.sort]);
  return b.join(", ");
}
