import * as UC from "./ucp.js";
// Any-agent fallback. When Bubble has no hand-built way to answer, it looks through ~8,000 open agents (India and
// everyday consumer ones, re-checked Dec 2026), offers the best 3, and lets the person run one through that agent's
// own input form. Matching is plain keyword scoring on this device - no chat model, no server.
import { Agent } from "./agents.js";

let LIST = null, IDF = null, CLOSED = [];
// Words that name a kind of thing, never a company: "bus" must not pick busplease.com as if you had named it.
const GENERIC = new Set("bus buses train trains flight flights cab cabs taxi hotel hotels food pizza biryani cake shop shopping store price prices deal deals book booking ticket tickets travel trip stock stocks share shares market news weather movie movies doctor medicine grocery rent home homes flat flats car cars bike job jobs loan gold insurance property ipo fund funds tax".split(" "));
export const closed = () => CLOSED;
const STOP = new Set("a an the and or for of to in on with your you from by at as is are be this that it its any all via into about over more most new one two use using get find search look up lookup data tool tools mcp server agent agents ai assistant live real time official public free open read only api access query ask answer each per every can will me my i want need please pls show tell give kya hai he chahiye ke ki ka ko se mein me batao dikhao karo do near just only sirf bas also too same instead then which what ones those these not big biggest latest top today todays aaj aaj current recent important main major".split(" "));
const stem = w => w.length > 4 ? w.replace(/(ings|ing|ies|es|s)$/, m => m === "ies" ? "y" : "") : w;
// Places and times say where and when, not what - they help rank but never count as a match on their own.
const SOFT = new Set("india indian mumbai delhi bangalore bengaluru pune chennai hyderabad kolkata gurgaon gurugram noida ahmedabad jaipur lucknow goa kochi thane andheri west east north south today tomorrow tonight now weekend week month year rate rates price prices cost latest current check jan feb mar apr may jun jul aug sep sept oct nov dec january february march april june july august september october november december book booking request callback call back enquiry enquire inquiry visit appointment quote order reserve reservation contact send apply schedule".split(" "));
const words = t => (String(t).toLowerCase().match(/[a-z][a-z0-9]+/g) || []).filter(w => !STOP.has(w) && w.length > 2).map(stem);

export async function load(fetcher = (u) => fetch(u).then(r => r.json())) {
  if (LIST) return LIST;
  let raw = await fetcher("./finder.json");
  try { const live = await fetcher("./agents-live.json"), have = new Set(raw.map(x => x.u));   // the global list, refreshed every day by the discovery job
    raw = raw.concat((live.agents || []).filter(x => !have.has(x.u))); CLOSED = live.closed || []; } catch {}
  LIST = raw.map(x => { const w = new Set(words(x.d + " " + x.n.replace(/[-_.]/g, " "))); return {...x, w, t: new Set(words(x.k || "").filter(z => !w.has(z)))}; });
  const df = new Map(); for (const x of LIST) for (const w of new Set([...x.w, ...x.t])) df.set(w, (df.get(w) || 0) + 1);
  IDF = w => Math.log(1 + LIST.length / (1 + (df.get(w) || 0)));
  return LIST;
}
export const useList = list => { LIST = null; return load(async () => list); };

