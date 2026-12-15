// Live A2A flows : Bubble hands the goal to another company's agent in plain words; that agent decides how to do it.
// Code decides when to ask (currency, events abroad); the other agent decides how to answer.
import {A2A, fetchCard} from "./a2a.js";

export const A2A_LIVE = [
  {id: "allratestoday", name: "AllRatesToday", origin: "https://allratestoday.com"},
  {id: "whatsupin", name: "What's Up In", origin: "https://whatsupin.ai"},
];

const CUR = [
  [/\b(us\s*)?dollars?\b|\busd\b|\$/i, "USD"], [/\beuros?\b|\beur\b|€/i, "EUR"], [/\bpounds?\b|\bgbp\b|\bsterling\b|£/i, "GBP"],
  [/\bdirhams?\b|\baed\b/i, "AED"], [/\bsingapore\b|\bsgd\b/i, "SGD"], [/\byen\b|\bjpy\b/i, "JPY"], [/\bcanadian\b|\bcad\b/i, "CAD"],
  [/\baustralian\b|\baud\b/i, "AUD"], [/\briyals?\b|\bsar\b/i, "SAR"], [/\brupees?\b|\binr\b|\brs\.?\b|₹/i, "INR"],
];
const RATE_WORD = /\b(rate|rates|convert|conversion|kitna|kitne|kitni|bhav|value|worth|exchange|forex|in|to|into|ka|ki|ke|mein|me)\b|=|\?/i;
export function currencyAsk(q) {
  const t = q.toLowerCase();
  if (/\b(send|transfer|pay|bhej)/.test(t)) return null;
  const found = [];
  for (const [re, c] of CUR) { const m = t.match(re); if (m) found.push({c, at: m.index}); }
  let codes = [...new Set(found.sort((a, b) => a.at - b.at).map(f => f.c))];
  if (!codes.length || (codes.length === 1 && codes[0] === "INR")) return null;
  if (!RATE_WORD.test(t) && !/\d/.test(t)) return null;
  if (codes.some(c => ["SGD", "CAD", "AUD"].includes(c))) codes = codes.filter(c => c !== "USD");
  const from = codes.length > 1 ? codes[0] : codes[0] === "INR" ? "INR" : codes[0], to = codes.find(c => c !== from) || "INR";
  const amt = (t.replace(/,/g, "").match(/\d+(\.\d+)?\s*(k|lakh|lac)?/) || [])[0];
  let n = amt ? parseFloat(amt) : 1; if (/k$/.test(amt || "")) n *= 1000; if (/la/.test(amt || "")) n *= 100000;
  return {from, to, n, text: `convert ${n} ${from} to ${to}`};
}

export const EVENT_CITIES = ["Dubai", "London", "Bangkok", "Paris", "Tokyo", "Sydney", "Melbourne", "Toronto", "Vancouver", "Montreal", "Berlin", "Rome", "Mexico City", "Cancún", "Honolulu",
  "New York", "San Francisco", "Los Angeles", "Chicago", "Boston", "Seattle", "Las Vegas", "Miami", "Austin", "Houston", "DC", "Atlanta", "Dallas-Fort Worth", "San Diego", "Orlando"];
