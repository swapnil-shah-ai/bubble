// Bubble screen. Understanding, memory and choices run on this device; only the agent doing the job sees the request.
import { Wllama } from "./vendor/wllama/index.js";
import * as C from "./core.js";
import * as CL from "./classify.js";
import { Memory, memoryCommand } from "./memory.js";
import * as AG from "./agents.js";
import * as F from "./flows.js";
import * as FD from "./finder.js";
import * as B from "./bridge.js";
import * as R from "./refine.js";
import * as T from "./talk.js";
import * as S from "./scope.js";
import * as TR from "./translit.js";
import * as UC from "./ucp.js";
import * as P from "./plan.js";
import * as IN from "./india.js";
import * as BR from "./brain.js";
import * as RT from "./router.js";
import * as L from "./llm.js";
import * as H from "./harness.js";
import * as CX from "./ctx.js";
import * as SP from "./speak.js";

const CFG = Object.assign({relay: ""}, window.BUBBLE_CONFIG || {});
const WASM = {default: "./vendor/wllama/wasm/wllama.wasm"};
const EARS = {id: "ears", label: "the understanding download", url: "/m/embeddinggemma.gguf"};
const $ = s => document.querySelector(s), out = $("#out"), inp = $("#in");
const store = {getItem: k => { try { return localStorage.getItem(k); } catch { return null; } }, setItem: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, removeItem: k => { try { localStorage.removeItem(k); } catch {} }};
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
  if (it.price && String(it.price).length > 14) main.append(el("div", "sub", it.price));   // long status lists (train classes) read across, not one word per line
  else if (it.price) side.append(el("span", "price", it.price));
  if (it.act?.book) button(side, "Book table", () => bookTable(it.act.book, q0));
  else if (it.act?.url) side.append(link(it.act.label, it.act.url));
  if (it.act?.ucp) { const b = el("button", "btn", "Final price to my pincode"); b.onclick = () => landedFor(it, c); side.append(el("br"), b); }
  c.append(main, side); return c;
}
// The real delivered price from the store's own checkout: only the item and the pincode leave the phone.
async function landedFor(it, c, pin) {
  pin = pin || store.getItem("bubble.pincode") || "";
  if (!UC.validPin(pin)) { const f = el("div", "fform"), i = el("input"); i.placeholder = "Your 6-digit pincode"; i.inputMode = "numeric"; i.maxLength = 6;
    const go = el("button", "btn", "Get price"); go.onclick = () => { if (!UC.validPin(i.value)) { i.value = ""; i.placeholder = "6 digits, like 400064"; return; } f.remove(); landedFor(it, c, i.value.trim()); };
    f.append(el("div", "dim", "Only this pincode goes to the store, to work out delivery."), i, go); c.after(f); i.focus(); return; }
  try { store.setItem("bubble.pincode", pin); } catch {}
  const w = el("div", "dim", `Asking ${it.act.ucp.seller} for the delivered price to ${pin}…`); c.after(w);
  try { const r = await UC.landed("https://mcp.shop.com", it.act.ucp, pin, {relay: CFG.relay});
    w.remove(); const d = el("div", "line bot");
    if (r.noShip) d.textContent = `${r.seller} doesn't deliver to ${pin}.`;
    else { d.textContent = `Delivered to ${pin}, from ${r.seller}:\n${r.lines.map(([k, v]) => `${k} ${v}`).join("\n")}\nTotal ${r.total}${(() => { const b = String(lastSearch).replace(/,/g, "").match(/(?:under|below|within|upto|up to|budget)\s*(?:rs\.?|₹)?\s*(\d+)\s*(k)?\b/i), lim = b ? +b[1] * (b[2] ? 1000 : 1) : 0, t = +String(r.total).replace(/[^\d]/g, ""); return lim && /₹/.test(r.total) && t > lim ? `\nThat's over your ₹${lim.toLocaleString("en-IN")} budget once delivered.` : ""; })()}${r.delivery ? `\n${r.delivery}` : ""}${r.problems.length ? `\nThe store says: ${r.problems.join("; ")}` : ""}\nYou enter your name, address and payment on ${r.seller}${/s$/.test(r.seller) ? "'" : "'s"} own page.`;
      if (r.payUrl) d.append(el("br"), link(`Review and pay on ${r.seller}`, r.payUrl)); }
    const ch = el("button", "btn", "Use another pincode"); ch.onclick = () => { try { store.removeItem("bubble.pincode"); } catch {} d.remove(); landedFor(it, c, ""); };
    d.append(el("br"), ch); c.after(d); d.scrollIntoView({block: "nearest"}); }
  catch (e) { w.textContent = `${it.act.ucp.seller} couldn't price this right now: ${e.message.slice(0, 120)}`; }
}
function moreButton(items, from, render = card) {   // the rest of the list, six at a time, in place
  const d = say(`Showing ${from} of ${items.length}.`, "dim");
  button(d, `Show ${Math.min(SHOW, items.length - from)} more`, () => { const next = items.slice(from, from + SHOW);
    for (const it of next) d.parentNode.insertBefore(render(it), d);
    const shownNow = from + next.length; d.textContent = shownNow < items.length ? "" : `All ${items.length} shown. Narrow it down, like 'under 2000' or 'cheapest'.`;
    if (shownNow < items.length) { const n = moreButton(items, shownNow, render); d.parentNode.insertBefore(n, d); d.remove(); } });
  return d;
}
function trace(r, L, ms) {
  const bits = L.a2a ? ["understood on this device", `handed "${L.sent}" to ${L.by.replace(" (A2A)", "")}'s agent over A2A`, `it chose how to answer`]
    : [`understood by Bubble's intelligence on this device`, `asked ${L.by}'s agent`];
  if (L.stats?.checked) bits.push(`${L.stats.checked} options checked${L.stats.removed ? `, ${L.stats.removed} junk listings removed` : ""}`);
  bits.push(`answer in ${(ms / 1000).toFixed(1)} s`, "nothing stored on Bubble's servers");
  say("How Bubble did this: " + bits.join(" · "), "trace");
}
// ---- every answer's full list stays on this device so any follow-up can filter it (refine.js), whichever agent it came from
const SHOW = 6; let pool = {items: [], render: card, title: "", by: "", r: null};
function setPool(items, render, title, by) { pool = {items: items || [], render: render || card, title: title || "", by: by || "", r: null}; savePool(); }
// the last results stay on this device for 24 hours, so a follow-up still works after the browser closes; age is always shown
const POOL_KEY = "bubble.lastResults", POOL_MS = 24 * 3600e3;
function savePool() { try { if (pool.items.length) store.setItem(POOL_KEY, JSON.stringify({items: pool.items.slice(0, 40), title: pool.title, by: pool.by, r: pool.r, q: lastQ, t: Date.now()})); } catch {} }
function restorePool() {
  try { const s = JSON.parse(store.getItem(POOL_KEY) || "null"); if (!s) return null;
    if (Date.now() - s.t > POOL_MS) { store.removeItem(POOL_KEY); return null; }
    pool = {items: s.items, render: card, title: s.title, by: s.by, r: s.r}; return s; } catch { return null; }
}
const ago = t => { const m = Math.round((Date.now() - t) / 60e3); return m < 2 ? "just now" : m < 60 ? `${m} min ago` : `${Math.round(m / 60)} h ago`; };
function showRefined(q, rf) {
  // filters build on each other ("under 500" then "morning"), except a new class choice replaces the old one ("CC and 3A" then "only sleeper")
  const CLS_W = ["ac", "non-ac", "sleeper"], newCls = rf.cls || rf.tatkal || rf.words.some(w => CLS_W.includes(w));
  const prev = pool.r && newCls ? {...pool.r, cls: null, tatkal: false, words: (pool.r.words || []).filter(w => !CLS_W.includes(w))} : pool.r;
  const r = prev ? {...prev, ...Object.fromEntries(Object.entries(rf).filter(([, v]) => v != null && v !== false)), words: [...new Set([...(prev.words || []), ...rf.words])], not: [...new Set([...(prev.not || []), ...rf.not])]} : rf;
  const got = R.apply(pool.items, r), what = R.describe(r);
  if (!got.length && rf.avail) { chat("what is the availability"); return; }   // nothing confirmed: say what the waitlist looks like instead
  if (!got.length) { const prices = pool.items.map(i => +String(i.price || "").replace(/[^\d.]/g, "")).filter(Boolean);
    say(`None of the ${pool.items.length} results${pool.by ? " from " + pool.by : ""} match ${what}.${rf.max != null && prices.length ? ` Lowest is ₹${Math.min(...prices).toLocaleString("en-IN")}.` : ""} Say another filter, or ask afresh.`, "bot"); return; }
  pool.r = r; savePool(); out.appendChild(el("div", "rtitle", `${pool.title ? pool.title.replace(/ - cheapest first.*$| - \d+ found.*$/, "") + " · " : ""}${what} - ${got.length} of ${pool.items.length}`));
  const shown = got.slice(0, SHOW); for (const it of shown) out.appendChild(pool.render(it)); lastItems = shown.filter(x => x.act || x.raw);
  say(`How Bubble did this: filtered the last answer on this device · ${pool.items.length} results checked · no new request sent to anyone${got.length > SHOW ? ` · showing ${SHOW} of ${got.length}` : ""}`, "trace"); scroll();
}
function showLive(r, ms) {
  const L = r.live;
  if (L.generic) { const g = L.generic; if (L.title) out.appendChild(el("div", "rtitle", L.title)); showStep(g.ag, g.who, g.raw, {q: lastQ, form: r.form, args: g.args}, g.tool, null); trace(r, L, ms); lastKind = "generic"; return; } setPool(L.items, card, L.title, L.by); const shown = (L.items || []).slice(0, SHOW); lastItems = shown.filter(x => x.act);
  if (r.form?.memUsed?.length) say("Using: " + r.form.memUsed.join(", "), "using");
  if (L.title) out.appendChild(el("div", "rtitle", L.title));
  if (L.text) say(L.text, "bot");
  for (const it of shown) out.appendChild(card(it));
  if ((L.items || []).length > SHOW) moreButton(L.items, SHOW);
  if (L.note) say(L.note, "dim");
  if (L.items?.length) { trace(r, L, ms); if (L.items.length > 1) setTimeout(() => offerBrain(true), 1200); }
  if (lastItems.length > 1) say(L.kind === "property" ? "Say 'open 2' to see one on the listing site." : lastItems.every(x => /menu/i.test(x.act?.label || "")) ? "Say 'open 2' or 'cheapest' to pick one." : "Say 'book 2' or 'cheapest' to pick one.", "dim");
  lastKind = L.kind || "";
  scroll();
  if (r.form?.need === "food") { const need = AG.forNeed("food").filter(a => a.login && !AG.connected(a));   // the ordering agent, offered where the order would happen
    if (need.length) { const d = say(`Want ${need[0].name}'s own agent to place this order here?\nConnect once. It stays between you and ${need[0].name}.`, "dim");
      for (const a of need.slice(0, 1)) button(d, `Connect ${a.name}`, () => { store.setItem("bubble.afterConnect", lastQ); handle(`connect ${a.name}`); }); } }
  if (r.form?.need === "shopping") { const d = say("", "dim"); button(d, "Also check international stores (Shop)", () => { d.remove(); alsoGeneric("shopping-stores", r, "International stores on Shop. Buy opens the store's own checkout with this item; tap 'Final price to my pincode' for the delivered total."); }); }
  if (r.form?.need === "flight" && !(L.items || []).length) alsoGeneric("flight-world", r, "Flights from Kiwi.com. Book opens that exact itinerary on Kiwi.com.");
}
async function alsoGeneric(need, r, note) {
  const my = current, q0 = lastQ;   // a slow store must never land under a newer request
  try { const g = await F.generic(need, q0, {item: r.form?.item, from: r.form?.from, to: r.form?.to}); if (!g || my !== current) return;
    say(note, "dim"); showStep(g.ag, g.who, g.raw, {q: q0, form: r.form, args: g.args}, g.tool, null); } catch {}
}
let lastKind = "";
const ORD = {first: 1, pehla: 1, pehli: 1, "1st": 1, second: 2, dusra: 2, dusri: 2, "2nd": 2, third: 3, teesra: 3, "3rd": 3, last: -1, cheapest: "c", sasta: "c", sabse: "c"};
function pickFromLast(q) {           // "book", "book 2", "pehla wala book karo", "cheapest one" -> that result from the last answer
  const t = q.toLowerCase().trim();
  if (!lastItems.length && pool.items.length) lastItems = (pool.r ? R.apply(pool.items, pool.r) : pool.items).slice(0, SHOW).filter(x => x.act || x.raw);   // "book 2" refers to what's on screen
  if (!lastItems.length || !/^(book|order|buy|add|le lo|karo|confirm|go ahead|open)\b|\b(book|order|buy) (karo|kar do|it|this|that)\b|\b(wala|wali|one|number|no\.?)\b|^\d$|^cheapest$/.test(t)) return null;
  const rest = t.replace(/\b(book|order|buy|add|le|lo|karo|kar|do|confirm|go|ahead|open|it|this|that|wala|wali|wale|one|number|no|the|please|pls|ye|yeh|isko|usko|first|pehla|pehli|second|dusra|dusri|third|teesra|last|cheapest|sasta|sabse|1st|2nd|3rd|\d)\b/g, "").replace(/[^\p{L}]/gu, "");
  if (rest) return null;                                   // "night wali sleeper" has its own words: a refinement, not a pick
  let n = (t.match(/\b(\d)\b/) || [])[1];
  if (!n) for (const [w, v] of Object.entries(ORD)) if (new RegExp("\\b" + w + "\\b").test(t)) { n = v; break; }
  const withPrice = lastItems.map(x => ({x, p: +String(x.price).replace(/[^\d]/g, "")}));
  const it = n === "c" ? withPrice.sort((a, b) => a.p - b.p)[0]?.x : n === -1 ? lastItems.at(-1) : lastItems[(+n || 1) - 1];
  if (!it && +n > lastItems.length) return {missing: +n};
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
  catch (e) { pref.set("bubble.loading", null); if (bar) bar.textContent = /Quota|space/i.test(e.message) ? "This browser won't save it (private mode or full storage). Bubble still works." : "The download stopped. Bubble still works. Try again on Wi-Fi."; throw e; }
  pref.set("bubble.loading", null); pref.set("bubble.ears", true); ears = w; RT.load(true).catch(() => {});
  if (bar) bar.textContent = "Done. Bubble now understands follow-ups, Hinglish and typos better. It stays on this phone.";
}
function offerDownload() {
  if (ears || pref.get("bubble.offered")) return; pref.set("bubble.offered", true);
  if (BR.device().inApp || !navigator.gpu && BR.device().mobile) return;   // in-app browsers and phones without GPU access stay light
  const d = say("Bubble can find the right company agent faster with an extra 0.3 GB download. It stays on this phone. Best on Wi-Fi.", "dim");
  button(d, "Download 0.3 GB", async () => { d.remove(); try { await loadEars(); } catch {} });
}