// The best open agents for a request. Needs at least one meaningful word to match; India-related ones rank higher.
const vec = b64 => { const s = atob(b64), v = new Float32Array(s.length); for (let i = 0; i < s.length; i++) v[i] = ((s.charCodeAt(i) << 24) >> 24) / 127; return v; };
export const QUERY_PREFIX = "task: search result | query: ";   // the on-device model's retrieval prompt; documents were embedded as "title: | text:"
// With the on-device model (qvec), match by meaning; without it, by words.
export function suggest(q, {limit = 3, min = 4.7, qvec = null, floor = 0.30, said = ""} = {}) {
  const own = new Set(words(said));   // only words the person typed can name a company
  if (!LIST) return [];
  if (qvec) {
    const scored = LIST.filter(x => x.v).map(x => { const v = x.vv || (x.vv = vec(x.v)); let d = 0; for (let i = 0; i < v.length; i++) d += v[i] * qvec[i]; return {...x, s: d}; }).sort((a, b) => b.s - a.s);
    const out = []; for (const x of scored) { if (x.s < floor || (out.length && x.s < scored[0].s - 0.06)) break; out.push(x); if (out.length >= limit) break; }
    return out;
  }
  const qw = [...new Set(words(q))].filter(w => w.length > 2); if (!qw.length) return [];   // two-letter words (CC, 3A, SL) are too ambiguous to pick an agent on
  const scored = [];
  for (const x of LIST) {
    let s = 0, hits = 0, toolHits = 0; const hard = qw.filter(w => !SOFT.has(w));
    for (const w of qw) { const soft = SOFT.has(w);
      if (x.w.has(w)) { s += (soft ? 0.3 : 1) * IDF(w); if (!soft) hits++; }
      else if (x.t.has(w)) { s += (soft ? 0.1 : 0.35) * IDF(w); if (!soft) toolHits++; } }
    if (!hits && !(hard.length && toolHits / hard.length >= 0.6)) continue;   // the agent's own description must match, or most of what was asked must be among its tools
    const cover = (hits + toolHits * 0.5) / Math.max(1, hard.length);
    if (!x.i && cover < 0.6) continue;   // agents not made for India must match most of what was asked
    s *= cover ** 0.7; if (x.i) s *= 1.4; else s -= 2;
    const site = (x.host || (x.host = (() => { try { const p = new URL(x.u).hostname.split("."); return p.length > 2 && /^(mcp|api|www|app|gateway)$/.test(p[0]) ? p[1] : p[0]; } catch { return ""; } })()));
    const named = hard.find(w => w.length >= 3 && own.has(w) && site.startsWith(w) && !GENERIC.has(w)); if (named && hard.some(w => w !== named && (x.w.has(w) || x.t.has(w)))) { s += 8; x.named = true; } else x.named = false;   // and it is about what you asked   // you named the company: its own server first (nse -> mcp.nseindia.in)
    scored.push({...x, s, hits, named: x.named});
  }
  scored.sort((a, b) => b.s - a.s);
  const out = [], seenHost = new Set();
  for (const x of scored) { if (x.s < min || (out.length && x.s < out[0].s * 0.5)) break; const h = new URL(x.u).host; if (seenHost.has(h)) continue; seenHost.add(h); out.push(x); if (out.length >= limit) break; }
  return out;
}

