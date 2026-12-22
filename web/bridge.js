// The schema bridge: the one generic layer between Bubble and any company's MCP tools.
// It reads each tool's own description of its inputs, fills them from what Bubble understood, carries IDs from one answer
// into the next tool, and never needs per-company code. New agents need only a data refresh (fieldmap.json), not a code change.
import * as FD from "./finder.js";

let FM = null;
export async function loadMap() {
  if (FM) return FM;
  try { FM = await (await fetch(new URL("./fieldmap.json", import.meta.url))).json(); } catch { FM = {map: {}, slots: {}, score: 0.5, margin: 0.1}; }
  return FM;
}
export const setMap = m => { FM = m; };   // for tests

export const typeOf = p => p?.type || (p?.anyOf || []).map(z => z.type).find(z => z && z !== "null") || "string";
export function fieldsOf(schema) {
  const props = schema?.properties || {}, req = new Set(schema?.required || []);
  return Object.entries(props).filter(([, p]) => p && typeof p === "object").map(([k, p]) => {
    const ty = typeOf(p), f = {k, p, ty, req: req.has(k), desc: p.description || "", en: p.enum || (p.anyOf || []).find(z => z.enum)?.enum};
    if (ty === "array" && typeOf(p.items) === "object" && p.items.properties) f.sub = fieldsOf(p.items);
    const pair = f.desc.match(/^\s*([A-Z])\s+or\s+([A-Z])\b/) || f.desc.match(/^\s*([a-z]{2,12})\s+or\s+([a-z]{2,12})\s*\.?\s*$/i); if (!f.en && pair) f.en = [pair[1], pair[2]];
    return f;
  });
}

// IDs: what one answer hands to the next tool
const ID_KEY = /(^|_)(id|ids|token|session|ref|reference|number|key|uuid|slug)$/i, NOT_ID = /phone|mobile|pin|postal|zip|flight_?number|whatsapp|gst|pan|aadhaar|passport|card/i;
const snake = k => String(k).replace(/([a-z0-9])([A-Z])/g, "$1_$2");   // busRef -> bus_Ref, serviceId -> service_Id
export const isId = k => ID_KEY.test(snake(k)) && !NOT_ID.test(k);
const norm = k => String(k).toLowerCase().replace(/[^a-z0-9]/g, "");
export function carryFrom(result, picked) {
  const c = {}; const add = (o, d = 0) => { if (!o || typeof o !== "object" || d > 2) return;
    for (const [k, v] of Object.entries(o)) { if (v == null) continue; if (typeof v !== "object") { if (c[k] == null) c[k] = v; } else if (!Array.isArray(v)) add(v, d + 1); } };
  if (picked) add(picked); add(typeof result === "string" ? safe(result) : result); return c;
}
const safe = s => { try { return JSON.parse(s); } catch { return null; } };
export function carried(f, carry = {}) {
  if (carry[f.k] != null) return carry[f.k];
  const nk = norm(f.k); for (const [k, v] of Object.entries(carry)) if (norm(k) === nk) return v;
  if (isId(f.k)) {   // "booking_session" <- "booking_session", "order_id" <- "id" only when it is the one id in the answer
    const tail = f.k.toLowerCase().split("_").pop(), same = Object.entries(carry).filter(([k]) => isId(k) && k.toLowerCase().split("_").pop() === tail);
    if (same.length === 1) return same[0][1];
  }
}
// A tool can start from the user's words only if every ID it requires is already known.
export const startable = (t, carry = {}) => fieldsOf(t.inputSchema).filter(f => f.req && isId(f.k)).every(f => carried(f, carry) != null);
// What can follow an answer: tools whose required IDs the answer (or the picked item) supplies. Money and delete tools never.
export function nextTools(tools, result, picked, wantAct = true, hint = "") {
  const carry = carryFrom(result, picked), text = (typeof result === "string" ? result : JSON.stringify(result || "")) + " " + hint;
  return tools.filter(t => ["read", "act"].includes(FD.kind(t))).map(t => {
    let ids = fieldsOf(t.inputSchema).filter(f => f.req && isId(f.k));
    if (!ids.length) ids = fieldsOf(t.inputSchema).filter(f => /ref$|^ref|token|session/i.test(f.k) && carried(f, picked ? carryFrom(null, picked) : carry) != null);   // the answer's (or item's) own reference, even if optional
    if (!ids.length && text.includes(t.name)) ids = fieldsOf(t.inputSchema).filter(f => isId(f.k) && carried(f, carry) != null);   // the agent's own NEXT names this tool and its IDs are in hand ("get_ticket_status with orderId")
    if (!ids.length || !ids.every(f => carried(f, carry) != null)) return null;
    if (picked && !ids.some(f => carried(f, carryFrom(null, picked)) != null)) return null;   // an item's next step must use something of that item
    let s = ids.length + (text.includes(t.name) ? 5 : 0) + (FD.kind(t) === "act" ? (wantAct ? 2 : -2) : 0) - (/cancel/i.test(t.name) ? 6 : 0);
    return {t, s};
  }).filter(Boolean).sort((a, b) => b.s - a.s).map(x => x.t);
}
export const hasDryRun = t => typeOf(t.inputSchema?.properties?.dry_run) === "boolean";