// The agent's own lists ("where will you board?") become choices for the matching field: show the time, send the stop's name.
function readyLists(fs, ready = []) {
  for (const f of fs) if (!f.en && f.ty === "array" && /seat|berth/i.test(f.k)) {   // the agent's own list of free seats ("Rs 419: 39, 40") becomes the choice; nothing typed from memory
    const opts = []; for (const r of ready) for (const line of (r.list?.length ? r.list : String(r.body || "").split("\n"))) { const m = String(line).replace(/\*\*/g, "").replace(/^\s*\|\s*|\s*\|\s*$/g, "").match(/^\s*(?:Rs\.?|₹)\s*([\d,]+)\s*[:|]\s*([\w() ]+(?:\s*,\s*[\w() ]+)*)\s*$/i);
      if (m) for (const s of m[2].split(/\s*,\s*/)) { const id = s.replace(/\s*\((W|M)\)\s*$/i, "").trim(); if (id && !opts.some(o => o.v === id)) opts.push({v: id, l: `${s.trim()} · ₹${m[1]}`}); }
      const g = String(line).match(/\b(women|men|ladies|gents)\s+only\s*:\s*(.+)$/i);   // seats kept for women or men: "8, 12 (₹576)"
      if (g) { let price = ""; for (const s of g[2].split(/\s*,\s*/).reverse()) { const pm = s.match(/^\s*([\w]+)\s*(?:\((?:Rs\.?|₹)\s*([\d,]+)\))?/i); if (!pm) continue; if (pm[2]) price = pm[2];
        if (!opts.some(o => o.v === pm[1])) opts.push({v: pm[1], l: `${pm[1]} · ${g[1].toLowerCase()} only${price ? " · ₹" + price : ""}`}); } } }
    if (opts.length) { f.en = opts.map(o => o.v); f.lab = opts.map(o => o.l); f.multi = true; } }
  for (const f of fs) if (!f.en && f.ty === "string") { const kw = f.k.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase().replace(/point|_/g, " ").trim().split(/\s+/)[0];
    const b = kw.length > 3 && ready.find(r => r.list.length && new RegExp(kw.slice(0, 4), "i").test(r.when + " " + r.title));
    if (b) { f.lab = b.list; f.en = b.list.map(x => x.replace(/^\s*\d{1,2}[:.]\d{2}\s*(?:am|pm)?\s*[·|-]\s*/i, "").trim()); } }
  return fs;
}
// Answer the agent's step in words: pick a shown option, or fill the open form. Code first; the on-device intelligence for free-form details.
let active = {form: null, items: null, next: null}, pendingWords = "";   // details said before the step that needs them
async function speakToStep(q) {
  if (SP.looksNew(q)) return false;
  if (active.form && active.form.box.isConnected) {
    const leaf = [], flat = f => f.sub ? leaf.push(f) : leaf.push(f); active.form.fs.forEach(flat);
    let v = SP.fillFromWords(leaf, q);
    if (L.ready() && leaf.some(f => f.sub || PERSONAL.test(f.k))) {
      try { const pr = SP.llmPrompt(leaf, q); const got = SP.checkLLM(leaf, H.parse(await L.propose(pr.system, pr.user, pr.prefix, llmMs())), q);
        for (const [k, x] of Object.entries(got)) if (Array.isArray(x) || v[k] == null) v[k] = x; } catch {}   // people from the intelligence; lists, codes and contacts from code
    }
    if (Object.keys(v).length) { active.form.redo(v); say("Filled in what you said. Check the form above.", "dim"); return true; }
  }
  for (const n of (active.next || []).filter(n => FD.kind(n.t) !== "money")) {   // no form open yet: the next step whose fields match what was said
    const v = SP.fillFromWords(n.fs, q); if (Object.keys(v).length) { active.next = null; n.open(v); return true; } }
  if (active.items?.length) { const i = SP.pickIndex(active.items, q); if (i >= 0) { const it = active.items[i]; say(`Picked: ${it.text.split(" · ")[0]}`, "dim"); active.items = null; it.go(); return true; } }
  if ((active.next?.length || active.form) && /\b[A-Z][a-z]+\b.*\b\d{1,2}\b|\b\d{10}\b|@\w+\./.test(q)) {   // passenger or contact details, early: keep them for the step that asks
    pendingWords = (pendingWords + " " + q).trim(); say("Got it. I'll fill that in when the booking asks for it.", "dim"); return true; }
  return false;
}
// The one note shown whenever a company needs the person to sign in (same words for every company).
const connectNote = n => `Connect ${n} so its own agent can do this for you here.\nYou sign in on ${n}'s page, not in Bubble.\nIt stays between you and ${n}.\nBubble opens no session and stores nothing.\nSay "disconnect" any time.`;
// ---- conversation: one request at a time; newest wins
let lock = Promise.resolve(), current = 0, lastQ = "", lastSearch = ""; window.__busy = 0;
const friendly = e => /fetch|network|Load failed|timed? ?out/i.test(e.message) ? "Couldn't reach the company's agent. Check your connection and try again." : "Something went wrong. Try rephrasing, or tap Feedback.";
async function handle(q, opt = {}) {
  q = q.trim(); if (!q) return;
  if (!opt.quiet) say(q, "me"); const qOrig = q; if (TR.hasIndic(q)) q = TR.toRoman(q);   // the model reads qOrig as typed; q (English letters) is only for code that matches names
  const prevQ = lastQ; lastQ = q;
  if (/^privacy$/i.test(q)) return openPanel("privacy");
  if (/^(why|about|why bubble|what is (this|bubble))\??$/i.test(q)) return openPanel("why");
  if (/^(help|what can you do|kya kar sakte( ho)?)\??$/i.test(q)) { say("Ask for something you'd otherwise open an app for. Bubble asks the companies' own agents and shows live answers here. Live today:", "bot"); chips(out); return; }
  const mc = memoryCommand(q);   // "my home is Bandra", "forget home", "what do you remember": a direct command, like connect and a pincode
  if (mc) { if (mc.cmd === "show") return say(memory.describe(), "bot");
    if (mc.cmd === "forget") { const k = memory.forget(mc.key); return say(k ? `Forgotten: ${k}.` : `I had nothing saved as "${mc.key}".`, "bot"); }
    if (mc.cmd === "set") { memory.set(mc.key, mc.value); return say(`Got it - ${mc.key}: ${mc.value}. Saved only on this device. I'll use it from now on.`, "bot"); } }
  const cm = q.match(/^connect\s+(.+)$/i);
  if (cm) { const want = cm[1].toLowerCase().replace(/[^a-z0-9 ]/g, ""), a = AG.AGENTS.find(x => x.login && (x.name.toLowerCase().includes(want) || x.id === want.replace(/ /g, "")));
    if (!a) { say(`Bubble doesn't know an app called "${cm[1]}" that needs connecting. Apps you can connect: ${AG.AGENTS.filter(x => x.login && AG.usable(x)).map(x => x.name).join(", ")}.`, "bot"); return; }
    if (!AG.usable(a)) { say(`${a.name} only lets apps it has approved connect, so Bubble can't connect it yet.`, "bot"); return; }
    say(connectNote(a.name), "bot");
    try { location.href = await AG.startConnect(a, "/"); } catch (e) { say(`${a.name} said: ${e.message}`, "bot"); }
    return; }
  if (/^(disconnect|logout|log out)\b/i.test(q)) { AG.AGENTS.forEach(AG.disconnect); say("Disconnected every app. Bubble holds no app access on this device.", "bot"); return; }
  if (await speakToStep(q)) return;
  const pm = q.match(/\b([1-9]\d{5})\b/), ucpItems = (pool.items || []).filter(x => x.act?.ucp);
  if (pm && ucpItems.length && /\b(deliver\w*|price|pincode|pin|ship\w*|to|total|final|landed|kitne|kitna)\b/i.test(q)) {   // "final price of 2 to 400064"
    const n = +(q.replace(pm[1], "").match(/\b(\d{1,2})\b/) || [])[1]; const it = (n && pool.items[n - 1]?.act?.ucp) ? pool.items[n - 1] : ucpItems[0];
    const c = [...out.querySelectorAll(".card")].reverse().find(x => x.textContent.includes(it.text.split(" · ")[0])) || out.lastElementChild; landedFor(it, c, pm[1]); return; }
  if (ucpItems.length && !pm && /\b(deliver\w*|pincode|pin ?code|pin)\b/i.test(q) && /\d{3,}/.test(q)) { say("A pincode has 6 digits, like 400064.", "bot"); return; }
  if (pm && !ucpItems.length && pool.items.length && /\b(final price|deliver\w*|pincode|pin code|landed)\b/i.test(q)) { say("The delivered price to a pincode works for stores that share their checkout with Bubble. Tap \"Also check international stores\" under the results to see those; the Indian store listings open on the store, which shows delivery there.", "bot"); return; }
  if (!opt.planned) {   // v2.3: the on-device LLM decides every new message; code below runs only what it decided
    if (!L.ready()) { pending.push(qOrig); say(brainBusy ? "Got it. I'll do this the moment Bubble's intelligence is ready." : "Bubble needs its intelligence first - tap the button above. I'll do this right after.", "dim"); return; }
    return agentTurn(qOrig, q, prevQ); }
  const carried = opt.planned ? null : S.carry(q, prevQ, pool.items.length > 0);   // "eggless" after a cake, "from andheri" after a cab, "pg instead" after flats: continue the last request
  if (carried) { q = carried; lastQ = q; say(`Reading that as: "${q}"`, "dim"); }
  const sc = opt.planned ? {kind: "new"} : S.classify(q, pool.items.length > 0, pool.items.slice(0, 40).map(i => `${i.text} ${i.price || ""}`).join(" "));   // one place decides what kind of message this is
  if (!opt.planned && ["impossible", "outside", "refuse", "upset", "small", "ask", "about"].includes(sc.kind)) { declineSay(q, sc); return; }
  if (sc.kind === "followup") { const fx = S.fixTypos(q); if (fx !== q.toLowerCase()) q = fx; }   // "aany sleeper" -> "any sleeper" before the filters read it
  if (!opt.planned && (sc.kind === "decide" || sc.kind === "comfort")) { chat(q, sc.kind); return; }
  const mo = !opt.planned && pool.items.length && lastSearch ? q.toLowerCase().match(/^(?:only |sirf )?(flights?|bus(?:es)?|trains?)(?: only| wala| wale)?$/) : null;
  if (mo) { const m = mo[1].replace(/s$/, "").replace(/^buse$/, "bus"); return handle(`${lastSearch.replace(/\b(bus|buses|flights?|trains?|jana hai|jaana hai)\b/gi, " ").replace(/\s+/g, " ").trim()} ${m}`, {fresh: true, quiet: true}); }   // "flight only" on mixed results: the same trip, that mode
  if (sc.kind === "new" || opt.planned) opt = {...opt, fresh: true};
  const two = sc.kind === "new" && !opt.split && !opt.planned ? S.splitAsk(q) : null;
  if (two) { const d = say(`Two things there. Doing the first now: "${two[0]}".`, "dim"); handle(two[0], {fresh: true, split: true, quiet: true}).then(() => { const n = say("Then:", "dim"); button(n, two[1], () => handle(two[1], {fresh: true, split: true})); scroll(); }); return; }
  const pick = opt.fresh ? null : pickFromLast(q);
  if (pick?.missing) { say(`Only ${lastItems.length} result${lastItems.length > 1 ? "s are" : " is"} on screen. Say 'book 1'${lastItems.length > 1 ? ` to 'book ${lastItems.length}'` : ""}, or ask afresh.`, "bot"); return; }
  if (pick && pick.it.act?.book) { bookTable(pick.it.act.book, prevQ || q); return; }
  if (pick) {
    const {it, guessed} = pick, d = say(`${guessed ? "The first one" : "This one"}: ${it.text} ${it.price || ""}\n${lastKind === "property" ? "It opens the listing on the site that has it - contact the owner or builder there, and never pay a token amount before visiting." : "Bubble can't log in or pay for you, so it opens the exact page - you finish there (seat, details, payment)."}${guessed ? (lastKind === "property" ? " Want another? Say 'open 2'." : " Want another? Say 'book 2' or 'cheapest'.") : ""}`, "bot");
    if (it.act?.url) d.appendChild(el("br")), d.appendChild(link(it.act.label, it.act.url));
    return;
  }
  const rf = pool.items.length && !opt.fresh ? R.parse(q) : null;
  if (rf) { showRefined(q, rf); return; }
  if (pool.items.length && !opt.fresh) {
    const r = await routeQ(q);
    if (r && r.sure && r.kind !== "new" && r.kind !== "best") { chat(q, r.kind); return; }    // fast lane: known follow-ups answered by code at once
    if (!L.ready() && brainBusy && brainPromise && !(r && r.sure && r.kind === "new" && r.p > 0.8)) {   // still getting ready: wait for it rather than guess
      const w = say("Bubble's intelligence is almost ready - one moment…", "dim"); await Promise.race([brainPromise.catch(() => {}), new Promise(z => setTimeout(z, 90000))]); w.remove(); }
    if (L.ready() && !(r && r.sure && r.kind === "new" && r.p > 0.8) && await think(q)) return;   // everything else: the on-device intelligence
    if (r && r.sure && r.kind === "best") { chat(q, "best"); return; }
    if (r && !r.sure && !T.isChat(q, true)) { clarify(q, r); if (!L.ready()) offerBrain(); return; }
    if (!(r && r.sure && r.kind === "new") && T.isChat(q, true)) { chat(q); return; }
  } else if (!opt.fresh && T.isChat(q, false)) { chat(q); return; }
  if (sc.kind === "followup" && pool.items.length && !opt.fresh) { chat(q); return; }   // about the results on screen: never a blind new search
  const my = ++current; window.__busy++;
  const prev = lock; let release; lock = new Promise(r => release = r); await Promise.race([prev, new Promise(r => setTimeout(r, 15000))]);
  const status = say("Understanding…", "dim"), t0 = performance.now(); let shown = false;
  try {
    lastSearch = q;
    const r = await C.handle(q, {planned: opt.planned, embed: ears ? embed : null, model: null, memory, relay: CFG.relay, approve: askApproval,
      log: m => { status.textContent = /asking|checking/i.test(m) ? m.replace(/^asking (.+)…$/, "Asking $1's agent…").replace(/^checking prices…$/, "Checking prices across stores…") : status.textContent; },
      onQuick: o => { if (my !== current) return; status.remove(); say(o.text, "bot"); linkButtons(o.links); shown = true; }});
    status.remove();
    if (r.kind === "connect" && r.connect?.length) {   // a food (or other) agent that serves signed-in customers: offer it right here, with why
      status.remove(); if (!shown) { say(r.text, "bot"); linkButtons(r.links); shown = true; }
      const d = say("", "dim"); for (const a of r.connect) button(d, `Connect ${a.name} for an order done by its agent`, () => { store.setItem("bubble.afterConnect", q); handle(`connect ${a.name}`); });
      scroll(); return; }
    if (r.live && r.kind !== "connect") { showLive(r, performance.now() - t0);
      if (r.live.items?.length && FD.WANTS_ACT.test(q) && !r.live.items.some(i => i.act?.book)) await offerAgents(q, r.form || {}, false, true);
      return; }
    const unclear0 = /couldn't tell|didn't get/i.test(r.text || "");
    if (unclear0 && !shown && pool.items.length && L.ready() && !opt.fresh && await think(q)) return;   // e.g. "same for sunday": the intelligence rebuilds the full request
    const unclear = unclear0, canOffer = r.kind !== "refused" && r.kind !== "help" && !/^(memory|forget|remember)/i.test(q);
    if (!shown && !(unclear && canOffer)) { say(r.text || "", r.kind === "refused" ? "err" : "bot"); if (r.links?.length) linkButtons(r.links); } if (/can't do that yet|doesn't let outside agents|no live results/i.test(r.text || "")) tellButton(q);
    const offered = canOffer ? await offerAgents(q, r.form || {}, r.kind === "links" && !["finance", "status"].includes(r.form?.need) && !FD.WANTS_ACT.test(q)) : false;
    if (!offered && unclear && canOffer && !shown) say(r.text || "", "bot");
    if (!offered && (r.kind === "help" || unclear)) chips(out);
    if (unclear) offerBrain();
  } catch (e) { console.log("handle error", e && e.stack); status.remove(); say(friendly(e), "err"); }
  finally { window.__busy--; release(); }
}