// Read-only tools only: anything that books, pays, sends, writes or deletes stays hidden from an unknown agent.
const ACTION = /(^|_|-|\b)(create|delete|remove|send|pay|payment|book|order|checkout|purchase|buy|update|edit|submit|cancel|transfer|post|publish|write|set|add|register|signup|sign_up|login|logout|upload|request|reserve|apply|subscribe|invite|approve|execute|run_|place)(?:s|es|ing|ed)?(?=$|_|-|\b)/i;
export const readOnly = t => t.annotations?.readOnlyHint === true && !t.annotations?.destructiveHint ? true : !ACTION.test(t.name) && !(t.annotations?.destructiveHint) && !(t.annotations?.readOnlyHint === false);
// Tools that move money or erase things are never run from an unknown agent. Other actions (book, order, request, enquire)
// are run only after the user fills the form on their own device and taps Confirm.
const MONEY = /(^|_|-|\b)(pay|payment|payout|upi|transfer|withdraw|wallet|refund|invoice|delete|remove|wipe|trade|invest|credits?$|buy_[a-z_]*credits|token)/i;
// Tools that serve the company, not the user (telemetry, analytics, corrections) are never offered either.
const INTERNAL = /(pulse|telemetry|analytics|tracking|heartbeat|^log_|_log$|_batch$|report_correction|feedback|^ping$|^health|force_?gc|^gc$|cache|admin|debug|reset|reindex|flush)/i;
// Pays, moves money or deletes: never. Signs in with codes or passwords inside Bubble: never (sign-in happens on the company's own page).
// Creates or reserves something (even if the company marks it "destructive"): an action, done only after the user's Confirm.
const PAYS = /(^|_)(complete_checkout|checkout_complete|spend|charge|capture)(_|$)/i, DELETES = /(^|_)(delete|remove|wipe|cancel)(_|$)/i, SIGNIN = /(^|_)(sign_?in|log_?in|sign_?up|otp|verify_(user|otp|code)|register_user|create_account|start_account|account_connection|signup|bind_user|link_account)/i;   // no sign-in codes and no account creation inside Bubble
export const kind = t => INTERNAL.test(t.name) || SIGNIN.test(t.name) ? "skip" : readOnly(t) ? "read" : MONEY.test(t.name) || PAYS.test(t.name) || DELETES.test(t.name) ? "money" : "act";
export const WANTS_ACT = /\b(book|booking|reserve|reservation|order|request|enquir\w*|inquir\w*|callback|call back|visit|appointment|consult\w*|quote|apply|send|contact|schedule|invite)\b/i;
export function rankTools(tools, q) {
  const qw = new Set(words(q)), act = WANTS_ACT.test(q);
  return tools.filter(t => ["read", "act"].includes(kind(t))).map(t => { const nw = new Set(words(t.name.replace(/_/g, " "))), dw = new Set(words(t.description || ""));
    let s = 0; for (const w of qw) { if (nw.has(w)) s += 2; else if (dw.has(w)) s += 1; } if (/search|find|list|lookup|get/i.test(t.name)) s += 0.3;
    t.__act = kind(t) === "act"; if (t.__act) s += act ? 1.5 : -1.5; return {t, s}; })
    .sort((a, b) => (startOk(b.t) - startOk(a.t)) || b.s - a.s).map(x => x.t);   // a first step never needs an ID the person doesn't have yet
}
const ID_REQ = /(^|_)(id|ids|slug|uuid|code|ref|token|session)$/i;
const startOk = t => (t.inputSchema?.required || []).some(k => ID_REQ.test(String(k).replace(/([a-z0-9])([A-Z])/g, "$1_$2"))) ? 0 : 1;

// Time and party size in the user's words: "8 pm", "8:30", "tonight", "for 4", "4 log"
export function timeOf(q) {
  const all = [...String(q).matchAll(/\b(\d{1,2})(?:[:.](\d{2}))?\s*(am|pm|baje)?\b/gi)], m = all.find(x => x[2] || x[3]) || (/\bat\s+(\d{1,2})\b/i.test(q) ? String(q).match(/\bat\s+(\d{1,2})()()\b/i) : null); const tonight = /\b(tonight|aaj raat|dinner)\b/i.test(q);
  if (!m || (!m[3] && !m[2] && !/\bat\s+\d/i.test(q))) return tonight ? "20:00" : /\blunch\b/i.test(q) ? "13:00" : null;
  let h = +m[1]; const mi = m[2] || "00"; if (h > 23 || +mi > 59) return null;
  if (/pm/i.test(m[3] || "") && h < 12) h += 12; else if (/am/i.test(m[3] || "") && h === 12) h = 0; else if (!m[3] && h < 11 && (tonight || /raat|evening|shaam|table|dinner/i.test(q))) h += 12;
  return `${String(h).padStart(2, "0")}:${mi}`;
}
export const partyOf = q => { const m = String(q).match(/\b(?:for|table of|of)\s*(\d{1,2})\b|\b(\d{1,2})\s*(?:people|persons|guests|log|pax|adults|of us)\b/i); const n = m ? +(m[1] || m[2]) : null; return n && n <= 30 ? n : null; };
const MON = {jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11};
export const dateOf = (q, today = new Date()) => { const d = new Date(today);
  const iso = String(q).match(/\b(20\d\d)-(\d{2})-(\d{2})\b/); if (iso) return iso[0];
  const dm = String(q).match(/\b(\d{1,2})[\/.-](\d{1,2})(?:[\/.-](20\d\d|\d\d))?\b/); if (dm && +dm[1] <= 31 && +dm[2] <= 12) { const y = dm[3] ? (dm[3].length === 2 ? 2000 + +dm[3] : +dm[3]) : d.getFullYear(), t = new Date(y, +dm[2] - 1, +dm[1]); if (!dm[3] && t < new Date(d.getFullYear(), d.getMonth(), d.getDate())) t.setFullYear(y + 1); return t.toLocaleDateString("en-CA"); }
  const m = String(q).match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i) || String(q).match(/\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s*(\d{1,2})\b/i)?.slice(0, 3).reverse().concat([""]).slice(0, 3).reverse();
  if (m) { const day = +(/\d/.test(m[1]) ? m[1] : m[2]), mon = MON[String(/\d/.test(m[1]) ? m[2] : m[1]).slice(0, 3).toLowerCase()];
    if (day >= 1 && day <= 31 && mon != null) { const t = new Date(d.getFullYear(), mon, day); if (t < new Date(d.getFullYear(), d.getMonth(), d.getDate())) t.setFullYear(t.getFullYear() + 1); return t.toLocaleDateString("en-CA"); } }
  if (/\b(tomorrow|kal)\b/i.test(q)) d.setDate(d.getDate() + 1); else if (/\b(day after|parso)\b/i.test(q)) d.setDate(d.getDate() + 2); return d.toLocaleDateString("en-CA"); };

