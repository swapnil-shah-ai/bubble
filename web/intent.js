// Understand: turn a message into one form. Code finds the candidates; the model only CHOOSES among them
// (small models choose well, write badly); code then cross-checks every choice against the words actually typed.
import * as IN from "./india.js";
import * as CL from "./classify.js";

export const NEEDS = [...Object.keys(IN.NEEDS), "unclear"];
const LOCAL = new Set(["food", "cake", "grocery", "medicine", "doctor", "homeservice", "sports", "rent", "property", "usedcar", "hotel"]);
const HI_ITEM = {doodh: "milk", dudh: "milk", anda: "eggs", ande: "eggs", sabzi: "vegetables", sabji: "vegetables", chawal: "rice", buryani: "biryani", biriyani: "biryani", briyani: "biryani"};

// Spans people use for places that are not in any list: "from borivali mcd", "near inorbit mall", "to goregaon sports club"
export function placeSpans(q) {
  const t = " " + q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ") + " ";
  const stopAt = "(?= (?:to|tak|se|from|near|at|in|for|on|by|today|tomorrow|tonight|anytime|asap|jaldi|please|pls|kal|aaj|aj|abhi|now|under|below|next|this|coming|monday|tuesday|wednesday|thursday|friday|saturday|sunday|parso|raat|subah|night|morning|evening|at\\s+\\d|\\d+\\s*(?:am|pm|baje)|\\d{1,2}(?:st|nd|rd|th)?\\s*(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\\s+\\d{1,2})\\b| $)";
  const out = [];
  for (const re of [new RegExp(` (?:from|frm) (.+?)${stopAt}`, "g"), new RegExp(` (?:to|till) (.+?)${stopAt}`, "g"), new RegExp(` (?:near|nr|opp|opposite|behind|at|in|ke paas) (.+?)${stopAt}`, "g"),
                    new RegExp(` ([a-z][a-z ]{2,30}?) se (.+?)${stopAt}`, "g")])
    for (const m of t.matchAll(re)) { if (m.length > 2 && !IN.findPlaces(m[1]).places.length && !IN.findPlaces(m[2]).places.length) continue;
      for (const g of m.slice(1)) { const v = g.trim().split(" ").slice(0, 4).join(" "); if (v && !/^(me|mujhe|the|a|my|home|ghar)$/.test(v)) out.push(v); } }
  return [...new Set(out)];
}