// ---- the on-device intelligence: reads the message with the context (ctx.js), proposes one action; the harness (harness.js)
// checks it against the results and carries it out. Nothing is sent anywhere; a proposal the harness can't verify is dropped.
const PICKED = {price: ["Cheapest", "Most expensive"], duration_min: ["Fastest", "Slowest"], departs: ["Earliest", "Latest"], arrives: ["Arrives first", "Arrives last"], carpet_sqft: ["Smallest", "Biggest"], rating: ["Lowest rated", "Best rated"], eta_min: ["Quickest delivery", "Slowest delivery"]};
async function think(q) {
  const list = pool.r ? R.apply(pool.items, pool.r) : pool.items;
  const c = CX.build({q, items: list, title: pool.title, by: pool.by, memory}), status = say("Thinking on this phone…", "dim");
  let res;
  try { let a = H.parse(await L.propose(CX.SYS, c.user, CX.PREFIX, llmMs()));
    if (a && a.action === "pick" && !["price", "duration_min", "departs", "carpet_sqft", "rating", "seats_left", "eta_min", "bhk"].includes(a.by))   // picking "the lowest name" means nothing: ask the model once more
      a = H.parse(await L.propose(CX.SYS, c.user + `\nCheck: "pick by ${a.by}" makes no sense. If the user named a brand or word, use filter on name with their words.`, CX.PREFIX, llmMs())) || a;
    const words = q.toLowerCase().replace(/\b(only|sirf|just|show|me|wala|wale|wali|the ones?)\b/g, " ").replace(/\s+/g, " ").trim();
    if (a && a.action === "pick" && !["price", "duration_min", "departs", "carpet_sqft", "rating", "seats_left", "eta_min", "bhk"].includes(a.by) && words)   // a known slip after the second try: narrow by the user's own words
      a = {action: "filter", where: [{field: "name", op: "in", value: [words]}]};
    res = H.run(a, c.fields, q); }
  catch (e) { status.remove(); if (/slow/.test(e.message)) say("That took too long on this phone, so Bubble answered without its intelligence.", "dim"); return false; }
  status.remove();
  const done = () => { say("Understood on this phone by Bubble's intelligence · checked against the results by code · nothing sent", "trace"); scroll(); return true; };
  if (res.type === "pick") { const it = c.shown[res.index], asked = /cheap|sast|price|fare|fast|jaldi|quick|early|pehle|late|big|bada|small|rating|rated|deliver/i.test(q);
    const conds = res.where.map(w => w.field === "ac" ? (w.value ? "AC" : "non-AC") : `${w.field} ${Array.isArray(w.value) ? w.value.join("/") : w.value}`);
    const lab = asked ? (PICKED[res.by] || [`Lowest ${res.by}`, `Highest ${res.by}`])[res.order === "highest" ? 1 : 0] + (conds.length ? ` (${conds.join(", ")})` : "")
      : `Bubble's pick (${[...conds, `${res.order} ${res.by.replace("_min", "").replace("carpet_sqft", "size")}`].join(", ")})`;
    say(`${lab}: ${res.index + 1}. ${it.text} ${it.price || ""}`, "bot");
    out.appendChild(pool.render(it)); lastItems = [it].filter(x => x.act || x.raw); return done(); }
  if (res.type === "filter") { if (!res.indices.length) { say(`None of the ${c.shown.length} results match that. Say another filter, or ask afresh.`, "bot"); return done(); }
    out.appendChild(el("div", "rtitle", `${res.indices.length} of ${c.shown.length}`)); const its = res.indices.map(i => c.shown[i]); for (const it of its) out.appendChild(pool.render(it));
    lastItems = its.filter(x => x.act || x.raw); return done(); }
  if (res.type === "none") { say("None of the results match that.", "bot"); return done(); }
  if (res.type === "compare") { chat(`compare ${res.indices.map(i => i + 1).join(" and ")}`, "compare"); return true; }
  if (res.type === "answer") { say(res.text, "bot"); return done(); }
  if (res.type === "clarify") return false;   // unsure: let Bubble's normal handling try before asking the user anything
  if (res.type === "ask_agent") { const url = (c.shown.find(x => x.act?.url) || {}).act?.url;
    const d = say(`That isn't in these results. ${pool.by || "The company"} would know: "${res.question}"${url ? " - it's usually on their page." : ""}`, "bot");
    if (url) { d.appendChild(el("br")); d.appendChild(link(`Open ${pool.by || "their page"}`, url)); } return done(); }
  if (res.type === "new_search") { handle(res.query, {fresh: true}); return true; }
  return false;   // invalid: the harness refused it, so the code path answers instead
}
// one offer, sized for this device; the download runs while the user keeps going
async function offerBrain(after = false) {
  return;   // v2.3: the intelligence is required and set up at start, never offered later
  if (L.ready() || brainBusy || pref.get("bubble.brain.offered") || BR.device().inApp) return;
  const t = await L.choose(); if (!t) return;
  pref.set("bubble.brain.offered", true);
  const dev = BR.device().mobile ? "phone" : "device";
  const d = say(`Picked for this ${dev}: Bubble's intelligence, ${t.size} - the most capable one that runs smoothly here. It lets Bubble understand follow-ups in your own words. One-time download, stays on this ${dev}. Best on Wi-Fi.`, "dim");
  button(d, `Download intelligence (${t.size})`, () => { d.remove(); startBrain(t); });
}
let brainBusy = false, brainPromise = null;
// progress as bubbles: each one fills as the download moves, then they float up and pop when the intelligence is ready
(() => { const st = document.createElement("style"); st.textContent = `
.brain{margin:8px 0}.brain .row{display:flex;gap:6px;margin:6px 0}.brain .b{width:16px;height:16px;border-radius:50%;border:1.5px solid #6cf;opacity:.5;transition:all .6s}
.brain .b.on{background:radial-gradient(circle at 35% 35%,#bff,#39f);opacity:1;animation:float 2.4s ease-in-out infinite}
.brain.done .b{animation:pop .7s forwards}@keyframes float{0%,100%{transform:translateY(0)}50%{transform:translateY(-4px)}}
@keyframes pop{60%{transform:translateY(-14px) scale(1.25);opacity:1}100%{transform:translateY(-22px) scale(0);opacity:0}}`; document.head.appendChild(st); })();
function bubbles(t) {
  const box = el("div", "brain"), txt = el("div", "line dim", ""), row = el("div", "row"), N = 12;
  for (let i = 0; i < N; i++) { const b = el("span", "b"); b.style.animationDelay = (i * 0.15) + "s"; row.appendChild(b); }
  box.append(row, txt); out.appendChild(box); scroll();
  const set = (f, prep, label) => { [...row.children].forEach((b, i) => b.classList.toggle("on", i < Math.round(f * N))); if (label) { txt.textContent = label; return; }
    txt.textContent = prep ? `Preparing Bubble's intelligence on this device · ${Math.round(f * 100)}% · almost there` : `Getting Bubble's intelligence for this device (${t.size}) · ${Math.round(f * 100)}% · keep chatting meanwhile`; };
  set(0); return {set, done: m => { box.classList.add("done"); setTimeout(() => { row.remove(); txt.textContent = m; }, 750); }, fail: m => { row.remove(); txt.textContent = m; }};
}
const SITE = "bubble.connectswapnil.workers.dev";
function blockScreen(why) {
  const d = say(why === "device" ? `Bubble is an AI agent that thinks on your own device, and this device can't run its intelligence.\nOpen ${SITE} on a recent phone or laptop in Chrome, Safari, Edge or Firefox.` : `Bubble is an AI agent that thinks on your own device, and this browser can't run its intelligence.\nOpen ${SITE} in Chrome, Safari, Edge or Firefox.`, "bot");
  button(d, "Copy the link", async () => { try { await navigator.clipboard.writeText("https://" + SITE); d.append(el("div", "dim", "Copied. Paste it in Chrome, Safari, Edge or Firefox.")); } catch { d.append(el("div", "dim", `Copy this: https://${SITE}`)); } });
  inp.disabled = true; inp.placeholder = "Open Bubble in Chrome, Safari, Edge or Firefox";
}
const why = t => t.cpu ? `${t.name}, ${t.size}. This browser can't use the device's graphics chip, so Bubble's intelligence runs on the processor and replies may take several seconds. We know, and it gets faster as Bubble improves.`
  : t.id === "q-4b" ? `Qwen 3.5 4B, ${t.size} - the most capable model Bubble offers. This device can hold it, so follow-ups and loose wording are understood best.`
  : t.id === "b2-4b" ? `Bonsai 2 4B, ${t.size} - a stronger model this device can hold.` : `Bonsai 2 2B, ${t.size} - small, quick to download and runs on any recent device. If this device turns out fast, Bubble will offer a smarter model.`;
