// Bubble screen. Understanding, memory and choices run on this device; only the agent doing the job sees the request.
import { Wllama } from "./vendor/wllama/index.js";
import * as C from "./core.js";
import * as CL from "./classify.js";
import { Memory } from "./memory.js";
import * as AG from "./agents.js";
import * as F from "./flows.js";
import * as FD from "./finder.js";
import * as B from "./bridge.js";
import * as R from "./refine.js";
import * as T from "./talk.js";
import * as BR from "./brain.js";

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
// ---- every answer's full list stays on this device so any follow-up can filter it (refine.js), whichever agent it came from
const SHOW = 6; let pool = {items: [], render: card, title: "", by: "", r: null};
function setPool(items, render, title, by) { pool = {items: items || [], render: render || card, title: title || "", by: by || "", r: null}; }
function showRefined(q, rf) {
  const r = pool.r ? {...pool.r, ...rf, words: [...new Set([...(pool.r.words || []), ...rf.words])], not: [...new Set([...(pool.r.not || []), ...rf.not])]} : rf;
  const got = R.apply(pool.items, r), what = R.describe(r);
  if (!got.length && rf.avail) { chat("what is the availability"); return; }   // nothing confirmed: say what the waitlist looks like instead
  if (!got.length) { const prices = pool.items.map(i => +String(i.price || "").replace(/[^\d.]/g, "")).filter(Boolean);
    say(`None of the ${pool.items.length} results${pool.by ? " from " + pool.by : ""} match ${what}.${rf.max != null && prices.length ? ` Lowest is ₹${Math.min(...prices).toLocaleString("en-IN")}.` : ""} Say another filter, or ask afresh.`, "bot"); return; }
  pool.r = r; out.appendChild(el("div", "rtitle", `${pool.title ? pool.title.replace(/ - cheapest first.*$| - \d+ found.*$/, "") + " · " : ""}${what} - ${got.length} of ${pool.items.length}`));
  const shown = got.slice(0, SHOW); for (const it of shown) out.appendChild(pool.render(it)); lastItems = shown.filter(x => x.act || x.raw);
  say(`How Bubble did this: filtered the last answer on this device · ${pool.items.length} results checked · no new request sent to anyone${got.length > SHOW ? ` · showing ${SHOW} of ${got.length}` : ""}`, "trace"); scroll();
}
function showLive(r, ms) {
  const L = r.live; setPool(L.items, card, L.title, L.by); const shown = (L.items || []).slice(0, SHOW); lastItems = shown.filter(x => x.act);
  if (r.form?.memUsed?.length) say("Using: " + r.form.memUsed.join(", "), "using");
  if (L.title) out.appendChild(el("div", "rtitle", L.title));
  if (L.text) say(L.text, "bot");
  for (const it of shown) out.appendChild(card(it));
  if ((L.items || []).length > SHOW) say(`Showing ${SHOW} of ${L.items.length}. Narrow it down: 'only morning', 'under 5000', 'non-stop', 'fastest'.`, "dim");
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
const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("slow")), ms))]);
let slowEars = 0;   // if the model keeps being slow on this device, stop asking it this session
const embed = async t => { if (slowEars >= 2) throw new Error("slow"); try { return (await within(ears.createEmbedding({input: CL.PREFIX + t}), 4000)).data[0].embedding; } catch (e) { slowEars++; throw e; } };
async function loadEars(silent) {
  const bar = silent ? null : say("Downloading… 0%", "dim"); pref.set("bubble.loading", "ears");
  if (!CL.ready()) CL.loadVectors(await (await fetch("./need_vectors.json")).json());
  const w = BR.newEngine();
  try { await w.loadModelFromUrl(new URL(EARS.url, location.href).href, {embeddings: true, pooling_type: "mean", n_ctx: 512,
      progressCallback: ({loaded, total}) => { if (bar) bar.textContent = `Downloading… ${Math.round(loaded / total * 100)}%`; }}); }
  catch (e) { pref.set("bubble.loading", null); if (bar) bar.textContent = /Quota|space/i.test(e.message) ? "This browser won't let Bubble save it (private browsing or storage full). Bubble still works without it." : "The download didn't finish. Bubble still works without it - try again later on Wi-Fi."; throw e; }
  pref.set("bubble.loading", null); pref.set("bubble.ears", true); ears = w;
  if (bar) bar.textContent = "Done. Bubble now understands casual messages, Hinglish and typos better - offline, on this device.";
}
function offerDownload() {
  if (ears || pref.get("bubble.offered")) return; pref.set("bubble.offered", true);
  if (BR.device().inApp || !navigator.gpu && BR.device().mobile) return;   // in-app browsers and phones without GPU access stay light
  const d = say("Bubble can understand casual wording and typos better with a one-time 0.3 GB download that stays on this device (best on Wi-Fi). You can keep typing while it downloads.", "dim");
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
  const rf = pool.items.length ? R.parse(q) : null;
  if (rf) { showRefined(q, rf); return; }
  if (T.isChat(q, pool.items.length > 0)) { chat(q); return; }
  const my = ++current; window.__busy++;
  const prev = lock; let release; lock = new Promise(r => release = r); await Promise.race([prev, new Promise(r => setTimeout(r, 15000))]);
  const status = say("Understanding…", "dim"), t0 = performance.now(); let shown = false;
  try {
    const r = await C.handle(q, {embed: ears ? embed : null, model: null, memory, relay: CFG.relay, approve: askApproval,
      log: m => { status.textContent = /asking|checking/i.test(m) ? m.replace(/^asking (.+)…$/, "Asking $1's agent…").replace(/^checking prices…$/, "Checking prices across stores…") : status.textContent; },
      onQuick: o => { if (my !== current) return; status.remove(); say(o.text, "bot"); linkButtons(o.links); shown = true; }});
    status.remove();
    if (r.live && r.kind !== "connect") { showLive(r, performance.now() - t0);
      if (r.live.items?.length && FD.WANTS_ACT.test(q) && !r.live.items.some(i => i.act?.book)) await offerAgents(q, r.form || {}, false, true);
      return; }
    const unclear = /couldn't tell|didn't get/i.test(r.text || ""), canOffer = r.kind !== "refused" && r.kind !== "help" && !/^(memory|forget|remember)/i.test(q);
    if (!shown && !(unclear && canOffer)) { say(r.text || "", r.kind === "refused" ? "err" : "bot"); if (r.links?.length) linkButtons(r.links); }
    const offered = canOffer ? await offerAgents(q, r.form || {}, r.kind === "links" && !["finance", "status"].includes(r.form?.need) && !FD.WANTS_ACT.test(q)) : false;
    if (!offered && unclear && canOffer && !shown) say(r.text || "", "bot");
    if (!offered && (r.kind === "help" || unclear)) chips(out);
    if (unclear) offerDownload();
  } catch (e) { status.remove(); say(friendly(e), "err"); }
  finally { window.__busy--; release(); }
}