// text after the last " to "/" till " (so "need to book flight to delhi" -> "delhi"), stopping at from/by/time words
function lastTo(t) {
  const i = Math.max(t.lastIndexOf(" to "), t.lastIndexOf(" till ")); if (i < 0) return undefined;
  const rest = t.slice(i).replace(/^ (to|till) /, "");
  const m = rest.match(/^([^,]+?)(?= from | by | at | on | today| tomorrow| kal| aaj| (?:next|this|coming|monday|tuesday|wednesday|thursday|friday|saturday|sunday|parso|raat|subah|night|morning|evening)\b| $)/);
  return m ? m[1] : undefined;
}
function codeForm(q, prev, mem) {
  const n = IN.findNeed(q), pl = IN.findPlaces(q);
  const f = {need: n?.need || "unclear", item: n?.item || "", from: "", to: "", place: "", when: "", followup: false, src: "code"};
  if (pl.from) f.from = pl.from.name; if (pl.to) f.to = pl.to.name;
  const t = " " + q.toLowerCase() + " ", sp = placeSpans(q);
  const fromSpan = (t.match(/ (?:from|frm) ([^,]+?)(?= to | tak | near | (?:by|on|kal|aaj|today|tomorrow|tonight|monday|tuesday|wednesday|thursday|friday|saturday|sunday|parso|raat|subah|night|morning|evening)\b|$)/) || [])[1], toSpan = lastTo(t);
  if (fromSpan && sp.includes(fromSpan.trim())) f.from = fromSpan.trim();
  if (!f.from && pl.places.length === 1) { const k = pl.places[0], m2 = t.match(new RegExp(" " + k.name + " (?:to|se) ([a-z][a-z ]{2,25}?)(?= bus| train| flight| cab| on | by | kal| aaj| today| tomorrow| saturday| sunday| monday| tuesday| wednesday| thursday| friday| $)"));
    if (m2) { f.from = k.name; f.to = m2[1].trim(); } }
  if (!f.from && /airport/.test(t)) { const se = t.match(/ ([a-z][a-z ]{2,25}?) se\b/); if (se && IN.findPlaces(se[1]).places.length) { f.from = se[1].trim().split(" ").slice(-2).join(" "); f.to = "airport"; } }
  if (!f.from) { const se2 = t.match(/ ([a-z][a-z ]{2,25}?) se ([a-z][a-z ]{2,25}?)(?= bus| train| flight| cab| ke liye| $)/);
    if (se2 && IN.findPlaces(se2[1]).places.length && !/^(ghar|home|office)$/.test(se2[2].trim())) { f.from = se2[1].trim(); f.to = se2[2].trim(); } }
  const sg = t.match(/ ([a-z][a-z ]{2,30}?) se (ghar|home|office)\b/); if (!f.from && sg && f.need === "cab") { f.from = sg[1].trim(); f.to = sg[2]; }
  if (toSpan && sp.includes(toSpan.trim())) f.to = toSpan.trim();
  if (fromSpan && toSpan && t.lastIndexOf(" to ") < t.indexOf(" from ")) {   // "to delhi from mumbai"
    const fs = fromSpan.trim().split(/ (?:by|on|kal|aaj|today|tomorrow)\b/)[0], ts = toSpan.trim(); if (fs && ts) { f.from = fs; f.to = ts; } }
  if (pl.locality) f.place = pl.locality; else if (pl.city) f.place = pl.places[0].name;
  if (n?.landmark) f.place = (n.landmark + " " + (f.place || "")).trim();
  if (!["cab", "bus", "train", "flight"].includes(f.need)) {
    const span = sp.find(x => !f.place || x.includes(f.place)); if (span && (!f.place || span.length > f.place.length)) f.place = span;
    const drop = new Set(sp.join(" ").split(" "));
    let it = (f.item || "").split(" ").filter(w => !drop.has(w));
    if (/\b(south|north)\s+indian\b/.test(t) && !it.some(w => /south|north/.test(w))) it = [(t.match(/\b(south|north)\s+indian\b/) || [])[0], ...it.filter(w => w !== "indian")];
    f.item = it.join(" ").trim();
  } else f.item = (f.item || "").split(" ").filter(w => !new Set(sp.join(" ").split(" ")).has(w)).join(" ");
  return f;
}

const SYS = `You fill a form for Bubble, a helper for people in India. Read the message and choose values ONLY from the options given.
need = what they want done. item = the thing to search, 1-4 words from the message (fix spelling, Hindi food words in English, e.g. "south indian", "birthday cake", "dolo 650").
from/to = start and end of a trip. place = where, for local things (food, shops, doctors). when = a date option if one fits.
followup = true only if the message just adds details to the previous request (a place, a time, "veg", "check again").
Examples:
"cab from borivali mcd to goregaon sports club" -> need cab, item "", from "borivali mcd", to "goregaon sports club"
"need lunch south indian food from inorbit mall malad" -> need food, item "south indian", place "inorbit mall malad"
"buryani for lunch at malad today" -> need food, item "biryani", place "malad"
"kal raat pune se goa bus" -> need bus, from "pune", to "goa"
"near goregaon sports club" after a cake request -> followup true, place "goregaon sports club"
"asdfgh" -> need unclear`;

// Decide the need: the classifier model reads the message first; code's word evidence cross-checks it.
export function decideNeed(codeNeed, cls, q) {
  if (!cls) return codeNeed;
  const fn = IN.findNeed(q);
  if (fn?.strong || codeNeed === "status") return codeNeed;              // an exact word (dolo, PG, zepto, flowers) is strong evidence
  if (cls.need === "unclear") return cls.margin >= 0.03 || codeNeed === "unclear" ? "unclear" : codeNeed;
  const weak = cls.margin < 0.015;                                       // a near-tie between two needs
  if (!weak) return cls.need;                                            // the model leads (it beat word rules on fresh Hinglish)
  return codeNeed !== "unclear" ? codeNeed : cls.need;
}

