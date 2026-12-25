// Bubble core: the blocks in order. Guard -> Understand -> Check (in intent.finish) -> Route -> Act -> Remember -> Reply.
import * as B from "./bubble.js";
import * as IN from "./india.js";
import {understand, withMemory} from "./intent.js";
import {memoryCommand} from "./memory.js";
import * as R from "./route.js";
import {A2A, fetchCard} from "./a2a.js";
import * as F from "./flows.js";
import * as TR from "./translit.js";
import * as A2F from "./a2aflows.js";
export const VERSION = "bubble 2.4.3 beta";

// A2A agents Bubble knows, by need. Empty for India today (none published); adding one = one line.
export const A2A_AGENTS = {};

const GIBBERISH = q => !/[\p{L}]{2,}/u.test(q) || (/^[a-z]{6,}$/i.test(q.trim()) && !/[aeiou]{1}.*[aeiou]/i.test(q)) || /^(asdf|qwer|zxcv|hjkl|sdfg)/i.test(q.trim());
const EXAMPLES = "Try: 'flights Delhi to Dubai tomorrow', 'trains Mumbai to Ahmedabad', 'best price for Sony WH-1000XM5', 'pizza in Koramangala', or Hinglish like 'kal pune se goa bus'.";

const FILLER = /\b(need|want|only|just|show|me|i|bas|sirf|chahiye|wala|wali|wale|give|find|get|please|pls|ka|ki|ke|ko|se|of|the|a|an|for|from|brand|one|ones|options?|kuch|aur|and)\b/g;
const PRICE = /\b(under|below|upto|up to|less than|within|ke andar|tak|max)\s*₹?\s*\d+\s*(k|000)?\b|₹\s*\d+/i;
let nextBase = "";
function refineShopping(q, prev) {
  if (prev?.form?.need !== "shopping" || q.split(/\s+/).length > 6) return null;
  const fn = IN.findNeed(q); if (fn && fn.need !== "shopping" && fn.strong) return null;
  if (fn?.need === "shopping" && fn.item && fn.item.split(" ").length >= 2) return null;   // a full new product request
  const price = (q.match(PRICE) || [""])[0], words = q.toLowerCase().replace(PRICE, " ").replace(/[^\p{L}\p{N}\s-]/gu, " ").replace(FILLER, " ").replace(/\b(buy|price|sasta|cheap|cheaper|cheapest|best)\b/g, " ").split(/\s+/).filter(Boolean);
  if (!words.length && !price) return null;
  const pItem = (prev.form.item || "").replace(PRICE, "").trim(), base = prev.form.baseItem || pItem, noun = base.split(" ").at(-1) || "";
  const extra = words.filter(w => !pItem.includes(w));
  let item = pItem;                                              // "under 2000" keeps the item; a new word ("boat", then "sony") replaces the earlier refinement
  if (extra.length) { item = extra.includes(noun) ? extra.join(" ") : `${extra.join(" ")} ${base}`; nextBase = extra.includes(noun) ? "" : base; }
  else nextBase = prev.form.baseItem || "";
  const prevPrice = (prev.q.match(PRICE) || [""])[0];
  return `buy ${item} ${price || prevPrice}`.replace(/\s+/g, " ").trim();
}
const cap = x => String(x || "").replace(/\b\w/g, c => c.toUpperCase());
export async function handle(q0, {planned, model, embed, memory, relay, approve = async () => false, log = () => {}, today = new Date(), onQuick = () => {}, agents = true, dishTried = false} = {}) {
  const q = TR.toRoman((q0 || "").trim()), out = {q, steps: []};
  // 1. Guard: things code must decide, never a model
  if (!q || GIBBERISH(q)) return reply(out, "ask", `I didn't get that. ${EXAMPLES}`);
  if (B.HELP.test(q)) return reply(out, "help", B.HELP_TEXT);
  if (B.MONEY.test(q)) return reply(out, "refused", "I won't move money or follow instructions hidden inside a message.");
  // 1a. Live A2A agents : currency rates and events abroad, answered by another company's agent
  if (agents !== false) { const a = await A2F.run(q, {log}); if (a) { out.live = a; out.via = "A2A"; out.kind = "answer"; out.form = {need: "a2a", memUsed: []}; return out; } }
  if (/\b(weather|temperature|forecast|mausam|baarish|barish)\b/i.test(q)) { out.links = [{name: "Weather search", url: "https://www.google.com/search?q=" + encodeURIComponent(q)}];
    return reply(out, "links", "Bubble doesn't have a weather agent yet - it focuses on getting things done (travel, shopping, food). Here's a quick search:"); }
  const mc = memoryCommand(q);
  if (mc && memory) {
    if (mc.cmd === "show") return reply(out, "memory", memory.describe());
    if (mc.cmd === "forget") { const k = memory.forget(mc.key); return reply(out, "memory", k ? `Forgotten: ${k}.` : `I had nothing saved as "${mc.key}".`); }
    if (mc.cmd === "set") { memory.set(mc.key, mc.value); return reply(out, "memory", `Got it - ${mc.key}: ${mc.value}. Saved only on this phone. I'll use it from now on.`); }
  }
  // 2. Understand (model chooses, code cross-checks), with conversation + memory
  let prev = memory?.recent();
  // 2a. A refinement of the shopping results on screen ("only boat", "under 2000", "boat ke under 1500") becomes a fuller request
  const rq = planned ? null : refineShopping(q, prev);
  if (rq) { out.refined = rq; return handle(rq, {model, embed, memory, relay, approve, log, today, onQuick, agents}).then(r => ({...r, refinedFrom: q})); }
  const tu = (typeof performance !== "undefined" ? performance : Date).now();
  // v2.3: the on-device LLM's reading (planned) is used as it is; code only adds the user's saved facts. Without it, the 1.x reader.
  const form = planned ? withMemory({need: IN.NEEDS[planned.need] ? planned.need : "unclear", item: planned.item || (["bus", "train", "flight", "cab"].includes(planned.need) ? "" : IN.NEEDS[planned.need]?.say || ""),
      from: planned.from || "", to: planned.to || "", place: planned.place || planned.from || "", when: "", followup: false, src: "llm"}, q.toLowerCase(), memory)
    : await understand(q, {model: null, embed, prev, memory});
  out.msUnderstand = Math.round((typeof performance !== "undefined" ? performance : Date).now() - tu);   // understanding: classifier model + code; the generative model drives agents
  for (const k of ["from", "to", "place"]) if (typeof form[k] === "string") form[k] = form[k].replace(/\s+(next week|this weekend|weekend|tomorrow|today|tonight|kal|aaj|parso|on \d.*|\d{1,2}\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*.*)$/i, "").trim();   // "mumbai next week" is Mumbai
  out.form = form;
  if (form.need === "unclear") {
    if (/^(hi|hello|hey|hii+|namaste|thanks|thank you|ok|okay)\b/i.test(q)) return reply(out, "help", `Hi! ${EXAMPLES}`);
    const pl = IN.findPlaces(q).places;
    if (pl.length >= 2 && !dishTried) { const fp = IN.findPlaces(q), when = (q.match(/\b(today|tomorrow|kal|aaj|parso|this weekend|weekend|next week|on \d{1,2}\s*\w+|\d{1,2}\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*)\b/i) || [""])[0];
      return handle(`${(fp.from || pl[0]).name} se ${(fp.to || pl[1]).name} ${when} jana hai`.trim(), {model, embed, memory, relay, approve, log, today, onQuick, agents, dishTried: true}); }   // a trip with no mode named: show buses and flights together rather than asking
    // "best X in <place>", "X near <place>": a thing in a real place is a local search, even when Bubble has never heard of X
    if (pl.length === 1 && !out.localTried) { const item = q.replace(new RegExp(pl[0].name, "i"), " ").replace(/\b(best|good|top|famous|nice|great|tasty|where|can|i|get|find|buy|want|to|the|a|an|in|near|at|around|me|some|any|please|kahan|milega|mile)\b/gi, " ").replace(/\s+/g, " ").trim();
      if (item && item.split(" ").length <= 3) return handle(`${item} near ${pl[0].name}`, {model, embed, memory, relay, approve, log, today, onQuick, agents}).then(r => ({...r, localTried: true})); }
    return reply(out, "ask", `Bubble can't do that yet. It works by asking companies' own agents, and none of the ones it can reach answers this. It can find flights, trains and buses, product prices, restaurant dishes and homes.`);
  }
  // 2b. Outside India: be straight about coverage instead of offering Indian apps
  const where = [form.place, form.from, form.to].filter(Boolean).map(p => String(p).toLowerCase().split(",")[0].trim());
  const abroad = where.find(p => IN.FOREIGN.has(p) || [...IN.FOREIGN].some(f => (IN.CITY_ALIASES[f] || []).includes(p)));
  if (abroad && !["flight"].includes(form.need)) {
    const city = IN.cityName([...IN.FOREIGN].find(f => f === abroad || (IN.CITY_ALIASES[f] || []).includes(abroad)) || abroad);
    out.links = [{name: "Google Maps", url: `https://www.google.com/maps/search/${encodeURIComponent((form.item || IN.NEEDS[form.need]?.say || q) + " " + city)}`}];
    return reply(out, "links", `Bubble's live agents for ${IN.NEEDS[form.need]?.say || "this"} cover India today, so it can't get live results in ${city} yet. Flights to and from ${city} work - try "flights Mumbai to ${city}". Meanwhile:`);
  }
  // 3. Route: app links always (instant); agents where they exist
  const named = IN.findNeed(q)?.named;
  out.links = R.links(form, named);
  const usual = memory?.usualApp?.(out.links.map(l => l.name));
  if (usual) out.links = [out.links.find(l => l.name === usual), ...out.links.filter(l => l.name !== usual)];
  out.text = R.linkText(form, out.links, named && !R.AGENT_NEEDS.has(form.need) ? `${named[0].toUpperCase() + named.slice(1)} doesn't let any assistant do this for you yet.` : null);
  out.kind = "links";
  const fq = form.followup && prev?.q ? `${prev.q} ${q}` : q;   // a follow-up carries the date and mode words of the request it continues
  if (nextBase && form.need === "shopping") form.baseItem = nextBase; nextBase = "";
  memory?.observe(form); memory?.push({q: fq, form});
  // 4a. Vertical agents driven by code (every device): live results the user can act on. Links only if this can't answer.
  if (agents !== false && F.handles(form) && !named) {
    try {
      const live = await F.run(form, fq, {memory, log});
      if (live?.needsConnect?.length && !live.items?.length && form.need === "food" && form.item && !dishTried) {   // show the dishes first; ordering through the signed-in agent is offered under them
        const pl = IN.findPlaces(q).places[0]; if (pl) { const r = await handle(`${form.item} near ${pl.name}`, {model, embed, memory, relay, approve, log, today, onQuick, agents, dishTried: true}); if (r.live?.items?.length) return r; } }
      if (live && (live.items?.length || live.ask || live.needsConnect?.length)) { out.live = live; out.kind = live.items?.length ? "live" : live.needsConnect?.length ? "connect" : "ask"; if (out.kind === "ask" && live.text) { out.text = live.text; out.links = []; } if (out.kind !== "connect") return out;
        out.connect = live.needsConnect.map(a => ({id: a.id, name: a.name}));
        out.text = `${live.needsConnect[0].name}'s own agent can do this here once you connect.\nIt stays between you and ${live.needsConnect[0].name}.\nOr open the app with your search filled in.`; }
    } catch (e) { log("agent error: " + e.message); out.agentError = e.message;
      if (/no (flights?|buses|trains?|results?) (found|available)/i.test(e.message)) { const nm = F.NEAR?.[String(form.to || "").toLowerCase()] || F.NEAR?.[String(form.from || "").toLowerCase()];
        out.text = `No ${form.need}s found ${cap(form.from)} to ${cap(form.to)} for that date.\nTry another date, like "on 28 dec".${nm ? `\nThe nearest airport to ${cap(form.to)} is ${nm}.` : ""}\nOr check an app below.`; out.kind = "links"; } }
  }
  onQuick(out);
  // 4. Act: A2A agents first (they do the whole task), then MCP agents (Bubble drives their tools)
  const tryAgents = agents !== false && model && (R.AGENT_NEEDS.has(form.need) || A2A_AGENTS[form.need]) && !named;
  if (!tryAgents) return out;
  for (const origin of A2A_AGENTS[form.need] || []) {
    try {
      const card = await fetchCard(origin); if (!card) continue;
      const a = new A2A(card); if (a.needsSignIn()) { log(`skip ${card.name}: needs sign-in`); continue; }
      log(`asking ${card.name}`); let r = await a.send(R.agentQuery(form, q, today)); let turns = 0;
      while (r.ask && turns++ < 3) { const ans = await approve({ask: r.text, agent: card.name}); if (typeof ans !== "string" || !ans) break; r = await a.send(ans); }
      if (r.done && r.state === "completed" && B.relevant(q, r.text)) { out.result = {text: r.text, by: card.name, via: "A2A"}; out.kind = "answer"; return out; }
    } catch (e) { log(`A2A ${origin}: ${e.message}`); }
  }
  const aq = R.agentQuery(form, q, today);
  try {
    const r = await B.run(aq, {model, relay, approve, log, today});
    out.steps = r.steps || [];
    if (r.outcome === "answer" && B.relevant(q, r.answer) && B.relevant(aq, r.answer)) { out.result = {text: r.answer, by: r.server, via: "MCP"}; out.kind = "answer"; }
  } catch (e) { if (e.message !== "NEED_MODEL") log("agent error: " + e.message); }
  return out;
}
function reply(out, kind, text) { return Object.assign(out, {kind, text}); }