function demo() {   // while it downloads: a real job Bubble did, replayed
  const lines = ["> kal pune se goa bus", "Understood: bus · Pune → Goa · tomorrow", "Asked AbhiBus's agent · 24 buses", "> sasta wala, window seat", "Picked: VRL Travels AC sleeper, seat L5 · ₹850", "Review: goes only to AbhiBus → Confirm → seat held, pay on AbhiBus"];
  const box = el("div", "demo"); box.append(el("div", "dim", "While it downloads - a real booking Bubble did:")); out.appendChild(box);
  lines.forEach((l, i) => setTimeout(() => { box.append(el("div", l.startsWith(">") ? "line me" : "line dim", l)); scroll(); }, 1200 + i * 1800));
}
async function requireBrain() {
  if (new URLSearchParams(location.search).get("llm") === "test") return;   // tests plug in their own engine
  const d = BR.device();
  if (/MSIE|Trident/.test(navigator.userAgent || "")) { blockScreen("browser"); return; }   // in-app browsers (WhatsApp...) are judged by what they can run, below
  const was = L.wasOn(), all = [...L.TIERS, ...L.CPU_TIERS], t = (was && all.find(x => x.id === was)) || await L.choose();
  if (!t) { blockScreen(d.inApp ? "browser" : "device"); return; }
  if (was && await L.present(t)) { startBrain(t, true).then(() => L.ready() && runPending()); return; }
  const dev = d.mobile ? "phone" : "device", box = say(`Bubble is an AI agent that thinks on this ${dev}. First it needs its intelligence - a one-time download, kept on this ${dev}, never sent anywhere.\nPicked for this ${dev}: ${why(t)}\nYou can type your first request now; Bubble does it the moment it's ready. Best on Wi-Fi.`, "bot");
  button(box, `Get Bubble's intelligence (${t.size})`, () => { box.querySelector("button")?.remove(); demo(); startBrain(t).then(() => L.ready() && runPending()); });
}
// shown once, only after this device proved fast on the small model; the small one keeps answering while the bigger one downloads
let upgrading = false;
function offerUpgrade(up) {
  const d = say(`This device runs Bubble fast. A smarter model (${up.size}) understands follow-ups and loose wording better. Want it? Bubble keeps working while it downloads. Best on Wi-Fi.`, "dim");
  button(d, `Upgrade (${up.size})`, () => { d.remove(); upgrading = true; startBrain(up).finally(() => { upgrading = false; }); });
  button(d, "Not now", () => { L.declineUpgrade(); d.remove(); });
}
async function startBrain(t, quiet = false) {
  brainBusy = true; const ui = quiet ? null : bubbles(t);
  try { brainPromise = (async () => { await L.load(t, (f, prep) => ui?.set(f, prep));
      if (!/[?&]llm=test/.test(location.search)) {   // measure the real speed here; too slow means the next smaller model, never a timeout on every request
        ui?.set(0.995, true, "Checking how fast it runs on this device…");
        const ms = await L.measure(P.SYS1);
        if (ms > L.SLOW_MS) { const next = await L.stepDown();
          if (next) { ui?.done(`That model takes ${Math.round(ms / 1000)} s per step on this device, too slow for Bubble. Switching to a lighter one (${next.size}).`); brainBusy = false; await startBrain(next, true); return "switched"; } }
        else { if (upgrading) for (const s of await L.stored()) if (s.tier.id !== t.id) await L.remove(s);   // the bigger model passed: the small one goes, never two kept
          const up = await L.upgradeFor(ms); if (up) setTimeout(() => offerUpgrade(up), 0); } } })();
    const r = await brainPromise; if (r !== "switched" && L.ready()) ui?.done(upgrading ? `Upgraded. Bubble now uses the ${t.size} model on this device.` : "Ready. Bubble's intelligence is on this device."); }
  catch (e) { ui?.fail(/Quota|space|storage/i.test(String(e?.message)) ? "This browser won't save it (private mode or full storage). Bubble needs it to work - try a normal window, or free some space." : "The download stopped. Bubble needs it to work - try again, on Wi-Fi if you can."); const r = say("", "dim"); button(r, "Try again", () => { r.remove(); startBrain(t).then(() => L.ready() && runPending()); }); }
  finally { brainBusy = false; }
}