export async function understand(q, {model, embed, prev, memory} = {}) {
  const code = codeForm(q, prev, memory);
  const FILL = /\b(ka|ki|ke|kya|hua|hai|batao|bata|bolo|aur|what|about|and|of|for|the|re|yaar|bhai|update|status|kaisa|kitna|options?|abhi)\b/g;
  const onlyPlace = prev && code.need === "unclear" && (IN.findPlaces(q).places.length > 0) && !IN.contentWords(q.toLowerCase().replace(FILL, " "), IN.findPlaces(q).places.map(p => p.name).join(" "));
  const shortFollow = prev && code.need === "unclear" && (q.trim().split(/\s+/).length <= 3 || onlyPlace);   // too little text to classify: it continues the last request
  if (embed && CL.ready() && !shortFollow) { try { const cls = CL.classify(await embed(q)); code.cls = cls; const nd = decideNeed(code.need, cls, q);
    if (nd !== code.need) { code.need = nd; if (!["cab", "bus", "train", "flight"].includes(nd)) { const n2 = IN.findNeed(q); code.item = code.item || (n2?.item ?? ""); } } } catch {} }
  if (!model) return finish(q, code, prev, memory);
  const places = [...new Set([...IN.findPlaces(q).places.map(p => p.name), ...placeSpans(q)])].slice(0, 8);
  const dates = (q.match(/\b(aaj|aj|today|tonight|kal|tomorrow|parso|parson|monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi) || []).map(x => x.toLowerCase());
  const P = {type: "string", enum: ["", ...places, ...(/\b(home|ghar)\b/i.test(q) ? ["home"] : []), ...(/\b(office|work)\b/i.test(q) ? ["office"] : []), ...(/airport/i.test(q) ? ["airport"] : [])]};
  const schema = {type: "object", properties: {need: {type: "string", enum: NEEDS}, item: {type: "string", maxLength: 40},
    from: P, to: P, place: P, when: {type: "string", enum: ["", ...new Set(dates)]}, followup: {type: "boolean"}}, required: ["need", "item", "from", "to", "place", "when", "followup"]};
  const ctx = prev ? `Previous request: "${prev.q}" (need ${prev.form?.need || "?"})\n` : "";
  let m = {};
  try { m = await model.json(SYS, `${ctx}${memory?.summary() ? "Known about user: " + memory.summary() + "\n" : ""}Message: "${q}"`, schema); } catch (e) { if (e.message === "NEED_MODEL") return finish(q, code, prev, memory); }
  return finish(q, crossCheck(q, m, code), prev, memory);
}

// Code checks each model choice against the typed words. Disagreement -> keep what the message supports.
export function crossCheck(q, m, code) {
  const f = {...code, src: "model"};
  const toks = new Set((q.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(IN.fixWord));
  // need: the model's need must have its own word in the message (or the code found none)
  if (m.need && NEEDS.includes(m.need)) {
    const vocab = IN.needVocab(m.need), hasWord = [...toks].some(t => vocab.has(t));
    if (hasWord || code.need === "unclear") f.need = m.need;
    if (m.need === "unclear" && code.need !== "unclear") f.need = code.need;      // code saw a clear need word
  }
  // item: words must come from the message (after spelling/Hindi fixes); else keep code's
  if (typeof m.item === "string" && m.item.trim()) {
    const iw = m.item.toLowerCase().split(/\s+/).filter(Boolean);
    const ok = iw.every(w => toks.has(w) || toks.has(IN.fixWord(w)) || Object.entries(HI_ITEM).some(([h, e]) => e === w && toks.has(h)) || /^\d+$/.test(w) && q.includes(w));
    if (ok && iw.length <= 5) f.item = m.item.toLowerCase().trim();
  }
  for (const k of ["from", "to", "place", "when"]) if (typeof m[k] === "string" && m[k]) f[k] = m[k];
  if (typeof m.followup === "boolean") f.followup = m.followup;
  return f;
}

// Fill from conversation and memory; resolve dates. Pure code.
const MODS = new Set("veg jain non spicy cheap sasta large small medium ac sleeper seater half full night raat morning subah evening shaam wali wala wale volvo non-ac only extra less more".split(" "));
const isMod = it => !!it && it.trim().split(/\s+/).every(w => MODS.has(w));
// A follow-up only adds details (a place, a time, "veg"). "ipo gmp today" has a time word but asks something new.
const DETAIL = new Set("aaj aj today kal tomorrow tonight raat abhi now jaldi night morning evening subah shaam weekend this next please pls and the a in at near for of to se ke ki ka me mein pe par wala wali wale".split(" "));
function onlyDetails(q) { const pl = new Set(IN.findPlaces(q).places.flatMap(p => String(p.name || p).toLowerCase().split(/\s+/)).concat(placeSpans(q).flatMap(x => x.split(/\s+/))));
  return (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).every(w => DETAIL.has(w) || MODS.has(w) || pl.has(w) || /^\d+$/.test(w)); }
function finish(q, f, prev, memory) {
  const t = q.toLowerCase().trim();
  const codeFollow = !!prev && (/check again|try again|^again$|retry|phir se|dobara|fir se|wrote precisely|i said|maine bola/.test(t) ||
    /^(i |main |mujhe )?(need|want|chahiye)?\s*(near|at|in|around|ke paas|paas|from)\b/.test(t) ||
    (f.need === "unclear" && t.split(/\s+/).length <= 4 && onlyDetails(q) && (IN.findPlaces(q).places.length > 0 || placeSpans(q).length > 0 || /\b(aaj|aj|today|kal|tomorrow|tonight|raat|abhi|now|veg|sleeper|ac|cheap|sasta|jaldi|night|morning|evening)\b/.test(t))) ||
    (prev?.form && f.need === prev.form.need && t.split(/\s+/).length <= 4 && !IN.findPlaces(q).places.length && (!f.item || f.item === prev.form.item || isMod(f.item))));
  f.followup = !!prev && (codeFollow || (f.followup && f.need === "unclear"));
  const placeLed = /^(i |main |mujhe )?(need|want|chahiye)?\s*(near|at|in|around|ke paas|paas|from)\b/.test(t);
  if (f.followup && placeLed && prev?.form) { f.need = prev.form.need; f.item = prev.form.item; const sp = placeSpans(q); if (sp.length && (!f.place || sp[0].includes(f.place))) f.place = sp[0]; }
  if (/check again|try again|^again$|retry|phir se|dobara|fir se|wrote precisely/.test(t) && prev?.form) return {...prev.form, followup: true, again: true};
  if (f.followup && prev?.form) {
    const p = prev.form;
    f = {...f, need: f.need === "unclear" ? p.need : f.need, item: f.item && f.need === p.need && !/^(food|cab|bus)$/.test(f.item) ? (p.item && !p.item.includes(f.item) && /^(veg|jain|non veg|spicy|cheap|sasta|large|small|medium|ac|sleeper|half|full|extra \w+)$/.test(f.item.trim()) ? `${f.item} ${p.item}`.trim() : f.item) : (f.item || p.item),
         from: f.from || p.from, to: f.to || p.to, place: f.place || p.place, when: f.when || p.when};
  }
  withMemory(f, t, memory);
  if (!f.item && f.need !== "unclear" && !["cab", "bus", "train", "flight"].includes(f.need)) f.item = IN.contentWords(q, [f.place, f.from, f.to].join(" ")) || IN.NEEDS[f.need]?.say || "";
  return f;
}

// The user's own saved facts (home, office, diet) added to a request, whoever read it: the LLM in 2.3, code before.
export function withMemory(f, t, memory) {
  const prof = memory?.profile || {};
  for (const k of ["from", "to", "place"]) { if (/^(home|ghar)$/.test(f[k]) && prof.home) f[k] = prof.home; if (/^(office|work)$/.test(f[k]) && prof.office) f[k] = prof.office; }
  if (/\b(home|ghar)\b/.test(t) && prof.home && f.need === "cab" && !f.to) f.to = prof.home;
  if (/\b(office)\b/.test(t) && prof.office && f.need === "cab" && !f.to) f.to = prof.office;
  f.memUsed = [];
  if (LOCAL.has(f.need) && !f.place) { const d = prof.home || memory?.usualArea?.(); if (d) { f.place = d; f.placeFrom = prof.home ? "your home" : "your usual area"; f.memUsed.push(prof.home ? `near your home (${d})` : `your usual area (${d})`); } }
  if (f.need === "food" && /veg|jain/.test(prof.diet || "") && !/\b(veg|jain|chicken|mutton|fish|egg)\b/.test(f.item)) { f.item = `${prof.diet === "jain" ? "jain" : "veg"} ${f.item || ""}`.trim(); f.memUsed.push(`${prof.diet === "jain" ? "Jain" : "veg"} only, as you told me`); }
  return f;
}