// What Bubble understood, as named slots any field can be matched to
export function slotValues(q, form = {}, contact = {}) {
  const parts = String(contact.name || "").trim().split(/\s+/).filter(Boolean);
  const amt = String(q).match(/(?:₹|rs\.?|under|below|budget|upto|up to)\s*(\d+(?:\.\d+)?)\s*(k|l|lakh|cr|crore)?\b/i);
  return {query: form.item || q, place: form.place || form.city, from: form.from, to: form.to, date: FD.dateOf(q), time: FD.timeOf(q), party: FD.partyOf(q),
    name: contact.name, first_name: parts[0], last_name: parts.length > 1 ? parts.slice(1).join(" ") : undefined, phone: contact.phone, email: contact.email,
    amount: amt ? +amt[1] * ({k: 1e3, l: 1e5, lakh: 1e5, cr: 1e7, crore: 1e7}[String(amt[2] || "").toLowerCase()] || 1) : undefined,
    pincode: (String(q).match(/\b[1-9]\d{5}\b/) || [])[0], limit: 6};
}
const fits = (f, v) => v != null && v !== "" && ((f.ty === "integer" || f.ty === "number") ? Number.isFinite(+v) : f.ty === "string" ? typeof v !== "object" : f.ty === "boolean" ? false : false);
const GUARD = /return|arriv|(^|_)end|until|expir|(^|_)to_?date|min_|max_|province|state/i;

// Meaning match for fields no rule or map knows, using the on-device model when it is loaded (no chat model).
const SV = {}; const unit = v => { let n = 0; for (const x of v) n += x * x; n = Math.sqrt(n) || 1; return v.map(x => x / n); };
async function meaningSlot(f, embed) {
  const fm = await loadMap(); if (!Object.keys(SV).length) for (const [s, d] of Object.entries(fm.slots || {})) SV[s] = unit(await embed("title: none | text: " + d));
  const v = unit(await embed("task: search result | query: " + f.k.replace(/_/g, " ") + (f.desc ? " - " + f.desc.slice(0, 180) : "")));
  const sc = Object.entries(SV).map(([s, w]) => [w.reduce((a, x, i) => a + x * v[i], 0), s]).sort((a, b) => b[0] - a[0]);
  return sc[0] && sc[0][0] >= fm.score && sc[0][0] - (sc[1]?.[0] || 0) >= fm.margin ? sc[0][1] : null;
}

// Fill a tool's fields: carried IDs and values first, then Bubble's rules, then the meaning map, then the live model.
export async function fill(t, host, {q = "", form = {}, contact = {}, carry = {}} = {}, embed = null, depth = 0) {
  const out = FD.prefill(t.inputSchema, q, {...form, contact}), fm = (await loadMap()).map?.[host]?.[t.name] || {}, sv = slotValues(q, form, contact);
  if (depth < 2) for (const [k, p] of Object.entries(t.inputSchema?.properties || {})) {   // inputs grouped inside an object ({catalog: {query, context: {...}}}): fill inside it too
    const inner = p?.properties ? p : (p?.allOf || []).find(z => z.properties) ? {type: "object", properties: Object.assign({}, ...(p.allOf || []).map(z => z.properties || {})), required: (p.allOf || []).flatMap(z => z.required || [])} : null;
    if (inner && typeOf(p) !== "array") { const sub = await fill({name: t.name, inputSchema: inner}, host, {q, form, contact, carry}, embed, depth + 1); if (Object.keys(sub).length) out[k] = {...(out[k] || {}), ...sub}; }
  }
  for (const f of fieldsOf(t.inputSchema)) {
    const c = carried(f, carry); if (c != null && (isId(f.k) || typeof c !== "object" || (Array.isArray(c) && c.every(z => typeof z !== "object")))) { out[f.k] = c; continue; }
    if (f.sub && !/passeng|travell?er|guest|attendee|people|person|member|pax|occupant|rider|patient|customer|adult|child/i.test(f.k + " " + f.desc)) continue;   // other lists of things: leave empty unless asked
    if (f.sub) {   // a list of people: one entry per person, the first filled from the user's own details
      const n = Math.min(9, Math.max(1, +(carry.adults || carry.party_size || sv.party || 1)));
      out[f.k] = Array.from({length: n}, (_, i) => { const o = {}; if (i === 0) for (const s of f.sub) { const slot = /first/i.test(s.k) ? "first_name" : /last|sur/i.test(s.k) ? "last_name" : /^(full_?)?name$/i.test(s.k) ? "name" : /email/i.test(s.k) ? "email" : /phone|mobile/i.test(s.k) ? "phone" : null; if (slot && sv[slot]) o[s.k] = sv[slot]; } return o; });
      continue;
    }
    if (out[f.k] != null || f.en) continue;
    let slot = fm[f.k]; if (!slot && embed && !GUARD.test(f.k) && !isId(f.k)) try { slot = await meaningSlot(f, embed); } catch {}
    if (slot && fits(f, sv[slot])) out[f.k] = f.ty === "integer" || f.ty === "number" ? +sv[slot] : sv[slot];
  }
  if (out.dry_run != null) delete out.dry_run;
  for (const f of fieldsOf(t.inputSchema)) if (typeof out[f.k] === "number") { if (f.p.maximum != null && out[f.k] > f.p.maximum) out[f.k] = f.p.maximum; if (f.p.minimum != null && out[f.k] < f.p.minimum) out[f.k] = f.p.minimum; }   // within the tool's own limits
  return out;
}