// ---- v2.3: one turn of the agent. LLM call 1 understands, finder retrieves, LLM call 2 picks the agent, the executors act,
// LLM call 4 sums up. The harness (plan.js check*) keeps only what the user said; guardrails refuse tricks, money moves and impossible trips.
let pending = [], askPending = "", askU = null, lastPlan = null;   // askU: the LLM's reading of the request Bubble asked about, completed by the answer
const LLM_TEST = new URLSearchParams(location.search).get("llm") === "test";
const llmMs = () => LLM_TEST ? 240000 : L.timeout();   // from this device's measured speed, not a fixed number   // tests run the model on a slow server processor   // askPending: Bubble just asked for a missing detail; the next message answers it
const poolText = () => pool.items.slice(0, 40).map(i => `${i.text} ${i.price || ""}`).join(" ");
function critic(u, rom, hasPool) {   // a second look: when the model's reading disagrees with plain signs in the message, it is asked once more
  if (!u) return null; const g = S.classify(rom, hasPool, poolText()), pl = IN.findPlaces(rom).places;
  const onlyW = rom.replace(/\b(only|sirf|just|wala|wale|wali|show|me)\b/gi, " ").trim().toLowerCase();
  if (u.kind === "new" && hasPool && /\b(only|sirf|just)\b/i.test(rom) && !pl.length && onlyW && poolText().toLowerCase().includes(onlyW)) return "What the user names is already on screen: this is a followup that narrows the results.";
  if (["ask", "chat"].includes(u.kind) && hasPool && ["followup", "decide", "comfort"].includes(g.kind)) return "The results on screen are what the user means: this is a followup about them.";
  if (u.kind === "ask" && g.need?.strong && u.need !== g.need.need) return `Check the job type: this looks like ${g.need.need}, not ${u.need}.`;
  if (u.kind === "new" && hasPool && g.kind === "followup") return "The message names nothing new; it is about the results on screen (followup), unless it clearly asks for a new job.";
  if (u.kind === "followup" && g.kind === "new" && (g.need?.strong || pl.length)) return "The message names a new product, dish or place: it is a new job (new).";
  if (["chat", "ask"].includes(u.kind) && g.need?.strong && (pl.length || g.need.item)) return "The message asks for a job with enough detail: kind is new.";
  if (u.kind === "new" && u.need !== g.need?.need && g.need?.strong && ["shopping", "food", "bus", "train", "flight", "rent"].includes(g.need.need)) return `Check the job type: this looks like ${g.need.need}, not ${u.need}.`;
  if (u.kind === "new") {   // every word the user said should show up in the reading; a dropped word is sent back once
    const STOPW = /^(i|me|my|mujhe|muje|want|need|chahiye|please|pls|plz|only|sirf|just|instead|of|the|a|an|for|to|in|at|near|from|se|ka|ki|ke|ko|hai|mein|me|and|or|show|find|get|give|book|buy|order|kar|karo|do|some|any|one|ones|wala|wali|wale|under|below|within|budget|rs|inr|kal|aaj|today|tomorrow|tonight|parso|this|next|week|weekend|on)$/;
    const got = [u.item, u.from, u.to, u.place, u.need, u.when, u.date, u.search].join(" ").toLowerCase();
    const miss = rom.toLowerCase().split(/[^a-z0-9]+/).filter(w => w.length > 1 && !STOPW.test(w) && !/^\d+k?$/.test(w) && !got.includes(w));
    if (miss.length && miss.length <= 3) return `Your reading leaves out the user's words: ${miss.join(", ")}. Put them where they belong (usually item), and keep the previous request's details if the user is changing it.`; }
  const num = rom.replace(/,/g, "").match(/\b(?:under|below|within|upto|up to|budget|max|less than|ke andar|tak)\s*(?:rs\.?|₹)?\s*(\d{3,7})/i);
  if (u.kind === "new" && num && !u.budget) return `The user gave a budget: ${num[1]} rupees. Put it in budget.`;
  if (u.kind === "new" && g.need?.item && u.item && g.need.item.split(" ").length > u.item.split(" ").length && u.need === "shopping") return `Keep the user's full product words in item: "${g.need.item}".`;
  if (["bus", "train", "flight"].includes(u.need) && ["new", "ask"].includes(u.kind) && (!u.from || !u.to) && pl.length >= 2) return `The message names two places (${pl.map(x => x.name).join(", ")}): fill from and to in the order the user meant.`;
  return null;
}
const BUILTIN = {bus: ["abhibus", "paytm"], train: ["yaanmitra"], flight: ["paytm", "kiwi"], food: ["indiarestros"], cake: ["indiarestros"], shopping: ["cheapest", "shop"], rent: ["squareyards"]};
async function agentTurn(qo, rom, prevQ) {
  const g = S.classify(rom, pool.items.length > 0);   // guardrails only: these never reach a company or the model's judgment
  if (g.kind === "impossible" || g.kind === "refuse") { declineSay(qo, g); return; }
  const two = S.splitAsk(rom);   // two jobs in one message: the model takes them one at a time
  if (two) { say(`Two things there. Doing the first now: "${two[0]}".`, "dim"); await agentTurn(two[0], two[0], prevQ); const n = say("Then:", "dim"); button(n, two[1], () => handle(two[1])); return; }
  window.__busy++; try { return await agentInner(qo, rom, prevQ); } finally { window.__busy--; }
}
async function agentInner(qo, rom, prevQ) {
  const hasPool = pool.items.length > 0, st = say("Thinking on this device", "dim think"), t0 = performance.now();
  const ctx = {onScreen: hasPool ? `${pool.title || "results"}: ` + pool.items.slice(0, 4).map((x, i) => `${i + 1}. ${String(x.text).slice(0, 70)} ${x.price || ""}`).join("; ") : "", lastAsk: askPending, prev: lastPlan ? (lastPlan.q || P.canonical(lastPlan)) : "", prevJson: lastPlan ? JSON.stringify(Object.fromEntries(["need", "item", "from", "to", "place", "date", "budget"].filter(k => lastPlan[k]).map(k => [k, lastPlan[k]]))) : "", places: IN.findPlaces(rom).places.map(x => x.name), days: (rom.toLowerCase().match(/\b(day after tomorrow|parso|kal|aaj|tomorrow|today|tonight|this weekend|next week)\b/) || [""])[0].replace(/^kal$/, "kal (tomorrow)").replace(/^aaj$/, "aaj (today)").replace(/^parso$/, "parso (day after tomorrow)")}; askPending = "";
  let u = null;
  try { u = P.check1(await L.propose(P.SYS1, P.user1(qo, ctx), P.PRE1, llmMs()), qo, {hasPool, prev: ctx.prev});
    const hint = critic(u, rom, hasPool);
    if (hint) { const u2 = P.check1(await L.propose(P.SYS1, P.user1(qo, ctx) + "\nCheck: " + hint, P.PRE1, llmMs()), qo, {hasPool, prev: ctx.prev}); if (u2) u = u2; } }
  catch (e) { st.remove(); say(/slow/.test(e.message) ? "Bubble's intelligence took too long on this device. Try again in a moment." : "Bubble's intelligence couldn't read that. Try saying it another way.", "bot"); return; }
  st.remove();
  if (!u) { say("I couldn't follow that. Say it like \"bus pune to goa tomorrow\" or \"biryani in indore\".", "bot"); return; }
  const ms = Math.round(performance.now() - t0);
  if (askU && ["new", "ask", "chat"].includes(u.kind) && !/^(no|cancel|stop|leave it|chhodo)\b/i.test(rom)) {   // an answer to Bubble's question completes that request: what the LLM read then, plus what it reads now
    const same = !u.need || u.need === "other" || u.need === askU.need;
    if (same) { const m = {...askU}; for (const k of ["item", "from", "to", "place", "date", "budget", "search"]) if (u[k]) m[k] = u[k];
      const gap = (P.JOBS[m.need]?.needs || []).filter(k => !m[k]);
      if (gap.length === 1 && rom.trim().split(/\s+/).length <= 5) m[gap[0]] = u[gap[0]] || u.place || u.item || u.to || u.from || rom.trim();   // the answer to "Where?" is the place
      u = {...m, kind: "new"}; } }
  askU = null; askPending = "";   // the question was answered (or set aside); a new one is set below when Bubble asks again
  if (u.kind === "chat" || u.kind === "refuse") { say(u.say || (u.kind === "refuse" ? "Bubble can't help with that." : "Hi. What do you need?"), "bot"); if (u.kind === "chat" && /news|weather|traffic|score|joke/i.test(rom)) tellButton(qo); return; }
  if (u.kind === "new") { const c = P.complete(u, rom, memory.profile);   // the job's contract: every detail it needs, said, remembered or asked
    if (c.ask) { say(c.ask, "bot"); askPending = qo; askU = u; return; } u = c.u; if (c.note) say(c.note, "dim"); }
  if (u.kind === "ask") { say(u.say || "Tell me a bit more - where, or from where to where?", "bot"); askPending = qo; askU = u.need ? u : null; return; }
  if (u.kind === "new" && !hasPool && u.need === "other" && !u.item && !u.place && !u.from && !u.search && !FD.suggest(rom).length) { say("There are no results on screen yet. Tell me what you need, like \"bus pune to goa tomorrow\".", "bot"); return; }
  if (u.kind === "decide") { if (hasPool) chat(rom, "decide"); else say("There are no results on screen yet. Search first, then say \"you decide\".", "bot"); return; }
  if (u.kind === "followup") {
    if (await think(rom)) return; const rf = R.parse(rom); if (rf) { showRefined(rom, rf); return; } const pick = pickFromLast(rom); if (pick && pick.it.act?.url) { const d = say(`This one: ${pick.it.text} ${pick.it.price || ""}`, "bot"); d.appendChild(el("br")); d.appendChild(link(pick.it.act.label, pick.it.act.url)); return; } chat(rom); return; }
  // a new job
  lastPlan = {...u, q: qo};
  const can = P.canonical(u), bits = [u.need !== "other" && u.need, u.item, u.from && u.to ? `${u.from} → ${u.to}` : u.from || u.to, u.place, u.date, u.budget && "under ₹" + u.budget.toLocaleString("en-IN")].filter(Boolean);
  say(`Understood: ${bits.join(" · ") || u.search} (${(ms / 1000).toFixed(1)} s on this device)`, "dim");
  { const asked = (rom.toLowerCase().match(/[a-z]{4,}/g) || []), APPROVED = {swiggy: "Swiggy", zomato: "Zomato", cleartrip: "Cleartrip"}, ASKED = new Set(["Swiggy", "Zomato"]);   // companies whose agents admit only apps they approve
    let who = asked.map(w => APPROVED[w]).find(Boolean);
    if (!who) { try { await FD.load(); } catch {} const c = FD.closed().find(a => { try { const p = new URL(a.u).hostname.split("."); const site = p.length > 2 ? p[p.length - 2] : p[0]; return asked.includes(site); } catch { return false; } }); if (c) who = new URL(c.u).hostname.split(".").slice(-2, -1)[0].replace(/^\w/, ch => ch.toUpperCase()); }
    const listed = asked.some(w => APPROVED[w]);
    if (who) say(listed ? (ASKED.has(who) ? `${who}'s own agent only works with apps ${who} has approved, so Bubble can't use it yet. Bubble has asked ${who} for access. Meanwhile, here's what other companies' agents can do for this.` : `${who}'s own agent only works with apps ${who} has approved, so Bubble can't use it yet. Meanwhile, here's what other companies' agents can do for this.`)
      : `${who}'s own agent needs a sign-in that Bubble can't do yet, so Bubble can't use it today. Meanwhile, here's what other companies' agents can do for this.`, "bot"); }
  const cands = (BUILTIN[u.need] || []).map(id => AG.AGENTS.find(a => a.id === id)).filter(a => a && AG.usable(a)).map(a => ({id: a.id, name: a.name, does: a.does.join(", ") + (a.login ? " (after you sign in)" : ""), builtin: true}));
  let found = []; try { await FD.load(); let qvec = null; if (ears && slowEars < 2) try { qvec = (await within(ears.createEmbedding({input: FD.QUERY_PREFIX + (u.search || can)}), 4000)).data[0].embedding; } catch { slowEars++; }
    found = FD.suggest(`${rom} ${u.search} ${can}`, {qvec, limit: 4, said: rom}); } catch {}   // your own words first: a company you name must not be lost in the paraphrase
  const bh = new Set(AG.AGENTS.map(a => { try { return new URL(a.url).host; } catch { return ""; } }));
  for (const x of found) { let hh = ""; try { hh = new URL(x.u).host; } catch {} const b = AG.AGENTS.find(a => a.url && hh && new URL(a.url).host === hh && AG.usable(a));
    if (b && BUILTIN[u.need]?.includes(b.id)) continue;   // the same company Bubble already drives fully: offer it once, as the built-in
    if (b && !cands.some(c => c.id === b.id) && b.does.some(d => d.startsWith(u.need))) { cands.push({id: b.id, name: b.name, does: b.does.join(", "), builtin: true}); continue; }
    if (!bh.has(hh)) cands.push({id: "f" + cands.length, name: nice(x.n) || host(x.u), does: x.d, x}); }
  const own = cands.find(c => c.x?.named);   // you named the company and its own agent does this: that one, no guessing
  let pick = own ? own.id : cands[0]?.builtin ? cands[0].id : null;   // the LLM already named the job; where Bubble has a company agent for it and nothing competes, no second call (faster on phones)
  if (cands.length && !pick) try { pick = P.check2(await L.propose(P.SYS2, P.user2(u, cands), P.PRE2, llmMs()), cands); } catch {}
  if (pick === "none") { const strong = cands.find(c => c.x && (c.x.hits || 0) >= 2);   // the LLM said none, but an agent matches two of your own words: it looks again, once
    if (strong) try { const p2 = P.check2(await L.propose(P.SYS2, P.user2(u, cands) + `\nCheck: ${strong.id} (${strong.name}: ${String(strong.does).slice(0, 90)}) matches the words the user said. Pick it if it does this job.`, P.PRE2, llmMs()), cands); if (p2) pick = p2; } catch {} }
  if (!cands.length || pick === "none" || !pick) {
    if (cands.length && !pick) pick = cands[0].id;   // the model gave no valid answer: the first candidate, which the user still confirms
    else { say("Bubble can't do that yet. None of the companies' agents it can reach does this today.", "bot"); tellButton(qo); return; } }
  const c = cands.find(x => x.id === pick);
  if (c.builtin) { await handle(can || rom, {fresh: true, planned: u, quiet: true}); return sumUp(qo); }
  let a = c, rest = cands.filter(x => x !== c && !x.builtin && x.x);   // if an agent doesn't answer, the LLM chooses again among the rest, or none
  for (let tries = 0; a && tries < 3; tries++) { say(`Asking ${a.name}'s agent…`, "dim"); if (await tryAgentLLM(a.x, qo, u) !== false) return;
    if (!rest.length) break; let p2 = null; try { p2 = P.check2(await L.propose(P.SYS2, P.user2(u, rest), P.PRE2, llmMs()), rest); } catch {}
    a = p2 && p2 !== "none" ? rest.find(x => x.id === p2) : null; rest = rest.filter(x => x !== a); }
  say("None of the agents that do this answered just now. Try again in a minute.", "bot"); tellButton(qo);
}
async function sumUp(qo) {   // LLM call 4: one line about the results, rejected if it states a number that isn't in them
  if (!pool.items.length || !L.ready()) return;
  try { const s = P.check4(await L.propose(P.SYS4, P.user4(qo, pool.items), P.PRE4, llmMs()), pool.items); if (s) say(s, "bot"); } catch {}
}
async function tryAgentLLM(x, qo, u) {
  const who = {name: host(x.u).split(".")[0].replace(/^\w/, ch => ch.toUpperCase()), host: new URL(x.u).host}, ag = FD.agentFor(x); FD.setInr(x.i);
  try { await ag.open(); } catch (e) { say(`${host(x.u)}'s agent didn't answer just now.`, "dim"); return false; }
  const tools = FD.rankTools(ag.list || [], qo).filter(t => B.startable(t)).slice(0, 8);
  if (!tools.length) { say(`${host(x.u)}'s agent only offers tools that move money or erase things. Bubble never runs those.`, "bot"); return; }
  let ch = null; try { ch = P.check3(await L.propose(P.SYS3, P.user3(qo, u, tools), P.PRE3, llmMs()), tools, qo); } catch {}
  const head = el("div", "fform"); out.appendChild(head); head.append(el("div", "tname", `${who.name}: ${(ch?.tool || tools[0]).name.replace(/_/g, " ")}`));
  let r = await stepForm(ag, who, ch?.tool || tools[0], {q: qo, probe: true, form: {need: u.need, item: u.item, place: u.place}}, head, {pre: ch?.args || {}});
  if (r === "broken") {   // that tool failed on the agent's side: the LLM picks another of its tools, once
    const rest = tools.filter(t => t !== (ch?.tool || tools[0])); let c2 = null; try { c2 = P.check3(await L.propose(P.SYS3, P.user3(qo, u, rest), P.PRE3, llmMs()), rest, qo); } catch {}
    head.replaceChildren(el("div", "tname", `${who.name}: ${String((c2?.tool || rest[0])?.name || "").replace(/_/g, " ")}`));
    if (rest.length) r = await stepForm(ag, who, c2?.tool || rest[0], {q: qo, probe: true, form: {need: u.need, item: u.item, place: u.place}}, head, {pre: c2?.args || {}}); }
  if (r === "broken") { head.remove(); say(`${who.name}'s agent had an error just now. Trying another.`, "dim"); return false; }
  if (r === "paid") { head.remove(); say(`${who.name}'s agent wants a paid key for this. Trying another.`, "dim"); return false; }
}
async function runPending() { const q = pending.shift(); if (q) { await handle(q, {quiet: true}); runPending(); } }
// ---- conversation about the last answer: the router (on this device) picks what is being asked; code works out every fact
async function routeQ(q) {
  try { await RT.load(!!ears); } catch { return null; }
  let v = null;
  if (ears && slowEars < 2) try { v = (await within(ears.createEmbedding({input: RT.prefix() + q}), 4000)).data[0].embedding; } catch { slowEars++; }
  return RT.route(q, v);
}
function declineSay(q, sc) {
  say(S.reply(sc), "bot");
  if (sc.kind === "outside" || sc.kind === "upset") tellButton(q);
  scroll();
}
function tellButton(q) {
  const d = say("", "dim"); d.appendChild(link("Tell Swapnil you need this", S.tellLink(q)));
}
function clarify(q, r) {
  const d = say("Did you mean:", "dim");
  for (const k of [r.kind, r.second]) button(d, RT.LABEL[k], () => { d.remove(); k === "new" ? handle(q, {fresh: true}) : chat(q, k); });
}
function chat(q, kind = null) {
  const a = T.answer(q, pool.r ? R.apply(pool.items, pool.r) : pool.items, SHOW, kind);
  if (!a) { say("Search for something first, like a flight or a train. Then ask me about the results.", "bot"); return; }
  say(a.text, "bot");
  say("Worked out on this phone from the results above · nothing sent", "trace");
  if (a.kind === "unknown" && !L.ready()) offerBrain();
  scroll();
}
// ---- what Bubble keeps on this phone, always visible in the panel, each removable with one tap
const STORED = [[/embeddinggemma/i, "Understanding model", "Helps Bubble understand casual wording and follow-ups."], [/qwen/i, "Old reply model", "Bubble no longer uses this."]];
async function storedModels() {
  try { const list = await BR.newEngine().cacheManager.list(); const out = [];
    for (const [re, name, why] of STORED) { const f = list.filter(x => re.test(x.metadata?.originalURL || x.name)); if (f.length) out.push({name, why, size: f.reduce((a, x) => a + x.size, 0), files: f.map(x => x.name), re}); }
    return out; } catch { return []; }
}
const gb = n => n >= 1e9 ? (n / 1e9).toFixed(1) + " GB" : Math.round(n / 1e6) + " MB";
async function removeModel(m) {
  const cm = BR.newEngine().cacheManager; await cm.deleteMany(x => m.files.includes(x.name));
  if (m.re.test("embeddinggemma")) { pref.set("bubble.ears", null); try { await ears?.exit?.(); } catch {} ears = null; }
  if (m.re.test("qwen")) pref.set("bubble.talk", null);
}