const EVENT_WORD = /\b(events?|what'?s on|whats on|happening|things to do|concerts?|gigs?|comedy|shows|meetups?|nightlife|festivals?|kya chal raha|kya ho raha|weekend plans?)\b/i;
export function eventsAsk(q) {
  if (!EVENT_WORD.test(q)) return null;
  const city = EVENT_CITIES.find(c => new RegExp(`\\b${c.replace(/[-.]/g, ".")}\\b`, "i").test(q) || (c === "New York" && /\bnyc\b/i.test(q)) || (c === "San Francisco" && /\bsf\b/i.test(q)));
  if (!city) return null;
  const when = (q.match(/\b(today|tonight|tomorrow|this weekend|next weekend|weekend|this week|next week)\b/i) || ["this weekend"])[0];
  return {city, text: `what is on in ${city} ${when}`};
}

async function ask(agent, text, log) {
  const card = await fetchCard(agent.origin);
  if (!card) throw new Error(`${agent.name} agent card not found`);
  const a = new A2A(card);
  log(`A2A -> ${card.name}: "${text}"`);
  return {card, r: await a.send(text)};
}

export async function run(q, {log = () => {}} = {}) {
  const cur = currencyAsk(q), ev = !cur && eventsAsk(q);
  if (!cur && !ev && EVENT_WORD.test(q) && /\b(in|at|near)\s+[a-z]/i.test(q) && !/\b(book|ticket|tickets|movie|cricket|match)\b/i.test(q))   // events, but a city What's Up In doesn't cover
    return {by: "What's Up In (A2A)", a2a: true, title: "", items: [], text: `The events agent Bubble uses (What's Up In) covers ${EVENT_CITIES.length} cities such as ${EVENT_CITIES.slice(0, 5).join(", ")} - not this one yet. No Indian city has an open events agent today.`};
  if (!cur && !ev) return null;
  const agent = A2A_LIVE.find(a => a.id === (cur ? "allratestoday" : "whatsupin"));
  const send = (cur || ev).text;
  let card, r;
  try { ({card, r} = await ask(agent, send, log)); }
  catch (e) { return {by: `${agent.name} (A2A)`, title: "", text: `I asked ${agent.name}'s agent but couldn't reach it right now. Try again in a minute.`, items: [], a2a: true}; }
  const base = {by: `${agent.name} (A2A)`, a2a: true, sent: send, state: r.state};
  if (r.ask) return {...base, text: `${agent.name}'s agent asks : ${r.text}`, items: []};
  if (r.state !== "completed") return {...base, text: `${agent.name}'s agent couldn't do it (${r.state}).`, items: []};
  if (cur) {
    const m = r.text.match(/=\s*([\d.,]+)\s*([A-Z]{3})\s*\(([a-z]+),\s*(\d{4}-\d{2}-\d{2})\)/);
    const total = r.text.match(/([\d.,]+)\s*[A-Z]{3}\s*=\s*([\d.,]+)\s*[A-Z]{3}\.?\s*$/m);
    if (!m) {
      const why = /no keyless official source/i.test(r.text) ? `${agent.name} has no free official rate for ${cur.from} to ${cur.to} yet.` : r.text.split("\n")[0].slice(0, 160);
      return {...base, text: `${agent.name}'s agent answered : ${why} It covers USD, EUR, GBP, SGD, CAD, AUD and SAR to rupees.`, items: []};
    }
    const BANK = {fed: "US Federal Reserve", ecb: "European Central Bank", boe: "Bank of England", mas: "Monetary Authority of Singapore", boc: "Bank of Canada", rba: "Reserve Bank of Australia", sama: "Saudi Central Bank"};
    const d = new Date(m[4] + "T00:00:00Z").toLocaleDateString("en-IN", {day: "numeric", month: "short", timeZone: "UTC"});
    const fmt = x => Number(String(x).replace(/,/g, "")).toLocaleString("en-IN", {maximumFractionDigits: 2});
    const amount = total ? total[2] : (cur.n * parseFloat(m[1]));
    return {...base, title: `${fmt(cur.n)} ${cur.from} in ${cur.to}`,
      items: [{text: `${fmt(cur.n)} ${cur.from} = ${fmt(amount)} ${cur.to}${cur.n === 1 ? "" : ` · 1 ${cur.from} = ${fmt(m[1])} ${cur.to}`} · official rate of the ${BANK[m[3]] || m[3].toUpperCase()}, ${d}`, price: `₹ ${fmt(amount)}`.replace(/^₹ (.*)$/, cur.to === "INR" ? "₹$1" : `$1 ${cur.to}`)}],
      note: "An official published rate, not the live rate a bank or card will give you."};
  }
  const lines = r.text.split("\n"), items = [];
  for (let i = 0; i < lines.length && items.length < 6; i++) {
    const mm = lines[i].match(/^- (.+)$/); if (!mm) continue;
    const url = (lines[i + 1] || "").trim(); const p = mm[1].split(" · ");
    const [when, title, venue, ...rest] = p;
    const extra = rest.join(" ").trim();
    items.push({text: [title, when, (venue || "").split(",")[0]].filter(Boolean).join(" · "), price: /free/i.test(extra) ? "Free" : extra.slice(0, 12), act: /^https?:\/\//.test(url) ? {label: "Details", url} : null});
  }
  const count = (r.text.match(/(\d+) events matched/) || [])[1];
  return {...base, title: `What's on in ${ev.city}`, items, stats: count ? {checked: Number(count), removed: 0} : undefined,
    note: items.length ? `Listings by What's Up In (whatsupin.ai). Times are as the listing gives them.` : "",
    text: items.length ? "" : (r.text.split("\n")[0] || "No events found.")};
}