// ---- conversation about the last answer: code works out the facts here on the device; a local chat model only re-words them
let brainPlan = null, talkOffered = false, slowTalk = false;
async function chat(q) {
  const a = T.answer(q, pool.r ? R.apply(pool.items, pool.r) : pool.items, SHOW);
  if (!a) { say("Ask for something first - a flight, a train, a flat - then ask me about the results.", "bot"); return; }
  const line = say(a.text, "bot"), t0 = performance.now();
  const trace = say("How Bubble did this: worked out on this device from the last answer · nothing sent anywhere", "trace");
  // the model may only re-word single-fact answers, must name the same option, and must add no number; comparisons stay as code wrote them
  if (BR.ready() && ["cheapest", "fastest", "earliest", "term", "flag", "detail"].includes(a.kind) && !slowTalk) {
    const key = (a.text.match(/^(?:Cheapest|Fastest|Earliest): (?:\d+\. )?([^,(]+?)(?: \(| at |,)/) || [])[1];
    pref.set("bubble.loading", "talk");   // if the page dies while the model replies, next visit knows and stops using it
    const out = await BR.phrase(q, a, T.hinglish(q)), secs = (performance.now() - t0) / 1000;
    pref.set("bubble.loading", null);
    if (!out && secs > 14) slowTalk = true;   // too slow on this device: keep the instant code answers
    if (out && T.grounded(out, a.facts) && (!key || out.toLowerCase().includes(key.trim().toLowerCase()))) { line.textContent = out; trace.textContent = `How Bubble did this: facts worked out by code, worded by the on-device model · ${secs.toFixed(1)} s · nothing sent anywhere`; }
  } else offerTalk();
  scroll();
}
async function offerTalk() {
  if (talkOffered || pref.get("bubble.talk") === "no") return; talkOffered = true;
  brainPlan = brainPlan || await BR.plan(pref.get("bubble.talkcrash"));
  if (brainPlan.engine === "code") return;
  const d = say(brainPlan.engine === "nano" ? "Want me to reply more naturally? I can use the AI model built into Chrome. It runs on this device; nothing is sent anywhere." :
    `Want me to reply more naturally? It needs a one-time ${BR.TALK.size} download of a model (${BR.TALK.name}) that runs on this device - nothing you type leaves it. Best on Wi-Fi; you can keep using Bubble while it downloads.`, "dim");
  button(d, "Yes, set it up", () => { d.remove(); startTalk(); });
  button(d, "Not now", () => { d.remove(); pref.set("bubble.talk", "no"); });
}
async function startTalk(silent) {
  brainPlan = brainPlan || await BR.plan(pref.get("bubble.talkcrash"));
  if (brainPlan.engine === "code") return;
  const bar = silent ? null : say("Setting up on-device replies… 0%", "dim"); pref.set("bubble.loading", "talk");
  try { const how = await BR.load(brainPlan, f => { if (bar) bar.textContent = `Setting up on-device replies… ${Math.round(Math.min(1, f) * 100)}%`; });
    pref.set("bubble.talk", how === "session" ? null : "on");
    if (bar) bar.textContent = how === "session" ? "Done for this visit - this browser won't keep it, so it downloads again next time. Ask me about any results." : "Done. Ask me about any results - which is better, compare 1 and 2, what WL means."; }
  catch (e) { if (bar) bar.textContent = /Quota|space/i.test(e.message) ? "This browser won't let Bubble keep the model (private browsing or storage full). Replies still work, just plainer." : "The download didn't finish. Replies still work, just plainer - try again later on Wi-Fi."; }
  finally { pref.set("bubble.loading", null); }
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
// ---- one step of any agent, through the schema bridge: the form comes from the company's own tool description, filled with what
// Bubble understood and with IDs carried from the previous answer. Actions need Review, a dry run when the company offers one, and Confirm.
const HIDE = /^(agent_?name|agent|client|source|utm\w*|dry_run|idempotency_key|terms_accepted_at|user_agent)$/i;
const emb = async s => { if (slowEars >= 2) throw new Error("slow"); return (await within(ears.createEmbedding({input: s}), 4000)).data[0].embedding; };
function inputFor(f, v) {
  let inp; if (f.en) { inp = el("select"); if (!f.req) { const o0 = el("option", "", "Any"); o0.value = ""; inp.appendChild(o0); } f.en.forEach(z => { const o = el("option", "", String(z)); o.value = z; inp.appendChild(o); }); }
  else if (f.ty === "boolean") { inp = el("input"); inp.type = "checkbox"; }
  else { inp = el("input"); inp.type = /email/i.test(f.k) ? "email" : /phone|mobile|whatsapp/i.test(f.k) ? "tel" : /YYYY-MM-DD/.test(f.desc) || /(^|_)date$/i.test(f.k) ? "date" : f.ty === "integer" || f.ty === "number" ? "number" : "text"; inp.placeholder = String(f.p.default ?? f.p.examples?.[0] ?? ""); }
  if (v != null) { if (inp.type === "checkbox") inp.checked = !!v; else inp.value = Array.isArray(v) ? v.join(", ") : v; }
  inp.dataset.t = f.ty; return inp;
}
const label = f => `${f.k.replace(/_/g, " ")}${f.req ? " *" : ""}${f.desc && !PERSONAL.test(f.k) ? " - " + f.desc.slice(0, 90) : ""}`;
function drawFields(box, fs, pre) {
  for (const f of fs) {
    if (B.isId(f.k) && pre[f.k] != null) { const h = el("input"); h.type = "hidden"; h.value = pre[f.k]; h.dataset.k = f.k; h.dataset.t = f.ty; box.append(h); continue; }
    if (f.sub) { (pre[f.k] || [{}]).forEach((o, i) => { const fsx = el("fieldset"); fsx.append(el("legend", "", `${f.k.replace(/_/g, " ").replace(/s$/, "")} ${i + 1}`));
      for (const s of f.sub.slice(0, 8)) { const inp = inputFor(s, o[s.k]); inp.dataset.k = `${f.k}.${i}.${s.k}`; fsx.append(el("label", "", label(s)), inp); } box.append(fsx); }); continue; }
    const inp = inputFor(f, pre[f.k]); inp.dataset.k = f.k; box.append(el("label", "", label(f)), inp);
  }
}
function collect(box, fs) {
  const args = {};
  for (const i of box.querySelectorAll("input,select")) { const k = i.dataset.k; if (!k) continue;
    let v; if (i.type === "checkbox") { if (!i.checked) continue; v = true; } else { v = i.value.trim(); if (v === "") continue; v = i.dataset.t === "integer" || i.dataset.t === "number" ? Number(v) : i.dataset.t === "array" ? v.split(",").map(z => z.trim()).filter(Boolean) : v; }
    const path = k.split("."); if (path.length === 3) { const arr = args[path[0]] = args[path[0]] || []; (arr[+path[1]] = arr[+path[1]] || {})[path[2]] = v; } else args[k] = v; }
  const missing = [];
  for (const f of fs) { if (f.req && args[f.k] == null) missing.push(f.k.replace(/_/g, " "));
    if (f.sub && Array.isArray(args[f.k])) args[f.k].forEach((o, i) => { for (const s of f.sub) if (s.req && (o || {})[s.k] == null) missing.push(`${f.k.replace(/_/g, " ").replace(/s$/, "")} ${i + 1} ${s.k.replace(/_/g, " ")}`); }); }
  return {args, missing};
}
const flatSum = args => Object.entries(args).filter(([k]) => !B.isId(k) && !HIDE.test(k)).map(([k, v]) => `${k.replace(/_/g, " ")}: ${Array.isArray(v) ? v.map(o => typeof o === "object" ? Object.values(o).join(" ") : o).join("; ") : v}`).join("\n");
async function stepForm(ag, who, t, ctx, after, opt = {}) {
  const box = el("div", "fform"); if (after?.after) after.after(box); else out.appendChild(box);
  const act = FD.kind(t) === "act", fs = B.fieldsOf(t.inputSchema).filter(f => !HIDE.test(f.k)).sort((a, b) => b.req - a.req).slice(0, 14);
  const pre = {...await B.fill(t, who.host, {...ctx, contact: contact.get()}, ears ? emb : null), ...(opt.pre || {})};
  box.append(el("div", "tname", `${who.name}: ${opt.title || t.title || t.name.replace(/_/g, " ")}${act ? " ✋" : ""}`));
  const fields = el("div"); box.append(fields); drawFields(fields, fs, pre);
  const personal = fs.some(f => PERSONAL.test(f.k) || f.sub?.some(s => PERSONAL.test(s.k)));
  let cb; if (personal) { const keep = el("label", "keep"); cb = el("input"); cb.type = "checkbox"; cb.checked = !!contact.get().name; keep.append(cb, document.createTextNode(" Remember my name, phone and email on this device only")); box.append(keep); }
  const row = el("div", "row"); box.append(row);
  const send = async (args, dry) => {
    if (t.inputSchema?.properties?.idempotency_key && !args.idempotency_key) args.idempotency_key = (crypto.randomUUID?.() || String(Date.now()));
    if (args.terms_accepted && t.inputSchema?.properties?.terms_accepted_at) args.terms_accepted_at = new Date().toISOString();
    return ag.m.call(t.name, dry ? {...args, dry_run: true} : args);
  };
  const finish = async args => {
    const w = say(`${act ? "Sending to" : "Asking"} ${who.name}…`, "dim"), t0 = performance.now();
    try { const raw = await send(args); w.remove();
      if (/^ERROR:/.test(raw)) { say(`${who.name} said: ${raw.slice(7, 300)}`, "err"); return; }
      if (opt.done) { opt.done(raw); resultButtons(raw, who.name); } else showStep(ag, who, raw, {...ctx, args}, t, box);
      say(`How Bubble did this: understood on this device · ${act ? "you filled and confirmed the form here · sent once" : "asked"} ${who.name}'s own agent, tool "${t.name}" · ${((performance.now() - t0) / 1000).toFixed(1)} s · nothing stored on Bubble's servers`, "trace");
    } catch (e) { w.textContent = `${who.name}'s agent didn't answer (${e.message.slice(0, 80)}).${act ? " Nothing was sent twice - try again." : ""}`; }
  };
  button(row, act ? "Review" : "Run", async () => {
    const {args, missing} = collect(fields, fs); if (missing.length) { say(`Fill in: ${missing.join(", ")}`, "err"); return; }
    if (cb) { const flat = JSON.stringify(args), pick = re => (flat.match(new RegExp(`"(?:[a-z_]*?)${re}"\\s*:\\s*"([^"]+)"`, "i")) || [])[1];
      const fn = pick("first_?name"), ln = pick("last_?name"), nm = pick("(?<!first_|last_|airline_|restaurant_|product_)name");
      cb.checked ? contact.set({name: nm || [fn, ln].filter(Boolean).join(" ") || contact.get().name, phone: pick("(?:phone|mobile)") || contact.get().phone, email: pick("email") || contact.get().email}) : contact.set({}); }
    if (!act) { row.remove(); return finish(args); }
    row.innerHTML = "";
    const does = (t.description || "").split(/(?<=\.)\s/)[0].slice(0, 160), fsum = flatSum(args);
    const sum = el("div", "line ask", `${who.name} will: ${does}\n${fsum ? `This goes only to ${who.name}, nowhere else:\n${fsum}\n` : ""}Bubble's servers see nothing and keep nothing.`); box.append(sum);
    const r2 = el("div", "row"); box.append(r2);
    if (B.hasDryRun(t)) { const w = say(`Checking with ${who.name} first (a dry run - nothing is created)…`, "dim");
      try { const dr = await send({...args}, true); w.textContent = /^ERROR:/.test(dr) ? `${who.name} found a problem: ${dr.slice(7, 300)}` : `${who.name} checked it (nothing created yet):\n` + (summary((() => { try { return JSON.parse(dr); } catch { return dr; } })()) || "all details valid").slice(0, 700); } catch (e) { w.textContent = `Dry run failed (${e.message.slice(0, 80)}).`; } }
    button(r2, "Confirm and send", () => { r2.remove(); finish(args); });
    button(r2, "Edit", () => { box.remove(); stepForm(ag, who, t, ctx, after, {...opt, pre: args}); });
    scroll();
  });
  button(row, "Cancel", () => { box.remove(); say("Cancelled. Nothing was sent.", "dim"); });
  scroll(); return box;
}
// After any answer: cards for a list (Pick moves an item to its next step), buttons for the next steps the answer allows, and its links.
function showStep(ag, who, raw, ctx, t, after) {
  const json = (() => { try { return JSON.parse(raw); } catch { return raw; } })(), tools = ag.list || [], res = FD.shape(raw);
  const rows = res.items.map(it => ({it, nx: it.raw ? B.nextTools(tools, json, it.raw) : []}));
  const useful = rows.some(r => r.nx.length || r.it.price || r.it.act);
  const render = it => { const c = card(it), nx = it.raw ? B.nextTools(tools, json, it.raw) : [];
    if (nx.length) button(c.querySelector(".side"), FD.kind(nx[0]) === "act" ? "Book" : "Pick", () => stepForm(ag, who, nx[0], {...ctx, party: partyCarry(ctx).adults, carry: {...B.carryFrom(json, it.raw), ...partyCarry(ctx, json)}}, c));
    return c; };
  if (useful) { const all = FD.shapeAll ? FD.shapeAll(raw) : res.items; setPool(all, render, `${who.name} results`, who.name);
    for (const it of all.slice(0, SHOW)) out.appendChild(render(it)); lastItems = all.slice(0, SHOW).filter(x => x.act || x.raw);
    if (all.length > SHOW) say(`Showing ${SHOW} of ${all.length}. Narrow it down: 'only morning', 'under 5000', 'cheapest'.`, "dim"); }
  const sum = useful ? "" : summary(json) || res.text; if (sum) say(sum, "bot");
  const nxt = B.nextTools(tools, json, null).filter(x => x.name !== t.name).slice(0, 2);
  if (nxt.length) { const d = say("Next:", "dim"); for (const n of nxt) button(d, `${FD.kind(n) === "act" ? "✋ " : ""}${n.title || n.name.replace(/_/g, " ")}`, () => stepForm(ag, who, n, {...ctx, party: partyCarry(ctx, json).adults, carry: {...B.carryFrom(json), ...partyCarry(ctx, json)}}, d)); }
  resultButtons(raw, who.name); scroll();
}
// A short readable summary of an answer that is not a list: its plain facts, prices and notes.
function summary(j) {
  if (!j || typeof j !== "object") return typeof j === "string" ? j.slice(0, 800) : "";
  const lab = k => k.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ");
  const lines = []; for (const [k, v] of Object.entries(j)) { if (v == null || v === "" || B.isId(k) || /url|link|href|image|token|session/i.test(k)) continue;
    if (typeof v === "object" && !Array.isArray(v)) { const f = v.formatted ?? v.display ?? v.text; if (f != null) lines.push(`${lab(k)}: ${f}`); else { const sc = Object.entries(v).filter(([, z]) => z != null && typeof z !== "object" && String(z).length < 40).slice(0, 4).map(([a, z]) => `${lab(a)} ${z}`); if (sc.length) lines.push(`${lab(k)}: ${sc.join(", ")}`); } }
    else if (typeof v !== "object" && String(v).length < 220) lines.push(typeof v === "boolean" ? `${lab(k)}: ${v ? "yes" : "no"}` : `${lab(k)}: ${v}`); }
  return lines.slice(0, 10).join("\n");
}
const partyCarry = (ctx, j) => { const a = ctx.args || {}, list = j && typeof j === "object" ? Object.entries(j).find(([k, v]) => /passengers?|travell?ers|guests|pax/i.test(k) && Array.isArray(v)) : null;
  const n = a.adults || a.party_size || a.guests || a.travellers || ctx.party || (list ? list[1].length : 0) || FD.partyOf(ctx.q || ""); return n ? {adults: n} : {}; };
// kept for the hand-built table flow
function actForm(ag, t, pre, who, after, done) { return stepForm(ag, {name: who, host: "indiarestros.com"}, t, {q: lastQ, carry: pre}, after, {done, title: t.title, pre}); }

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
async function offerAgents(q, form, strict, actOnly) {   // strict: Bubble already gave app links, so only add agents that match clearly
  if (q.length < 3) return false;
  try { await FD.load(); } catch { return false; }
  let qvec = null; if (ears && slowEars < 2) try { qvec = (await within(ears.createEmbedding({input: FD.QUERY_PREFIX + q}), 4000)).data[0].embedding; } catch { slowEars++; }
  const found = FD.suggest(q, strict ? {qvec, floor: 0.38, min: 9} : {qvec}).filter(x => !actOnly || x.a); if (!found.length) return false;
  say(actOnly ? "To book it from here, these open agents let Bubble finish the job - you confirm every detail first:" : "No built-in way for this yet. These open agents might help - Bubble runs them through their own form:", "dim");
  for (const x of found) {
    const c = el("div", "card fcard"), main = el("div", "main"), side = el("div", "side");
    main.append(el("div", "name", nice(x.n) || host(x.u)), el("div", "sub", x.d), el("div", "why", host(x.u)));
    button(side, "Try", () => { c.querySelector("button").disabled = true; tryAgent(x, q, form, c); });
    c.append(main, side); out.appendChild(c);
  }
  scroll(); return true;
}
async function tryAgent(x, q, form, after) {
  const who = {name: host(x.u).split(".")[0].replace(/^\w/, c => c.toUpperCase()), host: new URL(x.u).host}, st = say(`Opening ${who.name}'s agent…`, "dim"), ag = FD.agentFor(x);
  try { await ag.open(); } catch (e) { st.textContent = `${host(x.u)}'s agent didn't answer just now (${e.message.slice(0, 80)}).`; return; }
  const tools = FD.rankTools(ag.list || [], q).filter(t => B.startable(t));
  if (!tools.length) { st.textContent = `${host(x.u)}'s agent only offers tools that move money or erase things. Bubble never runs those.`; return; }
  st.remove();
  const head = el("div", "fform"); after.after(head);
  const sel = el("select"); tools.slice(0, 8).forEach((t, i) => { const o = el("option", "", `${FD.kind(t) === "act" ? "✋ " : ""}${t.name.replace(/_/g, " ")}${t.description ? " - " + t.description.slice(0, 70) : ""}`); o.value = i; sel.appendChild(o); });
  head.append(el("div", "tname", `${who.name} can do this (✋ = sends your details only after you confirm):`), sel);
  let cur = null; const draw = async () => { cur?.remove(); cur = await stepForm(ag, who, tools[+sel.value], {q, form}, head); };
  sel.onchange = draw; await draw();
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
  if (crashed === "talk") { pref.set("bubble.loading", null); pref.set("bubble.talkcrash", true); pref.set("bubble.talk", null); say("Last time the on-device reply model was too much for this device and the page restarted. Bubble keeps replying without it.", "dim"); }
  else if (crashed) { pref.set("bubble.loading", null); pref.set("bubble.ears", null); say("Last time the download was too much for this device and the page restarted. Bubble works fine without it.", "dim"); }
  window.__bubble = {C, memory, ready: () => !!ears, loadEars, handle, healthy};
  await Promise.race([checkAgents(), new Promise(r => setTimeout(r, 4000))]);
  chips(intro);
  if (pref.get("bubble.ears")) loadEars(true).catch(() => {});
  if (pref.get("bubble.talk") === "on" || pref.get("bubble.talkcrash")) setTimeout(async () => {
    const p = await BR.plan(pref.get("bubble.talkcrash"));
    if (p.engine !== "code") { if (pref.get("bubble.talk") === "on") startTalk(true).catch(() => {}); return; }
    pref.set("bubble.talk", null);   // this device can't run it: say so once and offer to free the space - nothing is deleted without a tap
    const d = say(`The ${BR.TALK.size} reply model downloaded earlier is too heavy for this device, so Bubble won't use it here and keeps answering on its own. Want to free that space?`, "dim");
    button(d, "Free 1.3 GB", async () => { d.textContent = (await BR.forget()) ? "Done - the space is freed." : "Couldn't free it from here; clearing this site's data in browser settings removes it."; });
    button(d, "Keep it", () => d.remove());
  }, 1500);
}
$("#f").onsubmit = e => { e.preventDefault(); const q = inp.value; inp.value = ""; handle(q); };
boot();