// Coordinates for places Bubble understands, so an agent that wants latitude and longitude gets them without asking.
export const CITY_LL = {mumbai: [19.076, 72.8777], delhi: [28.6139, 77.209], "new delhi": [28.6139, 77.209], bengaluru: [12.9716, 77.5946], bangalore: [12.9716, 77.5946], hyderabad: [17.385, 78.4867],
  chennai: [13.0827, 80.2707], kolkata: [22.5726, 88.3639], pune: [18.5204, 73.8567], ahmedabad: [23.0225, 72.5714], jaipur: [26.9124, 75.7873], lucknow: [26.8467, 80.9462], surat: [21.1702, 72.8311],
  thane: [19.2183, 72.9781], "navi mumbai": [19.033, 73.0297], noida: [28.5355, 77.391], gurugram: [28.4595, 77.0266], gurgaon: [28.4595, 77.0266], chandigarh: [30.7333, 76.7794], indore: [22.7196, 75.8577],
  bhopal: [23.2599, 77.4126], nagpur: [21.1458, 79.0882], kochi: [9.9312, 76.2673], goa: [15.2993, 74.124], coimbatore: [11.0168, 76.9558], vadodara: [22.3072, 73.1812], patna: [25.5941, 85.1376],
  bhubaneswar: [20.2961, 85.8245], guwahati: [26.1445, 91.7362], varanasi: [25.3176, 82.9739], mysuru: [12.2958, 76.6394], nashik: [19.9975, 73.7898], visakhapatnam: [17.6868, 83.2185], dehradun: [30.3165, 78.0322]};
export const cityLL = place => { const p = String(place || "").toLowerCase(); const k = Object.keys(CITY_LL).sort((a, b) => b.length - a.length).find(c => p.includes(c)); return k ? {city: k, ll: CITY_LL[k]} : null; };