// ---- doing, not just finding: a company's action tool runs only after the user fills its form here and taps Confirm.
// Name, phone and email are typed on this device, kept only in this browser if the user ticks "remember", and go only to that company.
const contact = {get: () => pref.get("bubble.contact") || {}, set: v => pref.set("bubble.contact", v)};
const PERSONAL_RE = /(^|\.|_)(name|full_?name|first_?name|last_?name|(passenger|contact|customer|guest|traveller|user|your)_?name)$|phone|mobile|whatsapp|e_?mail|address/i;
const PERSONAL = {test: k => PERSONAL_RE.test(String(k).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase()) && !/(index|stock|product|company|symbol|city|place|item|dish|restaurant|hotel|file|display)_name$/i.test(String(k).replace(/([a-z0-9])([A-Z])/g, "$1_$2").toLowerCase())};   // a person's details, not an index or product name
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
const HIDE = /^(agent_?name|agent|client|source|utm\w*|dry_run|idempotency_key|terms_accepted_at|user_agent|confirmed|user_confirmed|channel|sign_?in)$/i;
const emb = async s => { if (slowEars >= 2) throw new Error("slow"); return (await within(ears.createEmbedding({input: s}), 4000)).data[0].embedding; };
function inputFor(f, v) {
  let inp; if (f.en) { inp = el("select"); if (f.multi) inp.multiple = true; if (!f.req || v == null) { const o0 = el("option", "", f.req ? "Choose…" : "Any"); o0.value = ""; inp.appendChild(o0); } f.en.forEach((z, i) => { const o = el("option", "", String(f.lab?.[i] ?? z)); o.value = z; inp.appendChild(o); }); }
  else if (f.ty === "boolean") { inp = el("input"); inp.type = "checkbox"; }
  else { inp = el("input"); inp.type = /email/i.test(f.k) ? "email" : /phone|mobile|whatsapp/i.test(f.k) ? "tel" : /YYYY-MM-DD/.test(f.desc) || /(^|_)date$/i.test(f.k) ? "date" : f.ty === "integer" || f.ty === "number" ? "number" : "text"; inp.placeholder = String(f.p.default ?? f.p.examples?.[0] ?? ""); }
  if (v != null) { if (inp.type === "checkbox") inp.checked = !!v; else if (inp.multiple) { const want = (Array.isArray(v) ? v : String(v).split(",")).map(z => String(z).trim()); for (const o of inp.options) o.selected = want.includes(o.value); } else inp.value = Array.isArray(v) ? v.join(", ") : v; }
  inp.dataset.t = f.ty; return inp;
}
const human = k => String(k).replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/_/g, " ").toLowerCase();
const label = f => { const d = (f.desc || "").replace(/[,;(]?\s*(e\.g\.?|eg|for example|such as)\b.*$/i, "").trim(); return `${human(f.k)}${f.req ? " *" : ""}${d && !f.en && !PERSONAL.test(f.k) && !/\b(the )?user\b/i.test(d) ? " - " + d.slice(0, 90) : ""}`; };   // a choice list needs no explanation; agent-speak ("the user said") is never shown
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
    let v; if (i.type === "checkbox") { if (!i.checked) continue; v = true; } else if (i.multiple) { v = [...i.selectedOptions].map(o => o.value).filter(Boolean); if (!v.length) continue; } else { v = i.value.trim(); if (v === "") continue; v = i.dataset.t === "integer" || i.dataset.t === "number" ? Number(v) : i.dataset.t === "array" ? v.split(",").map(z => z.trim()).filter(Boolean) : v; }
    const path = k.split("."); if (path.length === 3) { const arr = args[path[0]] = args[path[0]] || []; (arr[+path[1]] = arr[+path[1]] || {})[path[2]] = v; } else args[k] = v; }
  const missing = [];
  for (const f of fs) { if (f.req && args[f.k] == null) missing.push(f.k.replace(/_/g, " "));
    if (f.sub && Array.isArray(args[f.k])) args[f.k].forEach((o, i) => { for (const s of f.sub) if (s.req && (o || {})[s.k] == null) missing.push(`${f.k.replace(/_/g, " ").replace(/s$/, "")} ${i + 1} ${s.k.replace(/_/g, " ")}`); }); }
  return {args, missing};
}
const flatSum = args => Object.entries(args).filter(([k]) => !B.isId(k) && !HIDE.test(k)).map(([k, v]) => `${human(k)}: ${Array.isArray(v) ? v.map(o => typeof o === "object" ? Object.values(o).join(" ") : o).join("; ") : v}`).join("\n");
async function stepForm(ag, who, t, ctx, after, opt = {}) {
  const box = el("div", "fform"); if (after?.after) after.after(box); else out.appendChild(box);
  const act = FD.kind(t) === "act", fs = B.fieldsOf(t.inputSchema).filter(f => !HIDE.test(f.k)).sort((a, b) => b.req - a.req).slice(0, 14);
  const pre = {...await B.fill(t, who.host, {...ctx, contact: contact.get()}, ears ? emb : null), ...(opt.pre || {})};
  box.append(el("div", "tname", `${who.name}: ${opt.title || t.title || t.name.replace(/_/g, " ")}${act ? " ✋" : ""}`));
  if (opt.said && Object.keys(opt.said).length) box.append(el("div", "line using", "Filled from what you said. Check it, then " + (act ? "tap Review." : "tap Run.")));
  readyLists(fs, ctx.ready);
  // What the person sees: what they must fill or choose, and anything personal. The rest (already known, or optional extras) stays under "More options".
  const DEF = /\b(default|null or empty|empty for all|leave (it )?(blank|empty)|pass 0|optional)\b/i;   // the agent's own schema says this may be left out
  for (const f of fs) if (f.req && !f.sub && !PERSONAL.test(f.k) && pre[f.k] == null && DEF.test(f.desc || "")) { f.req = false; const d = (f.desc || "").match(/default[^\d]{0,12}(\d+)/i); if (/integer|number/.test(f.ty)) pre[f.k] = d ? +d[1] : /pass 0/i.test(f.desc) ? 0 : undefined; else if (f.ty === "string") pre[f.k] = ""; }
  const main = fs.filter(f => (f.req && !(B.isId(f.k) && pre[f.k] != null)) || PERSONAL.test(f.k) || f.sub), extra = fs.filter(f => !main.includes(f));
  if (!act && main.every(f => !f.req || pre[f.k] != null) && !opt.form) { box.remove(); const w = el("div"); if (after?.after) after.after(w); else out.appendChild(w);   // a lookup with nothing to fill: just do it
    const args = Object.fromEntries(Object.entries(pre).filter(([, v]) => v != null && v !== "")); return finishLookup(ag, who, t, ctx, args, w); }
  const fields = el("div"); box.append(fields); drawFields(fields, main, pre);
  active = {form: {box, fs, act, redo: values => { const {args} = collect(box, fs); box.remove(); return stepForm(ag, who, t, ctx, after, {...opt, pre: {...args, ...values}, form: true, said: values}); }}, items: null};
  if (pendingWords && fs.some(f => PERSONAL.test(f.k) || f.sub?.some(x => PERSONAL.test(x.k)))) { const w0 = pendingWords; pendingWords = ""; const leaf = []; fs.forEach(f => leaf.push(f)); const v = SP.fillFromWords(leaf, w0); if (Object.keys(v).length) setTimeout(() => active.form?.redo(v), 0); }
  const cont = Object.keys(ctx.carry || {}).length > 0;
  if (cont) { for (const f of extra) if (pre[f.k] != null && pre[f.k] !== "" && typeof pre[f.k] !== "object") { const h = el("input"); h.type = "hidden"; h.value = pre[f.k]; h.dataset.k = f.k; h.dataset.t = f.ty; fields.append(h); } }
  else if (extra.length) { const more = el("details", "more"); more.append(el("summary", "", "More options")); const mx = el("div"); more.append(mx); drawFields(mx, extra, pre); fields.append(more); }
  const personal = fs.some(f => PERSONAL.test(f.k) || f.sub?.some(s => PERSONAL.test(s.k)));
  let cb; if (personal) { const keep = el("label", "keep"); cb = el("input"); cb.type = "checkbox"; cb.checked = !!contact.get().name; keep.append(cb, document.createTextNode(" Remember my name, phone and email on this device only")); box.append(keep); }
  const row = el("div", "row"); box.append(row);
  const send = async (args, dry) => {
    if (t.inputSchema?.properties?.idempotency_key && !args.idempotency_key) args.idempotency_key = (crypto.randomUUID?.() || String(Date.now()));
    if (args.terms_accepted && t.inputSchema?.properties?.terms_accepted_at) args.terms_accepted_at = new Date().toISOString();
    if (act && !dry) for (const k of ["confirmed", "user_confirmed"]) if (t.inputSchema?.properties?.[k]) args[k] = true;   // set only by the person's own Confirm tap
    return ag.m.call(t.name, dry ? {...args, dry_run: true} : args);
  };
  const finish = async args => {
    if (active.form?.box === box) active.form = null;   // this form is answered; words now go to whatever comes next
    const w = say(`${act ? "Sending to" : "Asking"} ${who.name}…`, "dim"), t0 = performance.now();
    try { const raw = await send(args); w.remove();
      const retry = () => { const d = say("", "dim"); button(d, "Edit and try again", () => { d.remove(); stepForm(ag, who, t, ctx, null, {...opt, pre: args, form: true}); }); };
      if (/^ERROR:/.test(raw)) { say(`${who.name} said: ${raw.slice(7, 300)}`, "err"); if (act) retry(); return; }
      if (act && !/https?:\/\//.test(raw)) setTimeout(retry, 0);   // nothing to pay or open came back: the details stay, ready to fix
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
async function finishLookup(ag, who, t, ctx, args, at) {
  const w = say(`Asking ${who.name}…`, "dim"), t0 = performance.now();
  try { const raw = await ag.m.call(t.name, args); w.remove();
    if (ctx.probe && /\b(api[ _-]?key|subscription|upgrade|paid plan|pricing plan|unauthori[sz]ed|not authenticated|login required|sign in to|requires? (an? )?(pro|premium|retail|paid|key))\b/i.test(String(raw).slice(0, 500))) return "paid";   // an agent that wants payment or a key: the next one is asked
    if (ctx.probe) { let j = null; try { j = JSON.parse(raw); } catch {} if (j && typeof j === "object" && (j.error || j.isError) && Object.keys(j).length <= 4) return "broken"; }   // the agent's own error, not an answer
    if (/^ERROR:/.test(raw)) { if (ctx.probe) return "paid"; say(`${who.name} said: ${raw.slice(7, 300)}`, "err"); return; }
    showStep(ag, who, raw, {...ctx, args, probe: false}, t, at);
    say(`How Bubble did this: asked ${who.name}'s own agent, tool "${t.name}" · ${((performance.now() - t0) / 1000).toFixed(1)} s · nothing stored on Bubble's servers`, "trace");
  } catch (e) { w.textContent = `${who.name}'s agent didn't answer (${e.message.slice(0, 80)}).`; }
}
// After any answer: cards for a list (Pick moves an item to its next step), buttons for the next steps the answer allows, and its links.
function showStep(ag, who, raw, ctx, t, after) {
  const nb = FD.notesOf(raw); if (nb) { ctx = {...ctx, ready: nb.ready}; if (!nb.options.length) raw = nb.visible; }
  const json = (() => { try { return JSON.parse(raw); } catch { return nb && Object.keys(nb.refs).length ? nb.refs : raw; } })(), tools = ag.list || [], res = FD.shape(raw);
  const rows = res.items.map(it => ({it, nx: it.raw ? B.nextTools(tools, json, it.raw) : []}));
  const useful = rows.some(r => r.nx.length || r.it.price || r.it.act);
  const render = it => { const c = card(it), nx = it.raw ? B.nextTools(tools, json, it.raw) : [];
    if (nx.length && !it.act) button(c.querySelector(".side"), FD.kind(nx[0]) === "act" ? "Book" : "Pick", () => stepForm(ag, who, nx[0], {...ctx, party: partyCarry(ctx).adults, carry: {...B.carryFrom(json, it.raw), ...partyCarry(ctx, json)}}, c));
    return c; };
  if (useful) { const all = FD.shapeAll ? FD.shapeAll(raw) : res.items; setPool(all, render, `${who.name} results`, who.name);
    active = {form: null, items: all.slice(0, SHOW).map(it => ({...it, go: () => { const nx = it.raw ? B.nextTools(tools, json, it.raw) : []; if (nx.length && !it.act) stepForm(ag, who, nx[0], {...ctx, carry: {...B.carryFrom(json, it.raw), ...partyCarry(ctx, json)}}, null); else if (it.act?.url) window.open(it.act.url, "_blank"); }}))};
    for (const it of all.slice(0, SHOW)) out.appendChild(render(it)); lastItems = all.slice(0, SHOW).filter(x => x.act || x.raw);
    if (all.length > SHOW) moreButton(all, SHOW, render); }
  const sum = useful ? "" : (nb && !nb.options.length ? nb.visible.replace(/\*\*/g, "").replace(/`/g, "").replace(/^\|[:\- |]+\|$/gm, "").replace(/^\|\s*|\s*\|$/gm, "").replace(/\s*\|\s*/g, "  ") : summary(json) || res.text);
  if (sum) { const links = []; const txt = String(sum).replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (m, l, u) => { links.push([l, u]); return l; })   // an agent's text answer: readable words, its links as buttons
      .replace(/^#{1,6}\s*/gm, "").replace(/(^|\s)_([^_\n]+)_(?=\s|$)/g, "$1$2").replace(/^\s*[-*]\s+/gm, "· ");
    say(txt.replace(/\n{3,}/g, "\n\n").trim(), "bot");
    if (links.length) { const d = el("div", "line"); for (const [l, u] of links.slice(0, 3)) d.appendChild(link(l.replace(/\s*↗$/, ""), u)); out.appendChild(d); } }
  for (const r of (nb?.ready || []).filter(r => r.body)) { const d = el("details", "ready"); d.append(el("summary", "", r.title || "More"), el("div", "line bot", r.body.replace(/\*\*/g, ""))); out.appendChild(d); }
  const keep = Object.fromEntries(Object.entries(ctx.args || {}).filter(([k]) => !/^(dry_run|confirmed|channel)$/.test(k)));
  let nxt = useful && res.items.every(i => i.act) ? [] : B.nextTools(tools, json, null, true, nb?.next || "").filter(x => x.name !== t.name && !(nb?.options.length));
  const req = n => B.fieldsOf(n.inputSchema).filter(f => f.req).map(f => f.k), checks = nxt.filter(n => FD.kind(n) !== "act");
  nxt = nxt.filter(n => FD.kind(n) !== "act" || !checks.some(c => req(c).length && req(c).every(k => req(n).includes(k)))).slice(0, 2);   // never hold or book before the agent's own check
  if (nxt.length) { const d = say("Next:", "dim");
    active.next = nxt.map(n => ({t: n, fs: readyLists(B.fieldsOf(n.inputSchema).filter(f => !HIDE.test(f.k)), ctx.ready), open: pre => stepForm(ag, who, n, {...ctx, party: partyCarry(ctx, json).adults, carry: {...B.carryFrom(json), ...keep, ...partyCarry(ctx, json)}}, d, {pre, said: pre})}));
    for (const n of nxt) button(d, `${FD.kind(n) === "act" ? "✋ " : ""}${n.title || n.name.replace(/_/g, " ")}`, () => stepForm(ag, who, n, {...ctx, party: partyCarry(ctx, json).adults, carry: {...B.carryFrom(json), ...keep, ...partyCarry(ctx, json)}}, d)); }   // what the person chose wins over the agent's internal codes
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
<div class="flow">You type (any language) ─▶ Bubble on your device
           ├ guard (tricks, money, impossible trips)
           ├ LLM: understands what you want
           ├ harness: keeps only what you said
           ├ finder: searches the agent list
           ├ LLM: picks the company's agent (and its tool)
           └ the company's agent (MCP / A2A) ─▶ live results
                 └ your Confirm before anything is sent ─▶ LLM: one-line summary</div>
<h3>Which companies' agents Bubble can talk to today</h3>
<table class="map">
${AGTABLE}
</table>
<h3>What building it taught</h3>
<ul>
<li>Open standards don't mean open access. Who an agent can call is decided by partnerships, not code.</li>
<li>The open agents are mid-sized players hungry for demand; market leaders gate theirs.</li>
<li>Showing information isn't enough - people judge by the finished job.</li>
<li>An agent needs an LLM deciding every step; code is its harness - it checks the LLM's work and enforces the rules.</li>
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
    body.appendChild(el("p", "dim", "All of it is stored only in this browser on this device.")); button(body, "Forget everything", () => { memory.forget("everything"); openPanel("memory"); });
    body.appendChild(el("h2", "", "On this phone")); const ms = await storedModels();
    if (!ms.length) body.appendChild(el("p", "dim", "No models saved. Bubble works without them."));
    for (const m of ms) { const row = el("p", "", `${m.name} · ${gb(m.size)}. ${m.why} `); button(row, "Remove", async () => { await removeModel(m); openPanel("memory"); }); body.appendChild(row); }
    for (const s of await L.stored()) { const row = el("p", "", `Bubble's intelligence · ${gb(s.bytes)}. Understands follow-ups on this device. `); button(row, "Remove", async () => { await L.remove(s); openPanel("memory"); }); body.appendChild(row); }
    if (!ms.length && (await L.stored()).length) body.querySelector("p.dim:last-of-type")?.remove(); }
  p.style.display = "block"; p.scrollTop = 0;
}
$("#pclose").onclick = () => { $("#panel").style.display = "none"; inp.focus(); };
document.addEventListener("keydown", e => { if (e.key === "Escape") $("#panel").style.display = "none"; });
document.querySelectorAll("#foot a[data-p]").forEach(a => a.onclick = () => openPanel(a.dataset.p));
$("#tell").onclick = () => { location.href = `mailto:connectswapnil@gmail.com?subject=${encodeURIComponent("Bubble didn't work")}&body=${encodeURIComponent(`I asked: "${lastQ}"\nWhat I expected:\n\n(${C.VERSION}, ${navigator.userAgent})`)}`; };

async function boot() {
  $("#ver").textContent = C.VERSION.replace("bubble ", "v");
  const intro = el("div");
  intro.append(el("div", "line bot", "Hi, I'm Bubble - an AI agent that thinks on your own device. Tell me what you need, in any language. I ask the companies' own agents and get it done with you."),
               el("div", "live", "Today: buses booked up to payment, trains, flights, product prices with delivered totals, restaurant dishes and homes on rent. Nothing you say leaves this device until you confirm. Try one:"));
  out.appendChild(intro);
  const jc = store.getItem("bubble.justConnected"); if (jc) { store.setItem("bubble.justConnected", ""); say(`${jc} connected.`, "bot");
    const again = store.getItem("bubble.afterConnect"); store.setItem("bubble.afterConnect", ""); if (again) setTimeout(() => handle(again), 300); }   // carry on with what they asked before signing in
  const crashed = pref.get("bubble.loading");
  if (crashed === "talk") { pref.set("bubble.loading", null); pref.set("bubble.talkcrash", true); pref.set("bubble.talk", null); say("This phone ran short of memory last time, so Bubble stopped using that model. Everything else works.", "dim"); }
  else if (crashed) { pref.set("bubble.loading", null); pref.set("bubble.ears", null); say("This phone ran short of memory last time, so Bubble skipped the download. Everything else works.", "dim"); }
  const back = restorePool();
  if (back) { const d = say(`Your ${(back.title.replace(/ - .*$/, "") || "last results").replace(/^./, c => c.toLowerCase())} from ${ago(back.t)} ${back.items.length > 1 ? "are" : "is"} still here. Ask about them, or refresh for live prices and seats.`, "dim");
    if (back.q) button(d, "Refresh", () => { d.remove(); handle(back.q, {fresh: true}); }); }
  const llmCrash = L.checkCrash();
  if (llmCrash) say("Last time this device ran out of memory with Bubble's intelligence, so Bubble will offer a smaller one. Everything else works.", "dim");
  window.__bubble = {C, memory, ready: () => !!ears, loadEars, handle, healthy, L, think, startBrain, bubbles};
  await Promise.race([checkAgents(), new Promise(r => setTimeout(r, 4000))]);
  chips(intro);
  if (pref.get("bubble.ears")) loadEars(true).catch(() => {});
  await requireBrain();   // v2.3: no intelligence, no Bubble
  RT.load(!!pref.get("bubble.ears")).catch(() => {});
  setTimeout(async () => {   // the 1.3 GB reply model is retired: if one is saved here, say so once and let the user remove it
    const old = (await storedModels()).find(m => m.name === "Old reply model"); if (!old || pref.get("bubble.oldkept")) return;
    const d = say(`Bubble no longer uses the ${gb(old.size)} reply model saved on this phone.`, "dim");
    button(d, `Remove it (${gb(old.size)})`, async () => { await removeModel(old); d.textContent = "Removed. The space is free."; });
    button(d, "Keep", () => { pref.set("bubble.oldkept", true); d.remove(); });
  }, 1500);
}
$("#f").onsubmit = e => { e.preventDefault(); const q = inp.value; inp.value = ""; handle(q); };
boot();
