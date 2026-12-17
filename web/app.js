// Bubble screen. Understanding, memory and choices run on this device; only the agent doing the job sees the request.
import { Wllama } from "./vendor/wllama/index.js";
import * as C from "./core.js";
import * as CL from "./classify.js";
import { Memory } from "./memory.js";
import * as AG from "./agents.js";
import * as F from "./flows.js";
import * as FD from "./finder.js";

const CFG = Object.assign({relay: ""}, window.BUBBLE_CONFIG || {});
const WASM = {default: "./vendor/wllama/wasm/wllama.wasm"};
const EARS = {id: "ears", label: "the understanding download", url: "/m/embeddinggemma.gguf"};
const $ = s => document.querySelector(s), out = $("#out"), inp = $("#in");
const store = {getItem: k => { try { return localStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => { try { localStorage.setItem(k, v); } catch {} }};
const memory = new Memory(store);
AG.useStore(store); AG.setRelay(CFG.relay);
const pref = {get: k => { try { return JSON.parse(store.getItem(k)); } catch { return null; } }, set: (k, v) => store.setItem(k, JSON.stringify(v))};
const el = (tag, cls, text) => { const d = document.createElement(tag); if (cls) d.className = cls; if (text != null) d.textContent = text; return d; };
const scroll = () => out.lastChild?.scrollIntoView({block: "end"});
function say(text, cls = "") { const d = el("div", "line " + cls, text); out.appendChild(d); scroll(); return d; }
function link(label, url, onclick) { const a = el("a", "btn", label + " ↗"); a.href = url; a.target = "_blank"; a.rel = "noopener"; if (onclick) a.onclick = onclick; return a; }
function button(parent, text, fn, cls) { const b = el("button", cls || "", text); b.type = "button"; b.onclick = fn; parent.appendChild(b); return b; }
function linkButtons(links) { const d = el("div", "line"); for (const l of links) d.appendChild(link(`Open ${l.name}`, l.url, () => memory.tapped(l.name))); out.appendChild(d); scroll(); }

// ---- examples that work anywhere; each is shown only if its agent answers right now
const EXAMPLES = [
  {q: "Flights Delhi to Dubai tomorrow", agent: "paytm"},
  {q: "Best price for Sony WH-1000XM5", agent: "cheapest"},
  {q: "Trains Mumbai to Ahmedabad tomorrow", agent: "yaanmitra"},
  {q: "Pizza in Koramangala, Bangalore", agent: "indiarestros"},
  {q: "2 BHK on rent in Andheri West under 70k", agent: "squareyards"},
  {q: "Under construction projects in Powai", agent: "squareyards"},
  {q: "kal pune se goa bus", agent: "paytm"},
];
const healthy = {};
async function checkAgents() {
  await Promise.all([...new Set(EXAMPLES.map(e => e.agent))].map(async id => {
    const a = AG.AGENTS.find(x => x.id === id); try { await new AG.Agent(a).open(); healthy[id] = true; } catch { healthy[id] = false; } }));
}
function chips(container) {
  const row = el("div", "chips");
  for (const e of EXAMPLES.filter(e => healthy[e.agent] !== false).slice(0, 6)) button(row, e.q, () => handle(e.q), "chip");
  container.appendChild(row); scroll();
}

// ---- results as cards, with a line that shows how Bubble got them
let lastItems = [];
function card(it) {
  const q0 = lastQ;
  const parts = String(it.text).split(" · "), c = el("div", "card"), main = el("div", "main"), side = el("div", "side");
  const name = el("div", "name"); if (it.veg) name.appendChild(el("span", "veg")); name.appendChild(document.createTextNode(parts[0]));
  main.append(name); if (parts.length > 1) main.append(el("div", "sub", parts.slice(1).join(" · ")));
  if (it.price) side.append(el("span", "price", it.price));
  if (it.act?.book) button(side, "Book table", () => bookTable(it.act.book, q0));
  else if (it.act?.url) side.append(link(it.act.label, it.act.url));
  c.append(main, side); return c;
}
function trace(r, L, ms) {
  const bits = L.a2a ? ["understood on this device", `handed "${L.sent}" to ${L.by.replace(" (A2A)", "")}'s agent over A2A`, `it chose how to answer`]
    : [`understood on this device in ${Math.max(1, r.msUnderstand || 0)} ms`, `asked ${L.by}'s agent`];
  if (L.stats?.checked) bits.push(`${L.stats.checked} options checked${L.stats.removed ? `, ${L.stats.removed} junk listings removed` : ""}`);
  bits.push(`answer in ${(ms / 1000).toFixed(1)} s`, "nothing stored on Bubble's servers");
  say("How Bubble did this: " + bits.join(" · "), "trace");
}
function showLive(r, ms) {
  const L = r.live; lastItems = (L.items || []).filter(x => x.act);
  if (r.form?.memUsed?.length) say("Using: " + r.form.memUsed.join(", "), "using");
  if (L.title) out.appendChild(el("div", "rtitle", L.title));
  if (L.text) say(L.text, "bot");
  for (const it of L.items || []) out.appendChild(card(it));
  if (L.note) say(L.note, "dim");
  if (L.items?.length) trace(r, L, ms);
  if (lastItems.length > 1) say(L.kind === "property" ? "Say 'open 2' to see one on the listing site." : "Say 'book 2' or 'cheapest' to pick one.", "dim");
  lastKind = L.kind || "";
  scroll();
}
let lastKind = "";
const ORD = {first: 1, pehla: 1, pehli: 1, "1st": 1, second: 2, dusra: 2, dusri: 2, "2nd": 2, third: 3, teesra: 3, "3rd": 3, last: -1, cheapest: "c", sasta: "c", sabse: "c"};
function pickFromLast(q) {           // "book", "book 2", "pehla wala book karo", "cheapest one" -> that result from the last answer
  const t = q.toLowerCase().trim();
  if (!lastItems.length || !/^(book|order|buy|add|le lo|karo|confirm|go ahead|open)\b|\b(book|order|buy) (karo|kar do|it|this|that)\b|\b(wala|wali|one|number|no\.?)\b|^\d$|^cheapest$/.test(t)) return null;
  const rest = t.replace(/\b(book|order|buy|add|le|lo|karo|kar|do|confirm|go|ahead|open|it|this|that|wala|wali|wale|one|number|no|the|please|pls|ye|yeh|isko|usko|first|pehla|pehli|second|dusra|dusri|third|teesra|last|cheapest|sasta|sabse|1st|2nd|3rd|\d)\b/g, "").replace(/[^\p{L}]/gu, "");
  if (rest) return null;                                   // "night wali sleeper" has its own words: a refinement, not a pick
  let n = (t.match(/\b(\d)\b/) || [])[1];
  if (!n) for (const [w, v] of Object.entries(ORD)) if (new RegExp("\\b" + w + "\\b").test(t)) { n = v; break; }
  const withPrice = lastItems.map(x => ({x, p: +String(x.price).replace(/[^\d]/g, "")}));
  const it = n === "c" ? withPrice.sort((a, b) => a.p - b.p)[0]?.x : n === -1 ? lastItems.at(-1) : lastItems[(+n || 1) - 1];
  return it ? {it, guessed: !n} : null;
}

// ---- the one optional download: better understanding of casual messages, offered after Bubble has shown what it does
let ears = null;
const embed = async t => (await ears.createEmbedding({input: CL.PREFIX + t})).data[0].embedding;
async function loadEars(silent) {
  const bar = silent ? null : say("Downloading… 0%", "dim"); pref.set("bubble.loading", "ears");
  if (!CL.ready()) CL.loadVectors(await (await fetch("./need_vectors.json")).json());
  const w = new Wllama(WASM, {suppressNativeLog: true, allowOffline: true});
  try { await w.loadModelFromUrl(new URL(EARS.url, location.href).href, {embeddings: true, pooling_type: "mean", n_ctx: 512,
      progressCallback: ({loaded, total}) => { if (bar) bar.textContent = `Downloading… ${Math.round(loaded / total * 100)}%`; }}); }
  catch (e) { pref.set("bubble.loading", null); if (bar) bar.textContent = /Quota|space/i.test(e.message) ? "This browser won't let Bubble save it (private browsing or storage full). Bubble still works without it." : "The download didn't finish. Bubble still works without it - try again later on Wi-Fi."; throw e; }
  pref.set("bubble.loading", null); pref.set("bubble.ears", true); ears = w;
  if (bar) bar.textContent = "Done. Bubble now understands casual messages, Hinglish and typos better - offline, on this device.";
}
function offerDownload() {
  if (ears || pref.get("bubble.offered")) return; pref.set("bubble.offered", true);
  const d = say("Tip: a one-time 0.3 GB download helps Bubble understand casual messages, Hinglish and typos. It stays on this device. Best on Wi-Fi.", "dim");
  button(d, "Download (0.3 GB)", async () => { d.remove(); try { await loadEars(); } catch {} });
}

// ---- conversation: one request at a time; newest wins
let lock = Promise.resolve(), current = 0, lastQ = ""; window.__busy = 0;
const friendly = e => /fetch|network|Load failed|timed? ?out/i.test(e.message) ? "Couldn't reach the app's agent just now - check your connection and try again." : "Something went wrong on Bubble's side. Try rephrasing, or tap Feedback below.";
async function handle(q) {
  q = q.trim(); if (!q) return;
  say("> " + q, "me"); const prevQ = lastQ; lastQ = q;
  if (/^privacy$/i.test(q)) return openPanel("privacy");
  if (/^(why|about|why bubble|what is (this|bubble))\??$/i.test(q)) return openPanel("why");
  if (/^(help|what can you do|kya kar sakte( ho)?)\??$/i.test(q)) { say("Ask for something you'd otherwise open an app for. Bubble asks the companies' own agents and shows live answers here. Live today:", "bot"); chips(out); return; }
  const cm = q.match(/^connect\s+(.+)$/i);
  if (cm) { const want = cm[1].toLowerCase().replace(/[^a-z0-9 ]/g, ""), a = AG.AGENTS.find(x => x.login && (x.name.toLowerCase().includes(want) || x.id === want.replace(/ /g, "")));
    if (!a) { say(`Bubble doesn't know an app called "${cm[1]}" that needs connecting. Apps you can connect: ${AG.AGENTS.filter(x => x.login && AG.usable(x)).map(x => x.name).join(", ")}.`, "bot"); return; }
    if (!AG.usable(a)) { say(`${a.name} only lets apps it has approved connect, so Bubble can't connect it yet.`, "bot"); return; }
    say(`Asking ${a.name} to open its own sign-in page. Bubble never sees your password; the access stays on this device.`, "bot");
    try { location.href = await AG.startConnect(a, "/"); } catch (e) { say(`${a.name} said: ${e.message}`, "bot"); }
    return; }
  if (/^(disconnect|logout|log out)\b/i.test(q)) { AG.AGENTS.forEach(AG.disconnect); say("Disconnected every app. Bubble holds no app access on this device.", "bot"); return; }
  const pick = pickFromLast(q);
  if (pick && pick.it.act?.book) { bookTable(pick.it.act.book, prevQ || q); return; }
  if (pick) {
    const {it, guessed} = pick, d = say(`${guessed ? "The first one" : "This one"}: ${it.text} ${it.price || ""}\n${lastKind === "property" ? "It opens the listing on the site that has it - contact the owner or builder there, and never pay a token amount before visiting." : "Bubble can't log in or pay for you, so it opens the exact page - you finish there (seat, details, payment)."}${guessed ? (lastKind === "property" ? " Want another? Say 'open 2'." : " Want another? Say 'book 2' or 'cheapest'.") : ""}`, "bot");
    if (it.act?.url) d.appendChild(el("br")), d.appendChild(link(it.act.label, it.act.url));
    return;
  }
  const my = ++current; window.__busy++;
  const prev = lock; let release; lock = new Promise(r => release = r); await prev;
  const status = say("Understanding…", "dim"), t0 = performance.now(); let shown = false;
  try {
    const r = await C.handle(q, {embed: ears ? embed : null, model: null, memory, relay: CFG.relay, approve: askApproval,
      log: m => { status.textContent = /asking|checking/i.test(m) ? m.replace(/^asking (.+)…$/, "Asking $1's agent…").replace(/^checking prices…$/, "Checking prices across stores…") : status.textContent; },
      onQuick: o => { if (my !== current) return; status.remove(); say(o.text, "bot"); linkButtons(o.links); shown = true; }});
    status.remove();
    if (r.live && r.kind !== "connect") { showLive(r, performance.now() - t0); if (r.live.items?.length) offerDownload(); return; }
    const unclear = /couldn't tell|didn't get/i.test(r.text || ""), canOffer = r.kind !== "refused" && r.kind !== "help" && !/^(memory|forget|remember)/i.test(q);
    if (!shown && !(unclear && canOffer)) { say(r.text || "", r.kind === "refused" ? "err" : "bot"); if (r.links?.length) linkButtons(r.links); }
    const offered = canOffer ? await offerAgents(q, r.form || {}, r.kind === "links" && !["finance", "status"].includes(r.form?.need) && !FD.WANTS_ACT.test(q)) : false;
    if (!offered && unclear && canOffer && !shown) say(r.text || "", "bot");
    if (!offered && (r.kind === "help" || unclear)) chips(out);
  } catch (e) { status.remove(); say(friendly(e), "err"); }
  finally { window.__busy--; release(); }
}


// ---- doing, not just finding: a company's action tool runs only after the user fills its form here and taps Confirm.
// Name, phone and email are typed on this device, kept only in this browser if the user ticks "remember", and go only to that company.
const contact = {get: () => pref.get("bubble.contact") || {}, set: v => pref.set("bubble.contact", v)};
const PERSONAL = /name|phone|mobile|whatsapp|email|address/i;
const OPEN_KEYS = /whatsapp|wa_?url|tel_?url|mailto|payment|pay_?url|checkout|booking_?url|order_?url|confirm_?url|ticket|link|url/i;
function resultButtons(raw, who) {
  let j = raw; try { j = typeof raw === "string" ? JSON.parse(raw) : raw; } catch { return false; }
  const found = []; (function walk(o, d = 0) { if (!o || typeof o !== "object" || d > 4) return; for (const [k, v] of Object.entries(o)) {
    if (typeof v === "string" && /^(https?:|tel:|mailto:|upi:)/.test(v) && OPEN_KEYS.test(k) && !/image|photo|img|icon|directions|website|restaurant_?url|^url$/i.test(k)) found.push([k, v]); else if (typeof v === "object") walk(v, d + 1); } })(j);
  const lab = (k, v) => /^tel:/.test(v) ? "Call" : /wa\.me|whatsapp/i.test(k + v) ? "WhatsApp" : /^mailto:/.test(v) ? "Send email" : /pay|checkout/i.test(k) ? "Pay on their page" : /ticket|pdf/i.test(k) ? "Ticket" : "Open";
  if (!found.length) return false;
  const d = el("div", "line"); const seen = new Set(); for (const [k, v] of found) { const l = lab(k, v); if (seen.has(l)) continue; seen.add(l); d.appendChild(link(l, v)); } out.appendChild(d); scroll(); return true;
}
// One form for any action tool: fields pre-filled from what Bubble understood, a plain summary of exactly what will be sent and to whom, then Confirm.
function actForm(ag, t, pre, who, after, done) {
  const box = el("div", "fform"); (after || out.lastChild).after ? (after || out.lastChild).after(box) : out.appendChild(box);
  const props = t.inputSchema?.properties || {}, req = new Set(t.inputSchema?.required || []), me = contact.get();
  box.append(el("div", "tname", `${who}: ${t.title || t.name.replace(/_/g, " ")}`));
  const fields = el("div"); box.append(fields);
  for (const k of Object.keys(props).filter(k => !/^(agent_?name|agent|client|source|utm)/i.test(k)).sort((a, b) => req.has(b) - req.has(a)).slice(0, 10)) {
    const p = props[k], ty = p.type || (p.anyOf || []).map(z => z.type).find(z => z && z !== "null") || "string";
    if (/^id$|_id$|^rid$/i.test(k) && pre[k] != null) { const h = el("input"); h.type = "hidden"; h.value = pre[k]; h.dataset.k = k; h.dataset.t = ty; fields.append(h); continue; }
    fields.append(el("label", "", `${k.replace(/_/g, " ")}${req.has(k) ? " *" : ""}${p.description && !PERSONAL.test(k) ? " - " + p.description.slice(0, 80) : ""}`));
    let inp; if (p.enum) { inp = el("select"); p.enum.forEach(v => { const o = el("option", "", String(v)); o.value = v; inp.appendChild(o); }); }
    else if (ty === "boolean") { inp = el("input"); inp.type = "checkbox"; }
    else { inp = el("input"); inp.type = /email/i.test(k) ? "email" : /phone|mobile|whatsapp/i.test(k) ? "tel" : /^date$|_date$/i.test(k) ? "date" : ty === "integer" || ty === "number" ? "number" : "text"; }
    const v = pre[k] ?? (/name/i.test(k) && !/restaurant|product|item/i.test(k) ? me.name : /phone|mobile|whatsapp/i.test(k) ? me.phone : /email/i.test(k) ? me.email : undefined);
    if (v != null) { if (inp.type === "checkbox") inp.checked = !!v; else inp.value = Array.isArray(v) ? v.join(", ") : v; } inp.dataset.k = k; inp.dataset.t = ty; fields.append(inp);
  }
  const keep = el("label", "keep"), cb = el("input"); cb.type = "checkbox"; cb.checked = !!me.name; keep.append(cb, document.createTextNode(" Remember my name, phone and email on this device only"));
  box.append(keep);
  const row = el("div", "row"); box.append(row);
  button(row, "Review", () => {
    const args = {}; for (const i of fields.querySelectorAll("input,select")) { if (i.type === "checkbox") { if (i.checked) args[i.dataset.k] = true; continue; } const v = i.value.trim(); if (v === "") continue;
      args[i.dataset.k] = i.dataset.t === "integer" || i.dataset.t === "number" ? Number(v) : i.dataset.t === "array" ? v.split(",").map(z => z.trim()).filter(Boolean) : v; }
    const missing = [...req].filter(k => args[k] == null && props[k]); if (missing.length) { say(`Fill in: ${missing.map(k => k.replace(/_/g, " ")).join(", ")}`, "err"); return; }
    if (cb.checked) contact.set({name: Object.entries(args).find(([k]) => /name/i.test(k) && !/restaurant|product|item/i.test(k))?.[1] || me.name, phone: Object.entries(args).find(([k]) => /phone|mobile|whatsapp/i.test(k))?.[1] || me.phone, email: Object.entries(args).find(([k]) => /email/i.test(k))?.[1] || me.email});
    else contact.set({});
    row.innerHTML = "";
    const sum = el("div", "line ask", `This goes only to ${who}, nowhere else:\n` + Object.entries(args).filter(([k]) => !/^id$|_id$|^rid$/i.test(k)).map(([k, v]) => `${k.replace(/_/g, " ")}: ${v}`).join("\n") + `\nBubble's servers see nothing and keep nothing.`); box.append(sum);
    const r2 = el("div", "row"); box.append(r2);
    button(r2, "Confirm and send", async () => {
      r2.innerHTML = ""; const w = say(`Sending to ${who}…`, "dim"), t0 = performance.now();
      try { const raw = await ag.m.call(t.name, args); w.remove();
        if (/^ERROR:/.test(raw)) { say(`${who} said: ${raw.slice(7, 300)}`, "err"); return; }
        done ? done(raw) : (() => { const res = FD.shape(raw); if (res.text) say(res.text, "bot"); })();
        resultButtons(raw, who);
        say(`How Bubble did this: understood on this device · you filled and confirmed the form here · sent once to ${who}'s own agent with tool "${t.name}" · ${((performance.now() - t0) / 1000).toFixed(1)} s · nothing stored on Bubble's servers`, "trace");
      } catch (e) { w.textContent = `${who}'s agent didn't answer (${e.message.slice(0, 80)}). Nothing was sent twice - try again.`; }
    });
    button(r2, "Edit", () => { sum.remove(); r2.remove(); box.remove(); actForm(ag, t, args, who, after, done); });
    scroll();
  });
  button(row, "Cancel", () => { box.remove(); say("Cancelled. Nothing was sent.", "dim"); });
  scroll(); return box;
}

// Book a table: IndiaRestros checks the restaurant is open and how it takes bookings, then sends your request after you confirm.
async function bookTable(b, q) {
  const st = say(`Checking ${b.name}…`, "dim"), ag = F.restroAgent();
  try { await ag.open(); } catch (e) { st.textContent = `IndiaRestros didn't answer just now (${e.message.slice(0, 80)}).`; return; }
  const party = FD.partyOf(q) || 2, time = FD.timeOf(q) || "20:00", date = FD.dateOf(q);
  let o = {}; try { o = JSON.parse(await ag.m.call("get_booking_options", {id: b.rid, party_size: party, date, time})); } catch {}
  const ch = o.channels || {}, tc = o.timings_check || {};
  if (ch.delivery_only) { st.textContent = `${b.name} is a delivery kitchen - no tables to book. Pick another place.`; return; }
  st.textContent = `${b.name}${tc.day_hours ? ` · open ${tc.day_hours} on ${tc.requested_day}` : ""}${tc.status && /closed/i.test(tc.status) ? " · looks closed then - pick another time" : ""}.` +
    (ch.can_email_book ? " It takes bookings by email: IndiaRestros sends your request and the restaurant replies to you." : " It takes bookings on WhatsApp or phone: Bubble prepares the message, you send it.");
  const t = (ag.list || []).find(x => x.name === "request_table_booking"); if (!t) { st.textContent += " Booking isn't available from IndiaRestros right now."; return; }
  const schema = JSON.parse(JSON.stringify(t.inputSchema)); if (ch.can_email_book) schema.required = [...new Set([...(schema.required || []), "guest_email", "guest_phone"])];
  else { delete schema.properties.guest_email; delete schema.properties.guest_phone; }
  actForm(ag, {...t, inputSchema: schema, title: `book a table at ${b.name}`}, {id: b.rid, party_size: party, date, time}, "IndiaRestros", st, raw => {
    let j = {}; try { j = JSON.parse(raw); } catch {}
    if (/email_sent/i.test(j.delivery_status || raw)) say(`Request sent to ${b.name}. They'll reply to your email or call you to confirm - the table is booked once they confirm.`, "bot");
    else if (j.whatsapp_url || j.channels?.whatsapp_url || /wa\.me/.test(raw)) say(`${b.name} confirms bookings on WhatsApp. Tap WhatsApp - your message is ready, just press send. Or call them.`, "bot");
    else say(FD.shape(raw).text || "Done.", "bot");
  });
}

// ---- any open agent: when Bubble has no built-in way, offer the open Indian agents that match, and run one through its own form
const nice = n => n.replace(/^(mcp|server|api)$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, c => c.toUpperCase()).trim();
const host = u => new URL(u).host.replace(/^(www|mcp|api)\./, "");
async function offerAgents(q, form, strict) {   // strict: Bubble already gave app links, so only add agents that match clearly
  if (q.length < 3) return false;
  try { await FD.load(); } catch { return false; }
  let qvec = null; if (ears) try { qvec = (await ears.createEmbedding({input: FD.QUERY_PREFIX + q})).data[0].embedding; } catch {}
  const found = FD.suggest(q, strict ? {qvec, floor: 0.38, min: 9} : {qvec}); if (!found.length) return false;
  say("No built-in way for this yet. These open agents might help - Bubble runs them through their own form:", "dim");
  for (const x of found) {
    const c = el("div", "card fcard"), main = el("div", "main"), side = el("div", "side");
    main.append(el("div", "name", nice(x.n) || host(x.u)), el("div", "sub", x.d), el("div", "why", host(x.u)));
    button(side, "Try", () => { c.querySelector("button").disabled = true; tryAgent(x, q, form, c); });
    c.append(main, side); out.appendChild(c);
  }
  scroll(); return true;
}
async function tryAgent(x, q, form, after) {
  const st = say(`Opening ${nice(x.n) || host(x.u)}'s agent…`, "dim"), ag = FD.agentFor(x);
  try { await ag.open(); } catch (e) { st.textContent = `${host(x.u)}'s agent didn't answer just now (${e.message.slice(0, 80)}).`; return; }
  const tools = FD.rankTools(ag.list || [], q);
  if (!tools.length) { st.textContent = `${host(x.u)}'s agent only offers tools that move money or erase things. Bubble never runs those.`; return; }
  st.remove();
  const box = el("div", "fform"); after.after(box);
  const sel = el("select"); tools.slice(0, 8).forEach((t, i) => { const o = el("option", "", `${t.__act ? "✋ " : ""}${t.name.replace(/_/g, " ")}${t.description ? " - " + t.description.slice(0, 70) : ""}`); o.value = i; sel.appendChild(o); });
  const fields = el("div");
  box.append(el("div", "tname", `${nice(x.n) || host(x.u)} can do this (✋ = sends your details only after you confirm):`), sel, fields);
  const draw = () => {
    fields.innerHTML = ""; const t = tools[+sel.value], props = t.inputSchema?.properties || {}, req = new Set(t.inputSchema?.required || []), pre = FD.prefill(t.inputSchema, q, form);
    const keys = Object.keys(props).sort((a, b) => req.has(b) - req.has(a)).slice(0, 8);
    const llKeys = keys.filter(k => /^(lat|latitude|lon|lng|long|longitude)$/i.test(k));
    if (llKeys.length === 2 && pre[llKeys[0]] == null) {   // ask for a city, not coordinates
      const cs = el("select"); cs.appendChild(el("option", "", "Pick your city"));
      Object.keys(FD.CITY_LL).filter(c => !["new delhi", "gurgaon", "bangalore"].includes(c)).forEach(c => { const o = el("option", "", c.replace(/\b\w/g, z => z.toUpperCase())); o.value = c; cs.appendChild(o); });
      cs.onchange = () => { const ll = FD.CITY_LL[cs.value]; if (!ll) return; for (const k of llKeys) fields.querySelector(`[data-k="${k}"]`).value = /^lat/i.test(k) ? ll[0] : ll[1]; };
      fields.append(el("label", "", "Your city"), cs);
    }
    for (const k of keys) {
      const p = props[k], lab = el("label", "", `${k.replace(/_/g, " ")}${req.has(k) ? " *" : ""}${p.description ? " - " + p.description.slice(0, 90) : ""}`), en = p.enum || (p.anyOf || []).find(z => z.enum)?.enum;
      let inp; if (en) { inp = el("select"); if (!req.has(k)) { const o0 = el("option", "", "Any"); o0.value = ""; inp.appendChild(o0); } en.forEach(v => { const o = el("option", "", String(v)); o.value = v; inp.appendChild(o); }); }
      else { inp = el("input"); const ty = p.type || (p.anyOf || []).map(z => z.type).find(z => z && z !== "null"); inp.type = ty === "number" || ty === "integer" ? "number" : ty === "boolean" ? "checkbox" : "text"; inp.placeholder = String(p.default ?? p.examples?.[0] ?? ""); }
      if (pre[k] != null) { if (inp.type === "checkbox") inp.checked = !!pre[k]; else inp.value = pre[k]; }
      inp.dataset.k = k; inp.dataset.t = (p.type || (p.anyOf || []).map(z => z.type).find(z => z && z !== "null") || "string"); fields.append(lab, inp);
    }
  };
  sel.onchange = draw; draw();
  const row = el("div", "row"); box.append(row);
  button(row, "Run", async () => {
    const t = tools[+sel.value], args = {};
    if (t.__act) { box.remove(); actForm(ag, t, FD.prefill(t.inputSchema, q, {...form, contact: contact.get()}), nice(x.n) || host(x.u), after); return; }
    for (const i of fields.querySelectorAll("input,select")) { const v = i.type === "checkbox" ? i.checked : i.value.trim(); if (v === "" || v == null) continue;
      args[i.dataset.k] = i.dataset.t === "number" || i.dataset.t === "integer" ? Number(v) : i.dataset.t === "boolean" ? !!v : i.dataset.t === "array" ? String(v).split(",").map(s => s.trim()) : v; }
    const missing = (t.inputSchema?.required || []).filter(k => args[k] == null); if (missing.length) { say(`Fill in: ${missing.join(", ")}`, "err"); return; }
    const w = say(`Asking ${host(x.u)}'s agent…`, "dim"), t0 = performance.now();
    try { const raw = await ag.m.call(t.name, args); w.remove();
      if (/^ERROR:/.test(raw)) { say(`${host(x.u)} said: ${raw.slice(7, 300)}`, "err"); return; }
      const res = FD.shape(raw); for (const it of res.items) out.appendChild(card(it)); if (res.text) say(res.text, res.items.length ? "dim" : "bot");
      say(`How Bubble did this: understood on this device · matched ${host(x.u)}'s open agent from ${(await FD.load()).length} Indian agents · ran its own tool "${t.name}" · answer in ${((performance.now() - t0) / 1000).toFixed(1)} s · nothing stored on Bubble's servers`, "trace");
      scroll();
    } catch (e) { w.textContent = `${host(x.u)}'s agent didn't answer (${e.message.slice(0, 80)}).`; }
  });
  scroll();
}
function askApproval(a) {
  return new Promise(res => {
    const d = say(a.ask ? `${a.agent} asks: ${a.ask}` : `Approve? ${a.tool} on ${a.server}`, "ask");
    button(d, "Yes", () => { d.remove(); res(true); }); button(d, "No", () => { d.remove(); res(false); });
  });
}

// ---- panels: Why Bubble, Privacy, Memory (inside the page; closing returns to the chat)
const LIVE_NOTE = {paytm: "live flights and buses", yaanmitra: "trains with seat status", cheapest: "product prices across Indian stores", indiarestros: "dishes and menu prices near you",
  squareyards: "flats to rent or buy, new projects with RERA numbers and registered sale prices", avnester: "stamp duty and registration estimates"};
const AGTABLE = AG.AGENTS.map(a => !a.login ? `<tr><td>${a.name}</td><td class="ok">open</td><td>${LIVE_NOTE[a.id] || "agent is open; Bubble answers with it as these requests are added"}</td></tr>`
  : !AG.usable(a) ? `<tr><td>${a.name}</td><td class="wait">approval needed</td><td>agent exists; only apps it approves may connect</td></tr>`
  : `<tr><td>${a.name}</td><td class="ok">sign in</td><td>say "connect ${a.name.toLowerCase()}" to link your own account</td></tr>`).join("") +
  `<tr><td>Uber, Ola, Rapido, IRCTC, NoBroker, MagicBricks, 99acres, Housing.com</td><td class="no">none</td><td>no agent outside apps can call - Bubble opens the app with your request filled in</td></tr>`;
const WHY = `<h2>Why Bubble</h2>
<p>Today every task means opening a different app. Bubble is the opposite: one personal agent that understands what you want, then asks the companies' own agents - over open standards (MCP and A2A) - and brings the answers back to you.</p>
<p>Bubble runs on your device. Understanding and memory stay here; each company sees only the request it needs. No account, no server storing your data.</p>
<h3>How a request flows</h3>
<div class="flow">You type ─▶ Bubble on your device
           ├ guard (money, unsafe asks)
           ├ understand (small on-device model + code)
           ├ remember (only on this device)
           └ route ─▶ the company's agent (MCP / A2A)
                         └ live results ─▶ checked, junk removed ─▶ you tap to finish</div>
<h3>Which companies' agents Bubble can talk to today</h3>
<table class="map">
${AGTABLE}
</table>
<h3>What building it taught</h3>
<ul>
<li>Open standards don't mean open access. Who an agent can call is decided by partnerships, not code.</li>
<li>The open agents are mid-sized players hungry for demand; market leaders gate theirs.</li>
<li>Showing information isn't enough - people judge by the finished job.</li>
<li>Not everything needs a big model: code handles dates, money and places; a small on-device model handles meaning.</li>
<li>Guardrails, memory, routing and prompts work best as separate blocks - easier to test, cheaper to run.</li>
<li>Conversation memory, habits and things you tell it are three different memories, and each needs your control.</li>
</ul>
<p class="dim">Built by <a href="https://www.linkedin.com/in/connectswapnil" target="_blank" rel="noopener">Swapnil Shah</a> as an experiment. Feedback welcome: connectswapnil@gmail.com</p>`;
async function openPanel(which) {
  const p = $("#panel"), body = $("#pbody");
  if (which === "why") body.innerHTML = WHY;
  else if (which === "privacy") { body.innerHTML = "<p class='dim'>Loading…</p>";
    try { const h = await (await fetch("./privacy.html")).text(); const doc = new DOMParser().parseFromString(h, "text/html"); doc.querySelectorAll("a[href='./']").forEach(a => a.remove()); body.innerHTML = doc.body.innerHTML; }
    catch { body.innerHTML = "<p>Couldn't load the privacy notice. Open bubble.connectswapnil.workers.dev/privacy.html</p>"; } }
  else { body.innerHTML = "<h2>What Bubble remembers</h2>"; body.appendChild(el("p", "", memory.describe()));
    body.appendChild(el("p", "dim", "All of it is stored only in this browser on this device.")); button(body, "Forget everything", () => { memory.forget("everything"); openPanel("memory"); }); }
  p.style.display = "block"; p.scrollTop = 0;
}
$("#pclose").onclick = () => { $("#panel").style.display = "none"; inp.focus(); };
document.addEventListener("keydown", e => { if (e.key === "Escape") $("#panel").style.display = "none"; });
document.querySelectorAll("#foot a[data-p]").forEach(a => a.onclick = () => openPanel(a.dataset.p));
$("#tell").onclick = () => { location.href = `mailto:connectswapnil@gmail.com?subject=${encodeURIComponent("Bubble didn't work")}&body=${encodeURIComponent(`I asked: "${lastQ}"\nWhat I expected:\n\n(${C.VERSION}, ${navigator.userAgent})`)}`; };

async function boot() {
  $("#ver").textContent = C.VERSION.replace("bubble ", "v");
  const intro = el("div");
  intro.append(el("div", "hero", "Your personal agent. Ask for what you need - Bubble asks the companies' own agents and brings back live answers."),
               el("div", "live", "Live today: flights, trains and buses, product prices, restaurant dishes, flats to rent or buy, and new projects with their RERA check. For anything else, Bubble finds an open Indian agent that can answer. Runs on your device - nothing stored on a server. Try one:"));
  out.appendChild(intro);
  const jc = store.getItem("bubble.justConnected"); if (jc) { store.setItem("bubble.justConnected", ""); say(`${jc} connected.`, "bot"); }
  const crashed = pref.get("bubble.loading");
  if (crashed) { pref.set("bubble.loading", null); pref.set("bubble.ears", null); say("Last time the download was too much for this device and the page restarted. Bubble works fine without it.", "dim"); }
  window.__bubble = {C, memory, ready: () => !!ears, loadEars, handle, healthy};
  await Promise.race([checkAgents(), new Promise(r => setTimeout(r, 4000))]);
  chips(intro);
  if (pref.get("bubble.ears")) loadEars(true).catch(() => {});
}
$("#f").onsubmit = e => { e.preventDefault(); const q = inp.value; inp.value = ""; handle(q); };
boot();