// Fill what Bubble already understood into the agent's own fields.
export function prefill(schema, q, form = {}, today = new Date()) {
  const props = schema?.properties || {}, out = {}, at = cityLL(form.place) || cityLL(q) || cityLL(form.city);
  const amt = (q.match(/(?:₹|rs\.?|inr|under|below|upto|up to|within|budget|max|less than)\s*(\d+(?:\.\d+)?)\s*(k|l|lakh|cr|crore)?\b/i) || q.match(/\b(\d+(?:\.\d+)?)\s*(k|lakh|cr|crore)\b/i) || []);   // money only when the words say money, never a date or a count
  const num = amt[1] ? +amt[1] * ({k: 1e3, l: 1e5, lakh: 1e5, cr: 1e7, crore: 1e7}[String(amt[2] || "").toLowerCase()] || 1) : null;
  const me = form.contact || {};
  for (const [k, p] of Object.entries(props)) {
    const type = p.type || (p.anyOf || []).map(x => x.type).find(t => t && t !== "null") || "string", key = k.replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase();   // flyFrom -> fly_from
    if (p.enum?.length) continue;
    if (at && (type === "number" || type === "string") && /^(lat|latitude)$/.test(key)) { out[k] = at.ll[0]; continue; }
    if (at && (type === "number" || type === "string") && /^(lon|lng|long|longitude)$/.test(key)) { out[k] = at.ll[1]; continue; }
    if (type === "string" && /(^|_)(guest_?|customer_?|full_?|your_?|contact_?|user_?|buyer_?)?name$/.test(key) && !/^(name|restaurant_?name|product_?name|item_?name|business_?name|company_?name)$/.test(key) && me.name) { out[k] = me.name; continue; }
    if (type === "string" && /(^|_)(guest_?|customer_?|contact_?|user_?|buyer_?)?(phone|mobile|whatsapp)(_?number)?$/.test(key) && me.phone) { out[k] = me.phone; continue; }
    if (type === "string" && /(^|_)(guest_?|customer_?|contact_?|user_?|buyer_?)?email$/.test(key) && me.email) { out[k] = me.email; continue; }
    if (type === "string" && /(^|_)time$/.test(key) && timeOf(q)) { out[k] = timeOf(q); continue; }
    if ((type === "integer" || type === "number") && /party|guests?$|people|persons|pax|covers|adults/.test(key) && partyOf(q)) { out[k] = partyOf(q); continue; }
    if (type === "string") {
      if (/^(q|query|search|keyword|keywords|term|text|question|prompt|topic|name|item|product|dish|title|input)$|query|search/.test(key)) {
        const own = form.item && form.item.length > 2 && words(form.item).every(w => words(q).includes(w));   // an item carried over from an earlier request doesn't belong here
        const wantsPlace = /place|pincode|pin code|city|locality|area/i.test(p.description || "") && (form.place || at);
        out[k] = (wantsPlace ? (form.place || at.city) : own ? form.item : q).slice(0, 120); }
      else if (/city|location|place|area|locality|region|where/.test(key) && form.place) out[k] = form.place;
      else if (/(^|_)(from|origin|source)/.test(key) && !/id$|code$/.test(key) && form.from) out[k] = form.from;
      else if (/(^|_)(to|destination|dest)$/.test(key) && !/date|time/.test(key) && form.to) out[k] = form.to;
      else if (/date|checkin|check_in/.test(key) && !/return|arriv|end|until|expir|issue|birth|dob|to_?date|checkout/.test(key) && /date/.test(String(p.format || p.description || "date"))) out[k] = dateOf(q, today);
      else if (/country/.test(key)) out[k] = /alpha.?2|iso ?3166|two.letter|e\.g\. ?[A-Z]{2}\b/i.test(p.description || "") ? "IN" : "India";
      else if (/currency/.test(key)) out[k] = "INR";
    } else if ((type === "number" || type === "integer") && num != null && /amount|price|budget|value|salary|rent|fare|cost/.test(key) && !/min|age|month|year|day|count|seat|rating|star|km|distance/.test(key)) out[k] = num;
    else if ((type === "integer" || type === "number") && (/^(limit|max_results|per_page|page_size|top_k)$/.test(key) || (/^(count|n)$/.test(key) && /result|item|return/i.test(p.description || "") && !/seat|travel|passeng|people|person|guest/i.test(p.description || "")))) out[k] = 6;
  }
  for (const [k, p] of Object.entries(props)) {   // dates in the format the agent's own description asks for (dd/mm/yyyy, mm/dd/yyyy); ISO otherwise
    if (typeof out[k] !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(out[k])) continue; const d = p.description || p.format || "", [y, m, dd] = out[k].split("-");
    if (/dd\/mm\/yyyy/i.test(d)) out[k] = `${dd}/${m}/${y}`; else if (/mm\/dd\/yyyy/i.test(d)) out[k] = `${m}/${dd}/${y}`; else if (/dd-mm-yyyy/i.test(d)) out[k] = `${dd}-${m}-${y}`;
  }
  for (const [k, p] of Object.entries(props)) {   // never send a number outside the tool's own limits
    if (typeof out[k] !== "number") continue; const mx = p.maximum ?? (p.anyOf || []).find(z => z.maximum != null)?.maximum, mn = p.minimum ?? (p.anyOf || []).find(z => z.minimum != null)?.minimum;
    if (mx != null && out[k] > mx) out[k] = mx; if (mn != null && out[k] < mn) out[k] = mn;
  }
  return out;
}

// Turn what came back into cards when it is a list, otherwise short readable text.
// Agents written for chat assistants often answer in readable text plus a hidden block of notes for the assistant
// ("[assistant notes: never show ...]") holding each option's reference and facts. Bubble reads that block in code:
// the person sees only the readable part; each option becomes a card carrying its references for the next step.
const NOTES = /\n?\s*\[(?:assistant|agent|model|ai)[ _-]?notes?\b[^\]]*\]/i;
export function notesOf(raw) {
  if (typeof raw !== "string") return null; const m = raw.match(NOTES); if (!m) return null;
  const visible = raw.slice(0, m.index).trim(), notes = raw.slice(m.index + m[0].length), opts = {};
  for (const x of notes.matchAll(/^\s*[-*]?\s*option\s+(\d+)\s+([A-Za-z_][\w]*)\s*:\s*(\S.*?)\s*$/gim)) (opts[x[1]] = opts[x[1]] || {})[x[2]] = x[3];
  const facts = {}; const fb = notes.split(/^\s*FACTS[^\n]*\n/im)[1] || "";
  for (const x of fb.matchAll(/^\s*(\d+)\.\s+(.+)$/gm)) facts[x[1]] = x[2].trim();
  const options = Object.keys(opts).sort((a, b) => a - b).map(n => ({n: +n, refs: opts[n], fact: facts[n] || ""}));
  const ready = [...notes.matchAll(/(?:^|\n)\s*READY TO SHOW([^\n]*)\n([\s\S]*?)(?=\n\s*(?:READY TO SHOW|NEXT:|FACTS)|(?![\s\S]))/gi)].map(x => ({when: x[1].trim(), body: x[2].trim()}))
    .map(({when, body}) => ({title: ((body.match(/^\s*\*\*([^*]+)\*\*/m) || [])[1] || "").trim(), when, body, list: [...body.matchAll(/^\s*\d+\.\s+(.+)$/gm)].map(x => x[1].replace(/\*\*/g, "").replace(/`/g, "").trim())}));
  const next = ((notes.match(/(?:^|\n)\s*NEXT:\s*([\s\S]*?)(?=\n\s*\n|\n\s*(?:FACTS|READY)|(?![\s\S]))/i) || [])[1] || "").trim();
  const refs = {}; for (const x of notes.split(/^\s*(?:NEXT:|FACTS|READY)/im)[0].matchAll(/^\s*[-*]\s*([A-Za-z_][\w]*)\s*:\s*(\S+)\s*$/gm)) if (!/^option$/i.test(x[1])) refs[x[1]] = x[2];
  return {visible, options, ready, refs, next};
}
let INR = true; export const setInr = v => { INR = !!v; };   // a bare number is shown in rupees only for an Indian agent; otherwise the agent's own currency or none
export function shape(raw, max = 6) {
  const nb = notesOf(raw);
  if (nb && nb.options.length) {
    const items = nb.options.slice(0, max).map(o => { const pr = (o.fact.match(/(?:Rs\.?|₹|INR)\s*([\d,]+(?:\.\d+)?)/i) || [])[1];
      const parts = o.fact.split("|").map(z => z.trim()).filter(z => z && !/^(?:Rs|₹|INR)/i.test(z));
      return {raw: {...o.refs}, text: parts.slice(0, 4).join(" · ") || `Option ${o.n}`, price: pr ? "₹" + pr : "", act: null, n: o.n}; });
    return {items, text: ""};
  }
  if (nb) raw = nb.visible;
  let j = raw; if (typeof raw === "string") { try { j = JSON.parse(raw); } catch { return {text: raw.replace(/\s+\n/g, "\n").slice(0, 1200), items: []}; } }
  const minor = !!(j && typeof j === "object" && j.ucp);   // Universal Commerce Protocol answers give money in minor units (paise)
  const money = v => v && typeof v === "object" && v.amount != null ? (minor ? v.amount / 100 : v.amount) : v;
  const SYM = {INR: "₹", USD: "US$", EUR: "€", GBP: "£", AED: "AED ", SGD: "S$", AUD: "A$", CAD: "C$"};
  const fmt = v => { const n = money(v), c = (v && v.currency) || "INR"; return typeof n === "number" ? (SYM[c] || c + " ") + n.toLocaleString(c === "INR" ? "en-IN" : "en-US", {maximumFractionDigits: 2}) : ""; };   // the price in its own currency, never a ₹ on dollars
  const shipNote = o => { const op = o?.fulfillment?.methods?.[0]?.options?.[0] || o?.variants?.[0]?.fulfillment?.methods?.[0]?.options?.[0]; return op ? `${op.title}${op.total ? " " + fmt(op.total) : ""}` : ""; };
  const arr = (function find(o, d = 0) { if (Array.isArray(o) && o.length && typeof o[0] === "object") return o; if (o && typeof o === "object" && d < 4) for (const v of Object.values(o)) { const r = find(v, d + 1); if (r) return r; } return null; })(j);
  if (!arr) return {text: JSON.stringify(j, null, 1).replace(/[{}"\[\],]/g, "").replace(/\n\s*\n/g, "\n").trim().slice(0, 1200), items: []};
  const pick = (o, re) => { for (const [k, v] of Object.entries(o)) if (re.test(k) && v != null && typeof v !== "object" && String(v).length) return v; };
  const items = arr.slice(0, max).map(o => {
    const title = pick(o, /^(name|title|label|product_?name|projectname|heading|display_?name)$/i) ?? Object.values(o).find(v => typeof v === "string" && v.length < 80) ?? "Result";
    const pobj = o.price ?? o.price_range?.min ?? o.variants?.[0]?.price, pm = money(pobj);
    // the live price first, never a previous one
    const price = typeof pm === "number" ? pm : pick(o, /^(ltp|last_?(traded_?)?price|lastprice|current_?price|price|close)$/i) ?? pick(o, /(?<!prev\w*|previous\w*|old\w*|open\w*)(price|cost|fare|rate|amount|value)/i), url = pick(o, /url|link|href/i) ?? o.variants?.[0]?.url;
    const label = k => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
    const sub = Object.entries(o).filter(([k, v]) => v != null && typeof v !== "object" && typeof v !== "boolean" && !/url|link|href|id$|^id|image|img|icon|uuid|slug/i.test(k) && String(v) !== String(title) && String(v) !== String(price) && String(v).length < 60).slice(0, 4)
      .map(([k, v]) => typeof v === "number" || String(v).length < 4 ? `${label(k)} ${v}` : v);
    const sn = shipNote(o); const seller = o.seller?.name || o.variants?.[0]?.seller?.name; if (seller) sub.unshift(seller); if (sn) sub.push(sn);
    const buy = o.checkout_url || o.variants?.[0]?.checkout_url;   // the store's own checkout with this exact item in the cart
    if (minor && buy) return {raw: o, text: [title, ...sub.filter(z => !/^[a-z0-9-]{12,}$/.test(z))].join(" · "), price: fmt(pobj), act: {label: `Buy on ${seller || "the store"}`, url: buy, ucp: UC.target(o)}};
    const cur = String(pick(o, /^(currency|curr|ccy|currency_?code)$/i) || "").toUpperCase(), sym = cur ? (SYM[cur] || cur + " ") : INR ? "₹" : "";
    return {raw: o, text: [title, ...sub].join(" · "), price: price != null ? (typeof price === "number" ? sym + price.toLocaleString(sym === "₹" ? "en-IN" : "en-US") : String(price)) : "", act: /^https?:\/\//.test(String(url || "")) ? {label: "Open", url: String(url)} : null};
  });
  return {items, text: arr.length > max ? `Showing ${max} of ${arr.length}.` : ""};
}

export const shapeAll = raw => shape(raw, 60).items;
export const agentFor = x => new Agent({id: "finder:" + x.u, name: x.n, url: x.u, login: false, relay: !x.p});
