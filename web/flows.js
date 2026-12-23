import * as BR from "./bridge.js";
import * as FD from "./finder.js";
// Request -> outcome with vertical agents. Code picks the tool and fills it (works on every device, no big model needed);
// the agent returns live data; Bubble shows line items the user can act on with one tap.
import { Agent, forNeed, connected } from "./agents.js";
import * as IN from "./india.js";

export const NEAR = {haliyal: "Hubli", dharwad: "Hubli", siliguri: "Bagdogra", darjeeling: "Bagdogra", gangtok: "Pakyong", manali: "Kullu", shirdi: "Shirdi", mussoorie: "Dehradun", rishikesh: "Dehradun", haridwar: "Dehradun", nainital: "Pantnagar", ooty: "Coimbatore", munnar: "Kochi", alleppey: "Kochi", coorg: "Mangalore", hampi: "Vidyanagar", gokarna: "Goa", karwar: "Goa", noida: "Delhi", gurugram: "Delhi", thane: "Mumbai", ajmer: "Kishangarh"};
const IATA = {hubli: "HBX", hubballi: "HBX", dharwad: "HBX", haliyal: "HBX", belgaum: "IXG", belagavi: "IXG", mysore: "MYQ", mysuru: "MYQ", kalaburagi: "GBI", gulbarga: "GBI", shivamogga: "RQY", shimoga: "RQY", tirupati: "TIR", vijayawada: "VGA", rajahmundry: "RJA", aurangabad: "IXU", shirdi: "SAG", nashik: "ISK", kolhapur: "KLH", gwalior: "GWL", jabalpur: "JLR", khajuraho: "HJR", agra: "AGR", prayagraj: "IXD", allahabad: "IXD", gorakhpur: "GOP", kanpur: "KNU", darbhanga: "DBR", gaya: "GAY", bagdogra: "IXB", siliguri: "IXB", darjeeling: "IXB", gangtok: "PYG", imphal: "IMF", agartala: "IXA", shillong: "SHL", dibrugarh: "DIB", jorhat: "JRH", silchar: "IXS", aizawl: "AJL", dimapur: "DMU", jammu: "IXJ", dharamshala: "DHM", kullu: "KUU", manali: "KUU", shimla: "SLV", bhuj: "BHJ", jamnagar: "JGA", bhavnagar: "BHU", porbandar: "PBD", diu: "DIU", calicut: "CCJ", kozhikode: "CCJ", kannur: "CNN", tuticorin: "TCR", thoothukudi: "TCR", trichy: "TRZ", tiruchirappalli: "TRZ", salem: "SXV", pondicherry: "PNY", puducherry: "PNY", jharsuguda: "JRG", durgapur: "RDP", ajmer: "KQH", kishangarh: "KQH", bikaner: "BKB", jaisalmer: "JSA", mumbai_navi: "NMI", ayodhya: "AYJ", deoghar: "DGH", bareilly: "BEK", hisar: "HSS", pantnagar: "PGH", nainital: "PGH", mussoorie: "DED", rishikesh: "DED", haridwar: "DED", ooty: "CJB", munnar: "COK", alleppey: "COK", coorg: "IXE", hampi: "VDY", gokarna: "GOI", karwar: "GOI", mumbai: "BOM", delhi: "DEL", bengaluru: "BLR", hyderabad: "HYD", chennai: "MAA", kolkata: "CCU", pune: "PNQ", ahmedabad: "AMD",
  goa: "GOI", jaipur: "JAI", lucknow: "LKO", kochi: "COK", cochin: "COK", kolkata: "CCU", chandigarh: "IXC", indore: "IDR", nagpur: "NAG",
  patna: "PAT", bhubaneswar: "BBI", guwahati: "GAU", srinagar: "SXR", varanasi: "VNS", amritsar: "ATQ", coimbatore: "CJB", trivandrum: "TRV",
  thiruvananthapuram: "TRV", visakhapatnam: "VTZ", vizag: "VTZ", udaipur: "UDR", surat: "STV", vadodara: "BDQ", bhopal: "BHO", raipur: "RPR",
  ranchi: "IXR", dehradun: "DED", mangalore: "IXE", mangaluru: "IXE", madurai: "IXM", leh: "IXL", port_blair: "IXZ", jodhpur: "JDH", rajkot: "RAJ",
  noida: "DEL", gurugram: "DEL", "navi mumbai": "BOM", thane: "BOM", dubai: "DXB", singapore: "SIN", bangkok: "BKK", london: "LHR", "abu dhabi": "AUH", doha: "DOH", muscat: "MCT", riyadh: "RUH", jeddah: "JED",
  kathmandu: "KTM", colombo: "CMB", dhaka: "DAC", "kuala lumpur": "KUL", "hong kong": "HKG", tokyo: "NRT", sydney: "SYD", melbourne: "MEL", paris: "CDG",
  frankfurt: "FRA", amsterdam: "AMS", "new york": "JFK", newark: "EWR", "san francisco": "SFO", chicago: "ORD", toronto: "YYZ", bali: "DPS", phuket: "HKT", maldives: "MLE", male: "MLE"};
const city = p => { if (!p) return ""; p = String(p).replace(/\s+(jana|jaana|jaane|hai|bus|buses|train|trains|flight|flights|ke liye|this|weekend|tomorrow|kal|aaj|ticket|tickets)\b.*$/i, "") || p; const c = IN.cityName ? IN.cityName(p) : p; return (c || p).split(",")[0].trim(); };
const cityOf = p => { if (!p) return ""; const w = p.toLowerCase().split(",")[0].trim();
  const loc = IN.LOCALITIES[w] || IN.LOCALITIES[w.split(" ")[0]] || w.split(" ").map(x => IN.LOCALITIES[x]).find(Boolean);
  for (const [k, al] of Object.entries(IN.CITY_ALIASES)) if (k === w || al.includes(w)) return IN.cityName(k);
  return IN.cityName(loc || w); };
const key = p => { const c = city(p).toLowerCase(); for (const [k, al] of Object.entries(IN.CITY_ALIASES || {})) if (k === c || al.includes(c)) return k; return c; };
const rupee = n => n == null ? "" : "₹" + Math.round(Number(n)).toLocaleString("en-IN");

export function tripDate(q, today = new Date()) {
  const t = q.toLowerCase(), add = n => new Date(today.getTime() + n * 864e5), iso = d => d.toLocaleDateString("en-CA");   // the user's own calendar day
  if (/\b(parso|parson|day after tomorrow)\b/.test(t)) return iso(add(2));
  if (/\b(kal|tomorrow|tmrw|tmr)\b/.test(t)) return iso(add(1));
  if (/\b(this weekend|weekend|is weekend|shanivar|saturday ko)\b/.test(t)) return iso(add(((6 - today.getDay() + 7) % 7) || 7));
  if (/\bnext week\b/.test(t)) return iso(add(((1 - today.getDay() + 7) % 7) || 7));
  const days = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"], d = days.findIndex(x => t.includes(x) || t.includes(x.slice(0, 3) + " "));
  if (d >= 0) return iso(add(((d - today.getDay() + 7) % 7) || 7));
  const m = t.match(/\b(\d{1,2})\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/);
  if (m) { const mo = "janfebmaraprmayjunjulaugsepoctnovdec".indexOf(m[2]) / 3, y = today.getFullYear(); let dt = new Date(Date.UTC(y, mo, +m[1]));
    if (dt < today - 864e5) dt = new Date(Date.UTC(y + 1, mo, +m[1])); return dt.toISOString().slice(0, 10); }
  return iso(today);
}
const nice = iso => new Date(iso + "T00:00:00").toLocaleDateString(undefined, {weekday: "short", day: "numeric", month: "short"});

const sessions = {};
const agent = a => sessions[a.id] || (sessions[a.id] = new Agent(a));

// ---- travel: live fares from Paytm Travel (no login)
async function travel(need, f, q, log, opts = {}) {
  const to = f.to || f.place, from = (f.from && f.from !== to) ? f.from : (opts.home || "");
  if (!to) return null;
  if (!from) return {by: "Bubble", text: `Starting from which city? Reply like "from Mumbai". Or tell me once - "my city is Mumbai" - and I'll remember it on this phone.`, items: [], ask: true};
  const list = forNeed(need); if (!list.length) return null;
  // Agents marked generic are driven only through their own tool descriptions (no per-company code): Bubble fills the search
  // from what it understood and hands the answer to the step screen, where each next step is the agent's own tool.
  let noneSaid = null;   // an agent's own "no buses on this route" beats app links
  for (const g of list.filter(x => x.generic)) {
    try { const ag = agent(g); log(`asking ${g.name}…`); await ag.open();
      const t = FD.rankTools(ag.list, q).find(x => FD.kind(x) === "read" && /search|find|list/i.test(x.name)); if (!t) continue;
      const args = await BR.fill(t, new URL(g.url).host, {q, form: {from: city(from), to: city(to)}});
      const raw = await ag.m.call(t.name, args); if (/^ERROR:/.test(raw)) { log(`${g.name}: ${raw.slice(7, 120)}`); continue; }
      if (!FD.shapeAll(raw).length) { log(`${g.name}: nothing listed`); const said = String(FD.notesOf(raw)?.visible || raw).split(/\n\s*\n|\[assistant notes/)[0].replace(/\*\*/g, "").trim();
        if (/^no (buses|trains|flights)/i.test(said)) noneSaid = {by: g.name, text: `${said}\nTry another date, or a bigger town nearby.`, items: [], ask: true}; continue; }
      return {by: g.name, generic: {ag, who: {name: g.name, host: new URL(g.url).host}, tool: t, raw, args}, items: [{text: g.name}], stats: {checked: FD.shapeAll(raw).length},
        title: `Buses ${city(from)} → ${city(to)}, ${nice(tripDate(q))} (live from ${g.name})${f.from ? "" : opts.homeNote || ""}`};
    } catch (e) { log(`${g.name}: ${e.message}`); }
  }
  const a = list.find(x => !x.generic); if (!a) return noneSaid;
  const date = tripDate(q), ag = agent(a); log(`asking ${a.name}…`); try { await ag.open(); } catch (e) { if (noneSaid) return noneSaid; throw e; }
  if (need === "flight") {
    const o = IATA[key(cityOf(from))], d = IATA[key(cityOf(to))];
    if (!o || !d) return {by: a.name, text: `${a.name} needs an airport - which airport for ${!o ? city(from) : city(to)}?`, items: []};
    const r = await ag.call("search_flights", {origin: o, destination: d, departure_date: date, sort_by: "cheapest"});
    const list = [...(r.flights || []), ...(r.moreFlights || [])], seen = new Set(), items = [];
    for (const x of list.sort((p, q) => p.price - q.price)) { const k = x.flightNumber; if (seen.has(k)) continue; seen.add(k);
      items.push({text: `${x.airline} ${x.flightNumber} · ${x.departTime}→${x.arriveTime} · ${x.duration}${x.stops ? ` · ${x.stops} stop` : " · non-stop"}`, price: rupee(x.price),
        act: {label: "Book", url: x.bookingUrl}}); if (items.length >= 40) break; }
    const fastest = list.reduce((b, x) => !b || x.durationMinutes < b.durationMinutes ? x : b, null);
    const _st = {checked: list.length};
    return {stats: _st, by: a.name, title: `Flights ${city(from)} → ${city(to)}, ${nice(date)} - cheapest first (live from ${a.name})${[from, to].map(x => NEAR[key(cityOf(x))] ? ` · ${city(x)} has no airport, so this uses ${NEAR[key(cityOf(x))]}` : "").join("")}${f.from ? "" : opts.homeNote || ""}`, items,
      note: fastest ? `Fastest: ${fastest.airline} ${fastest.flightNumber}, ${fastest.duration}, ${rupee(fastest.price)}. Tap Book to finish seat and payment on ${a.name}.` : ""};
  }
  if (need === "bus") {
    let r; try { r = await ag.call("search_buses", {source: cityOf(from), destination: cityOf(to), date, sort_by: "recommended"}); } catch (e) { if (noneSaid) return noneSaid; throw e; }
    if (r.needsDisambiguation) return noneSaid || {by: a.name, text: `${a.name} wasn't sure which ${city(from)} or ${city(to)} - try the full city name.`, items: []};
    const all = [...(r.buses || []), ...(r.moreBuses || [])]; if (!all.length && noneSaid) return noneSaid;
    const night = /\b(raat|night|overnight)\b/i.test(q), morning = /\b(subah|morning)\b/i.test(q);
    const pick = all.filter(x => { const h = parseInt(x.departTime); return night ? (h >= 18 || h < 2) : morning ? (h >= 5 && h < 12) : true; });
    const items = (pick.length ? pick : all).slice(0, 40).map(x => ({text: `${x.operator} · ${x.busType} · ${x.departTime}→${x.arriveTime} · ${x.duration}${x.rating ? ` · ★${x.rating}` : ""}${x.seatsLeft ? ` · ${x.seatsLeft} seats left` : ""}`,
      price: rupee(x.price), act: {label: "Pick seat", url: x.bookingUrl}}));
    const cheap = all.reduce((b, x) => !b || x.price < b.price ? x : b, null);
    return {stats: {checked: r.totalBeforeFilter || all.length}, by: a.name, title: `Buses ${city(from)} → ${city(to)}, ${nice(date)}${night ? " (night)" : ""}${f.from ? "" : opts.homeNote || ""} - ${all.length ? (r.totalBeforeFilter || all.length) + " found" : "none found"} (live from ${a.name})`, items,
      note: cheap ? `Cheapest: ${cheap.operator} at ${rupee(cheap.price)}. Tap to pick your seat and pay on ${a.name}.` : ""};
  }
  return null;
}

// Commerce-protocol searches (UCP: catalog.context / catalog.filters) take "ships to" and a price ceiling in minor units.
// Protocol knowledge, not company knowledge: only stores that deliver to India, within the budget the person said.
function ucpFilters(t, args, q) {
  const c = t.inputSchema?.properties?.catalog; if (!c || !args.catalog) return;
  const props = Object.assign({}, ...(c.allOf || [c]).map(z => z.properties || {})), fp = props.filters ? Object.assign({}, ...((props.filters.allOf || [props.filters]).map(z => z.properties || {}))) : {};
  const f = args.catalog.filters = args.catalog.filters || {}, ctry = args.catalog.context?.address_country || "IN";
  if (fp.ships_to) f.ships_to = typeOf(fp.ships_to) === "object" ? {country: ctry} : typeOf(fp.ships_to) === "array" ? [ctry] : ctry;
  const m = String(q).match(/(?:₹|rs\.?|under|below|upto|up to|within|budget|max|less than)\s*(\d+(?:\.\d+)?)\s*(k|lakh)?\b/i) || String(q).match(/\b(\d+(?:\.\d+)?)\s*(k|lakh)\b/i);
  if (m && fp.price) f.price = {max: Math.round(+m[1] * ({k: 1e3, lakh: 1e5}[String(m[2] || "").toLowerCase()] || 1) * 100)};
  if (!Object.keys(f).length) delete args.catalog.filters;
}
const typeOf = p => p?.type || (p?.anyOf || p?.allOf || []).map(z => z.type).find(Boolean) || "string";

// A generic agent's search for any need, driven only by its own tool description. Used for agents that add something the
// hand-built flow can't (the store's own checkout, flights abroad).
export async function generic(need, q, form = {}, log = () => {}) {
  for (const g of forNeed(need).filter(x => x.generic)) {
    try { const ag = agent(g); log(`asking ${g.name}…`); await ag.open();
      const t = FD.rankTools(ag.list, q).find(x => FD.kind(x) === "read" && /search|find|list/i.test(x.name)); if (!t) continue;
      const args = await BR.fill(t, new URL(g.url).host, {q, form});
      ucpFilters(t, args, q);
      let raw = await ag.m.call(t.name, args);
      if (!FD.shapeAll(raw).length && /"error"\s*:|went wrong|try again|^ERROR:/i.test(raw)) { await new Promise(r => setTimeout(r, 1500)); raw = await ag.m.call(t.name, args); }   // one retry for a passing failure
      const cur = args.catalog?.context?.currency;   // only stores that price in the person's own currency: a US$ store isn't an option for someone in India
      if (cur) try { const j = JSON.parse(raw); if (Array.isArray(j.products)) { j.products = j.products.filter(p => ((p.price_range?.min || p.variants?.[0]?.price || p.price || {}).currency || cur) === cur); raw = JSON.stringify(j); } } catch {}
      if (/^ERROR:/.test(raw) || !FD.shapeAll(raw).length) { log(`${g.name}: nothing`); continue; }
      return {ag, who: {name: g.name, host: new URL(g.url).host}, tool: t, raw, args};
    } catch (e) { log(`${g.name}: ${e.message}`); }
  }
  return null;
}

// ---- food: search dish near the user's address on every connected food agent, show line items, add to cart on tap
const pickArr = (o, test) => { // find the first array of objects (depth-first) whose items pass test
  if (Array.isArray(o)) { if (o.length && typeof o[0] === "object" && test(o[0])) return o; for (const x of o) { const r = pickArr(x, test); if (r) return r; } }
  else if (o && typeof o === "object") for (const v of Object.values(o)) { const r = pickArr(v, test); if (r) return r; }
  return null;
};
const val = (o, re) => { for (const [k, v] of Object.entries(o || {})) if (re.test(k) && v != null && typeof v !== "object") return v; return undefined; };
const deep = (o, re, d = 0) => { if (!o || typeof o !== "object" || d > 3) return undefined; const v = val(o, re); if (v !== undefined) return v;
  for (const x of Object.values(o)) { const r = deep(x, re, d + 1); if (r !== undefined) return r; } return undefined; };
function fill(tool, given) { // put known values into the tool's own argument names
  const props = tool?.inputSchema?.properties || {}, out = {};
  for (const [name, s] of Object.entries(props)) { for (const [re, v] of given) if (v !== undefined && v !== "" && re.test(name)) { out[name] = s.type === "number" || s.type === "integer" ? Number(v) : v; break; } }
  return out;
}

export async function food(f, q, {memory, log = () => {}} = {}) {
  const agents = forNeed("food"), live = agents.filter(connected);
  const want = (f.item || "").replace(/\b(near|in|at|order|food|khana)\b/gi, "").trim();
  if (!live.length) return {needsConnect: agents, items: []};
  const results = await Promise.all(live.map(async a => {
    try {
      const ag = agent(a); log(`asking ${a.name}…`); await ag.open();
      const addrT = ag.tool(/address/i); let addr = null;
      if (addrT) { const r = await ag.call(addrT.name, {}); const list = pickArr(r, o => deep(o, /^(id|address_?id)$/i) !== undefined) || [];
        const area = (f.place || "").toLowerCase().split(",")[0];
        addr = list.find(x => area && JSON.stringify(x).toLowerCase().includes(area)) || list.find(x => /default|home/i.test(JSON.stringify(x))) || list[0]; }
      const addrId = addr ? deep(addr, /^(id|address_?id|addressId)$/i) : undefined, lat = addr ? deep(addr, /^lat/i) : undefined, lng = addr ? deep(addr, /^(lng|lon)/i) : undefined;
      const given = [[/query|keyword|search|dish|term|q$/i, want || f.item], [/address/i, addrId], [/^lat/i, lat], [/^(lng|lon)/i, lng]];
      const searchT = ag.tool(/search_(restaurant|dish|item|food)|search$/i) || ag.tool(/search/i);
      const sr = await ag.call(searchT.name, fill(searchT, given));
      const rests = (pickArr(sr, o => deep(o, /name/i) !== undefined) || []).filter(x => !/closed|unavailable/i.test(String(val(x, /availab|status/i) || ""))).slice(0, 4);
      const menuT = ag.tool(/menu_items|get_menu_items|restaurant_menu|menu/i), items = [];
      for (const r0 of rests.slice(0, 3)) {
        const rid = deep(r0, /^(id|restaurant_?id|res_?id|restaurantId)$/i), rname = deep(r0, /^(name|restaurant_?name)$/i);
        const eta = deep(r0, /eta|delivery_?time|sla/i), rating = deep(r0, /rating/i);
        let dishes = [];
        if (menuT && rid !== undefined) {
          try { const m = await ag.call(menuT.name, fill(menuT, [[/res|restaurant/i, rid], [/address/i, addrId], [/query|keyword|search|dish/i, want], [/^lat/i, lat], [/^(lng|lon)/i, lng]]));
            dishes = pickArr(m, o => deep(o, /price/i) !== undefined && deep(o, /name/i) !== undefined) || []; } catch {}
        }
        const words = want.toLowerCase().split(/\s+/).filter(w => w.length > 2);
        const match = dishes.filter(d => !words.length || words.some(w => String(deep(d, /^(name|item_?name)$/i) || "").toLowerCase().includes(w)));
        for (const d of (match.length ? match : dishes).slice(0, 2)) {
          let p = deep(d, /^(price|final_?price|cost)$/i) ?? deep(d, /price/i); if (p > 5000) p = p / 100;   // some agents send paise
          items.push({text: `${deep(d, /^(name|item_?name)$/i)} - ${rname}${eta ? ` · ${eta}${/^\d+$/.test(String(eta)) ? " min" : ""}` : ""}${rating ? ` · ★${rating}` : ""}`, price: rupee(p),
            veg: /veg/i.test(String(deep(d, /veg|isveg|is_veg/i))), act: {label: "Add", agent: a.id, restaurant: {id: rid, name: rname}, item: d, addrId}});
        }
        if (!dishes.length && rname) items.push({text: `${rname}${eta ? ` · ${eta}` : ""}${rating ? ` · ★${rating}` : ""}`, price: "", act: {label: "Menu", agent: a.id, restaurant: {id: rid, name: rname}, addrId}});
      }
      return {a, items};
    } catch (e) { return {a, items: [], err: e.needsLogin ? "login" : e.message}; }
  }));
  const items = results.flatMap(r => r.items.map(i => ({...i, text: `${i.text} · ${r.a.name}`})));
  const errs = results.filter(r => r.err).map(r => `${r.a.name}: ${r.err === "login" ? "please connect again" : r.err}`);
  return {by: live.map(a => a.name).join(" + "), title: `${want || "Food"} near ${f.place ? city(f.place) : "your address"} - live`, items,
    note: errs.join(" · "), needsConnect: agents.filter(a => !connected(a))};
}

export async function addToCart(act, qty = 1) {
  const a = forNeed("food").find(x => x.id === act.agent), ag = agent(a); await ag.open();
  const cartT = ag.tool(/update_food_cart|create_cart|add_to_cart|cart/i);
  const itemId = deep(act.item, /^(id|item_?id|menu_?item_?id|catalogue_?id)$/i);
  const args = fill(cartT, [[/address/i, act.addrId], [/restaurant_?id|res_?id|restaurantId/i, act.restaurant.id], [/restaurant_?name|restaurantName/i, act.restaurant.name]]);
  const itemsProp = Object.entries(cartT.inputSchema?.properties || {}).find(([k, s]) => s.type === "array" || /items/i.test(k));
  if (itemsProp) { const sub = itemsProp[1].items?.properties || {}, it = {};
    for (const k of Object.keys(sub)) { if (/id/i.test(k)) it[k] = itemId; else if (/qty|quantity/i.test(k)) it[k] = qty; }
    args[itemsProp[0]] = [Object.keys(it).length ? it : {id: itemId, quantity: qty}]; }
  const r = await ag.call(cartT.name, args);
  const total = deep(r, /to_?pay|total|grand_?total|amount/i);
  return {agent: a, cart: r, total: total != null ? rupee(total > 50000 ? total / 100 : total) : ""};
}

export const handles = f => (["bus", "flight", "train"].includes(f.need) && !!(f.to || f.place)) || ["food", "shopping", "rent", "property"].includes(f.need);
const byId = id => forNeed(id === "indiarestros" ? "dishes" : id === "yaanmitra" ? "train" : id === "squareyards" ? "rent" : "shopping").find(a => a.id === id);
const hm = iso => (iso || "").slice(11, 16);
const dur = m => m ? `${Math.floor(m / 60)}h${m % 60 ? " " + (m % 60) + "m" : ""}` : "";

// trains (and every other way to get there) from Yaanmitra: live availability like "SL: WL 84; 3E Tatkal AVL 24"
async function trains(f, q, log, o) {
  const to = f.to || f.place, from = (f.from && f.from !== to) ? f.from : (o.home || "");
  if (!from) return {text: `Starting from which city? Reply like "from Mumbai". Or tell me once - "my city is Mumbai".`, items: [], ask: true};
  const ag = agent(byId("yaanmitra")); log("asking Yaanmitra…"); await ag.open();
  let date = tripDate(q), r = await ag.call("compare_trip", {from: cityOf(from), to: cityOf(to), date}), rolled = false;
  const istNow = new Date(Date.now() + (330 + new Date().getTimezoneOffset()) * 60000), left = x => new Date(x.depart).getTime() < istNow.getTime() + 30 * 60000;
  if (typeof r === "object" && date === tripDate("") && !/\b(aaj|today|tonight)\b/i.test(q)) {     // no date given: if today's trains have mostly left, show tomorrow
    const tr0 = (r.modes || []).find(m => m.mode === "train"); if (tr0 && tr0.options.every(left)) { date = tripDate("tomorrow"); r = await ag.call("compare_trip", {from: cityOf(from), to: cityOf(to), date}); rolled = true; } }
  if (typeof r === "string") return {text: `Yaanmitra didn't know ${cityOf(from)} or ${cityOf(to)} - try the city name (e.g. Mumbai, not Borivali).`, items: []};
  const tr = (r.modes || []).find(m => m.mode === "train"), other = (r.modes || []).filter(m => m.mode !== "train" && m.priceFrom).map(m => `${m.mode} from ${rupee(m.priceFrom)}`);
  const items = (tr?.options || []).filter(x => !left(x)).slice(0, 40).map(x => ({text: `${x.title} · ${hm(x.depart)}→${hm(x.arrive)} · ${dur(x.durationMin)}${x.priceNote ? " · " + x.priceNote : ""}`, price: rupee(x.price),
    classes: (x.classes || []).filter(c => c && c.name && c.price).map(c => ({name: String(c.name), price: +c.price})),   // every class this train runs, with its fare
    act: (() => { const L = x.bookingLinks || [], best = L.find(b => /rbooking-d|\/train\/.+\d{6,8}/i.test(b.url)) || L.find(b => !/irctc\.co\.in\/nget\/train-search|makemytrip\.com\/railways\/?$/i.test(b.url)) || L[0];   // the agent's most exact link (this train's own station and date), never a generic home page
      const u = best?.url || x.source?.url; return u ? {label: `Book (pick ${x.title})`, url: u} : null; })()}));
  return {by: "Yaanmitra", title: `Trains ${cityOf(from)} → ${cityOf(to)}, ${nice(date)}${tr ? ` - ${tr.count} found` : " - none found"} (seat status live${r.data === "snapshot" ? ", checked recently" : ""})${f.from ? "" : o.homeNote || ""}`, items,
    note: `${rolled ? "Today's trains have left, so these are tomorrow's. " : ""}WL = waitlist, AVL = seats available. Other ways: ${other.join(", ")}.`, stats: {checked: tr?.count || 0}};
}

// dishes on menus near you (no login): real menu prices, veg marks
async function dishes(f, q, opts) {
  const ag = agent(byId("indiarestros")); (opts.log || (() => {}))("asking IndiaRestros…"); await ag.open();
  const want = (f.item || "").replace(/\b(veg|jain|food|khana|near|order)\b/gi, "").trim();   // no dish named: the area's dishes, never an invented "thali"
  const cityWords = new RegExp("\\b(" + Object.values(IN.CITY_ALIASES).flat().join("|") + ")\\b", "gi");
  const rawPlace = (f.place || opts.memory?.profile?.home || "").split(",")[0].trim(), stripped = rawPlace.replace(cityWords, "").trim();
  const place = stripped || rawPlace, c = place ? key(place) : (opts.memory?.profile?.city || "");   // no place is never quietly Mumbai: the job contract asks first
  const isCity = !!(IN.CITY_ALIASES || {})[c], veg = /\b(veg|jain)\b/i.test(f.item + " " + q) && !/non.?veg/i.test(q);
  const args = {...(want ? {q: want} : {}), limit: 12, ...(veg ? {veg: true} : {})};
  if (isCity) args.city = c; else if (place) { args.locality = place; args.city = cityOf(place).toLowerCase(); }
  let r = await ag.call("search_dishes", args);
  if (!(r.results || []).length && args.locality) { delete args.locality; r = await ag.call("search_dishes", args); }
  const seen = {}, items = [];
  for (const d of r.results || []) { if ((seen[d.rid] = (seen[d.rid] || 0) + 1) > 2) continue;
    items.push({text: `${d.name} · ${d.r_name}, ${d.locality}`, price: rupee(d.price), veg: d.veg, act: {label: "Menu", url: d.restaurant_url ? d.restaurant_url.replace(/\/$/, "") + "/menu" : "https://indiarestros.com/"}}); if (items.length >= 30) break; }
  return {stats: {checked: (r.results || []).length}, by: "IndiaRestros", title: `${want} near ${place ? city(place) : "you"} - real menu prices (IndiaRestros)`, items,
    note: items.length ? "Prices are from the restaurants' own menus. Menu opens that restaurant's full menu, with the ways it takes orders. Bubble can't place a food order yet: no food app lets outside agents order." : ""};
}

// tables to book (no login): dine-in places from IndiaRestros, each bookable through IndiaRestros' own booking tool
export const restroAgent = () => agent(byId("indiarestros"));
export const wantsTable = q => /\b(table|tables|reserve|reservation|dine.?in|book a place|dinner booking)\b/i.test(q);
async function tables(f, q, opts) {
  const ag = restroAgent(); (opts.log || (() => {}))("asking IndiaRestros for places with tables…"); await ag.open();
  const cityWords = new RegExp("\\b(" + Object.values(IN.CITY_ALIASES).flat().join("|") + ")\\b", "gi");
  const rawPlace = (f.place || opts.memory?.profile?.home || "").split(",")[0].trim(), place = rawPlace.replace(cityWords, "").trim() || rawPlace;
  const c = place ? key(place) : (opts.memory?.profile?.city || "mumbai"), isCity = !!(IN.CITY_ALIASES || {})[c];
  const want = (f.item || "").replace(/\b(veg|jain|food|khana|near|order|tables?|dinner|lunch|tonight|today|tomorrow|kal|reserve|reservation|book|booking|dine|in|am|pm|for|people|guests|log|at|\d+)\b/gi, "").replace(/\s+/g, " ").trim();
  const args = {limit: 30, ...(want ? {q: want} : {}), ...(/\b(veg|jain)\b/i.test(q) && !/non.?veg/i.test(q) ? {diet: "veg"} : {})};
  if (isCity) args.city = c; else if (place) { args.locality = place.toLowerCase().replace(/\s+/g, "-"); args.city = cityOf(place).toLowerCase(); }
  let r = await ag.call("search_restaurants", args);
  if (!(r.results || []).length && args.locality) { delete args.locality; r = await ag.call("search_restaurants", args); }
  const dine = (r.results || []).filter(x => x.service?.dine_in !== false && !x.service?.delivery_only && !/cloud-kitchen|bakery|sweets|food-court|kiosk/.test(x.kind || ""));
  const items = dine.slice(0, 30).map(x => ({text: `${x.name} · ${x.locality}${x.cuisines?.length ? " · " + x.cuisines.slice(0, 2).join(", ") : ""}${x.open_now === false ? " · closed now" : ""}`,
    price: x.cost_for_two ? `₹${x.cost_for_two} for two` : "", act: {label: "Book table", url: x.url, book: {rid: x.id, name: x.name}}}));
  return {stats: {checked: (r.results || []).length}, by: "IndiaRestros", title: `Places with tables${want ? " for " + want : ""} near ${place ? city(place) : "you"} (IndiaRestros)`, items,
    note: items.length ? "Book table sends your request straight to the restaurant through IndiaRestros, 0% commission. You check every detail before it goes." : "No dine-in places found there. Try another area."};
}

// shopping: live prices across Amazon, Flipkart, Croma and more
async function shop(f, q, opts) {
  const ag = agent(byId("cheapest")); (opts.log || (() => {}))("checking prices…"); await ag.open();
  const want = (f.item || q).replace(/\b(buy|kharidna|kharid|price|sasta|cheapest|best|online)\b/gi, "").trim();
  const max = (q.replace(/,(?=\d{3})/g, "").match(/(?:under|below|upto|up to|within|max price|maximum|budget(?: of)?|less than|ke andar|tak|rs\.?|₹)\s*₹?\s*(\d+)\s*(k|000)?\b/i) || []);
  const args = {query: want, per_page: 20, sort: "relevance", ...(max[1] ? {max_price: +max[1] * (max[2] ? 1000 : 1)} : {})};
  const words = want.toLowerCase().split(/\s+/).filter(w => w.length > 1), acc = /\b(case|cover|back panel|charger|cable|tempered|screen guard|guard|protector|skin|adapter|stand|holder|lens|sticker|ring|glass|film|pouch|strap|mount|vinyl|wrap)\b/i;
  let r = await ag.call("search_products", args), over = "";
  const lo = args.max_price ? args.max_price * 0.1 : 0, real = x => (x.products || []).some(p => words.every(w => p.title.toLowerCase().includes(w)) && !acc.test(p.title) && p.price >= lo);
  if (args.max_price && !real(r)) { const r2 = await ag.call("search_products", {...args, max_price: undefined}); if (real(r2)) { r = r2; over = `Nothing real under ${rupee(args.max_price)} - here are the closest prices.`; } }
  const fit = p => words.every(w => p.title.toLowerCase().includes(w)) && !(acc.test(p.title) && !acc.test(want));
  const list = (r.products || []).filter(p => !p.outOfStock); let good = list.filter(fit);
  if (args.max_price && !over) good = good.filter(p => p.price <= args.max_price);
  const top = Math.max(0, ...good.map(p => p.price)); good = good.filter(p => p.price >= Math.max(top * 0.2, over ? 0 : lo));   // drop ₹150 "iPhone 15" stickers next to ₹70,000 phones
  if (!good.length) return {by: "CheapestInIndia", text: `Couldn't find a genuine "${want}"${args.max_price ? " under " + rupee(args.max_price) : ""} in Indian stores right now. Try different words or a higher budget.`, items: [], ask: true};
  const items = good.sort((a, b) => a.price - b.price).slice(0, 40).map(p => ({text: `${p.title} · ${p.store.replace(/\.(com|in)$/, "")}${p.discountPercent ? ` · ${p.discountPercent}% off MRP` : ""}${p.lowestPrice && p.lowestPrice < p.price ? ` · lowest seen ${rupee(p.lowestPrice)}` : ""}`, price: rupee(p.price), act: {label: "Buy", url: p.productUrl}}));
  return {stats: {checked: r.total || list.length, removed: list.length - good.length}, by: "CheapestInIndia", title: `${want} - live prices across Indian stores (CheapestInIndia)`, items, note: (over ? over + " " : "") + (r.total ? `Sorted by relevance from ${r.total} listings. Tap Buy to open the store with this product.` : "")};
}

// rentals from Square Yards (open MCP, no login), each checked against the area's usual rent for that size
export function rentAsk(q, place) {
  const t = q.toLowerCase(), bhk = (t.match(/\b(\d(?:\.5)?)\s*-?\s*bhk\b/) || [])[1], rk = /\b1\s*rk\b/.test(t);
  const amt = t.match(/(?:under|below|upto|up to|max|within|ke andar|tak|budget)?\s*₹?\s*(\d+(?:\.\d+)?)\s*(k|l|lakh|lac|lakhs)\b/) || t.match(/(?:under|below|upto|up to|max|within|budget)\s*₹?\s*(\d{4,6})\b/);
  const max = amt ? Math.round(+amt[1] * (/^l/.test(amt[2] || "") ? 100000 : amt[2] === "k" ? 1000 : 1)) : null;
  const pl = (place || "").toLowerCase(), side = pl && (t.match(new RegExp("\\b" + pl + "\\s+(west|east|north|south)\\b")) || [])[1];
  const furn = /semi.?furnished/.test(t) ? "Semi-Furnished" : /unfurnished/.test(t) ? "Unfurnished" : /furnished/.test(t) ? "Furnished" : null;
  return {unit: bhk ? bhk + " BHK" : rk ? null : null, max, area: pl ? (side ? `${pl} ${side}` : pl) : "", furn, pg: /\b(pg|paying guest|hostel)\b/.test(t), owner: /\b(owner|no broker|without broker|bina broker)\b/.test(t)};
}
export const fairFlag = (rent, usual) => usual && rent < usual * 0.5 ? `Less than half the usual rent here - see the flat before paying anything` : "";
async function rent(f, q, opts) {
  const log = opts.log || (() => {}), a = rentAsk(q, f.place), c = cityOf(f.place || opts.memory?.profile?.city || "");
  if (!c || !f.place) return {by: "Square Yards", text: `Which area? Reply like "2 BHK in Andheri West under 60k".`, items: [], ask: true};
  const title = s => s.replace(/\b\w/g, x => x.toUpperCase()), area = title(a.area);
  const ag = agent(byId("squareyards")); log("asking Square Yards…"); await ag.open();
  const whole = area.toLowerCase() === c.toLowerCase(), sc = c === "Bengaluru" ? "Bangalore" : c === "Gurugram" ? "Gurgaon" : c;   // Square Yards uses the older city names
  const args = {city_name: sc, ...(whole ? {} : {sublocality_name: area}), buildingtype: "Residential", limit: 12, ...(a.unit ? {unit_type: a.unit} : {}), ...(a.max ? {max_rent: a.max} : {}),
    ...(a.furn ? {furnishing_status: [a.furn]} : {}), ...(a.pg ? {propertytype: "Pg"} : {}), ...(a.owner ? {usertype: "Owner"} : {})};
  const [r, tr] = await Promise.all([ag.call("search_rent_listings", args), whole ? null : ag.call("get_location_rent_trends", {city_name: sc, location_name: area}).catch(() => null)]);
  const want = area.toLowerCase().split(" ")[0];
  const list = (r?.data?.rental_listings || []).filter(x => x.sale_rent_value > 0 && (whole || (x.sublocalityname || "").toLowerCase().includes(want)));   // Square Yards widens to nearby areas when it runs short; keep only the asked area
  if (!list.length) return {by: "Square Yards", text: `Square Yards has no ${a.unit || "rental"} listings in ${area}${a.max ? " under " + rupee(a.max) : ""} right now. Try a nearby area or a higher budget.`, items: [], ask: true};
  const usual = {}; for (const p of tr?.data?.location_prices || []) if (p.building_type === "residential" && p.property_type === "apartment" && p.unit_type) usual[p.unit_type] = p.price;
  let flagged = 0;
  const top6 = list.sort((x, y) => x.sale_rent_value - y.sale_rent_value).slice(0, 6), allLow = top6.length > 1 && top6.every(x => fairFlag(x.sale_rent_value, usual[x.unittype]));
  const items = top6.map(x => {
    const flag = allLow ? "" : fairFlag(x.sale_rent_value, usual[x.unittype]); if (flag) flagged++;
    return {text: `${[x.unittype, x.propertytype === "Pg" ? "PG" : (x.propertytype || "").toLowerCase()].filter(v => v && v !== "null").join(" ")}${x.projectname ? " · " + x.projectname : ""} · ${x.sublocalityname} · ${x.atreainsqft_value} sq ft · ${(x.furnishingstatus || "").toLowerCase()}${flag ? " · ⚠ " + flag : ""}`,
      price: rupee(x.sale_rent_value) + "/mo", act: {label: "View", url: x.property_url}}; });
  const u = a.unit && usual[a.unit] ? ` The usual rent for a ${a.unit} in ${area} is about ${rupee(Math.round(usual[a.unit] / 1000) * 1000)}.` : "";
  return {kind: "property", stats: {checked: list.length}, by: "Square Yards", title: `${a.pg ? "PGs" : a.unit || "Homes"} for rent in ${whole ? c : area + ", " + c}${a.max ? " under " + rupee(a.max) : ""} - live from Square Yards`, items,
    text: allLow ? `⚠ Every ${a.unit || "home"} here${a.max ? " under " + rupee(a.max) : ""} is less than half the usual rent${a.unit && usual[a.unit] ? ` (about ${rupee(Math.round(usual[a.unit] / 1000) * 1000)} for a ${a.unit} in ${area})` : ""}. Real ones at this price are rare - see the flat before paying anything.` : "",
    note: allLow ? "Cheapest first. View opens the listing on Square Yards." : `Cheapest first.${u}${flagged ? " Listings far below the usual rent are marked - that's how most rental scams start." : ""} View opens the listing on Square Yards.`};
}
// ---- property: buy (resale), new and under-construction projects, one project's RERA check, stamp duty
const CR = q => { const m = q.toLowerCase().match(/(\d+(?:\.\d+)?)\s*(cr|crore|crores|l|lac|lakh|lakhs)\b/); return m ? Math.round(+m[1] * (/^c/.test(m[2]) ? 1e7 : 1e5)) : null; };
const inr = n => n >= 1e7 ? `₹${(n / 1e7).toFixed(2).replace(/\.?0+$/, "")} Cr` : `₹${(n / 1e5).toFixed(1).replace(/\.0$/, "")} L`;
const STATE = {mumbai: "Maharashtra", pune: "Maharashtra", thane: "Maharashtra", "navi mumbai": "Maharashtra", nagpur: "Maharashtra", nashik: "Maharashtra", bengaluru: "Karnataka", bangalore: "Karnataka", mysuru: "Karnataka",
  delhi: "Delhi", "new delhi": "Delhi", gurugram: "Haryana", gurgaon: "Haryana", faridabad: "Haryana", noida: "Uttar Pradesh", "greater noida": "Uttar Pradesh", ghaziabad: "Uttar Pradesh", lucknow: "Uttar Pradesh",
  hyderabad: "Telangana", chennai: "Tamil Nadu", coimbatore: "Tamil Nadu", kolkata: "West Bengal", ahmedabad: "Gujarat", surat: "Gujarat", vadodara: "Gujarat", jaipur: "Rajasthan", kochi: "Kerala", goa: "Goa", chandigarh: "Chandigarh", indore: "Madhya Pradesh", bhopal: "Madhya Pradesh"};
const RERA_SITE = {Maharashtra: "https://maharera.maharashtra.gov.in", Karnataka: "https://rera.karnataka.gov.in", Haryana: "https://haryanarera.gov.in", "Uttar Pradesh": "https://www.up-rera.in", Delhi: "https://rera.delhi.gov.in",
  Telangana: "https://rera.telangana.gov.in", "Tamil Nadu": "https://www.rera.tn.gov.in", "West Bengal": "https://rera.wb.gov.in", Gujarat: "https://gujrera.gujarat.gov.in", Rajasthan: "https://rera.rajasthan.gov.in", Kerala: "https://rera.kerala.gov.in", Goa: "https://rera.goa.gov.in"};
export function propAsk(q) {
  const t = q.toLowerCase();
  const kind = /stamp\s*duty|registration (charge|fee)s?/.test(t) ? "duty"
    : /\b(rera|builder|developer|project details|check|is .+ (safe|genuine|legit)|delayed|possession date)\b/.test(t) && !/\b(projects|options|flats in|homes in)\b/.test(t) ? "check"
    : /\b(new launch|newly launched|new project|new projects|under.?construction|upcoming|launch|launches|builder flats?|ready.?to.?move|possession)\b/.test(t) ? "new"
    : "resale";
  const bhk = (t.match(/\b(\d(?:\.5)?)\s*-?\s*bhk\b/) || [])[1];
  const status = /under.?construction|upcoming/.test(t) ? "Under Construction" : /new launch|newly launched|launch/.test(t) ? "New Launch" : /ready.?to.?move/.test(t) ? "Ready to Move" : null;
  return {kind, unit: bhk ? bhk + " BHK" : null, max: CR(t), status};
}
export const delayFlag = (due, status, now = new Date()) => { const d = due ? new Date(due) : null;
  return d && !isNaN(d) && d < now && !/ready/i.test(status || "") ? `RERA completion date ${d.toLocaleDateString("en-IN", {month: "short", year: "numeric"})} has passed and it is still ${String(status || "not ready").toLowerCase()}` : ""; };
const median = a => { const b = a.filter(Number.isFinite).sort((x, y) => x - y); return b.length ? b[Math.floor(b.length / 2)] : null; };
async function rera(ag, id) {
  const r = await ag.call("get_project_rera_details", {project_id: String(id)}).catch(() => null), rows = r?.data?.rera_details || [];
  const regs = [...new Set(rows.map(x => x.reg_no).filter(Boolean))], due = rows.map(x => x.proposed_completion_date).filter(Boolean).sort().pop();
  const tot = rows.reduce((s, x) => s + (+x.no_of_appartment || 0), 0), booked = rows.reduce((s, x) => s + (+x.no_of_booked_appartment || 0), 0);
  return {regs, due, sold: tot ? Math.round(booked / tot * 100) : null, promoter: rows[0]?.developer || ""};
}
async function deals(ag, id) {
  const r = await ag.call("get_project_transactions", {dotcom_project_id: String(id)}).catch(() => null);
  let all = []; for (const x of r?.data?.transactions || []) { try { all = all.concat(JSON.parse(x.all_transactions || "[]")); } catch {} }
  const recent = all.filter(x => x.registration_date >= new Date(Date.now() - 2 * 365 * 864e5).toISOString().slice(0, 10));
  const use = recent.length >= 3 ? recent : all;
  return {n: use.length, rate: median(use.map(x => +x.rate_per_sqft)), last: all.map(x => x.registration_date).sort().pop()};
}
async function property(f, q, opts) {
  const log = opts.log || (() => {}), a = propAsk(q), c = cityOf(f.place || opts.memory?.profile?.city || "");
  const ttl = s => (s || "").replace(/\b\w/g, x => x.toUpperCase()), sc = c === "Bengaluru" ? "Bangalore" : c === "Gurugram" ? "Gurgaon" : c;
  const cityRe = new RegExp("\\b(" + [c, sc, ...(IN.CITY_ALIASES[key(c)] || [])].filter(Boolean).join("|") + ")\\b", "gi");
  const area = ttl((f.place || "").split(",")[0].replace(cityRe, " ").replace(/\s+/g, " ").trim()), state = STATE[(c || "").toLowerCase()] || "";
  if (a.kind === "duty") {
    const value = CR(q); if (!value || !state) return {by: "AVnester", text: `Tell me the price and city, like "stamp duty on 1.2 cr flat in Pune".`, items: [], ask: true};
    const av = agent(forNeed("duty").find(x => x.id === "avnester")); log("asking AVnester…"); await av.open();
    const uc = /under.?construction|new|builder/i.test(q) ? "under_construction" : /resale/i.test(q) ? "resale" : undefined;
    const r = await av.call("estimate_stamp_duty_and_registration", {propertyValue: value, state, city: area || c, ...(uc ? {constructionStatus: uc} : {}), ...(/\b(woman|women|wife|mother|female|mahila)\b/i.test(q) ? {buyerGender: "female"} : {})});
    const txt = typeof r === "string" ? r : JSON.stringify(r);
    const num = k => { const m = txt.match(new RegExp('"' + k + '"\\s*:\\s*(\\d+(?:\\.\\d+)?)')); return m ? +m[1] : null; };
    const sd = num("stampDuty") ?? num("stamp_duty"), rg = num("registrationCharge") ?? num("registrationFee") ?? num("registration_charge"), tot = num("totalGovernmentCharges") ?? num("total");
    const items = [sd != null && {text: "Stamp duty", price: rupee(sd)}, rg != null && {text: "Registration charge", price: rupee(rg)}, tot != null && {text: "Total government charges", price: rupee(tot)}].filter(Boolean);
    return items.length ? {by: "AVnester", title: `Stamp duty and registration on a ${inr(value)} home in ${area || c}, ${state} - estimate from AVnester`, items, note: "An estimate from published state rates. The sub-registrar's figure on the day is final."}
      : {by: "AVnester", text: txt.slice(0, 600), items: []};
  }
  if (!c) return {by: "Square Yards", text: `Which city or area? Reply like "2 BHK under construction in Wakad, Pune".`, items: [], ask: true};
  const ag = agent(byId("squareyards")); log("asking Square Yards…"); await ag.open();
  if (a.kind === "check" || a.kind === "new") {
    const name = a.kind === "check" ? (q.replace(/\b(check|rera|of|for|the|project|projects|details|builder|developer|is|safe|genuine|legit|delayed|possession|date|kya|hai|status|in|at|near|flat|flats|by)\b/gi, " ").replace(new RegExp("\\b(" + [c, area].filter(Boolean).join("|") + ")\\b", "gi"), " ").replace(/\s+/g, " ").trim()) : "";
    const args = {city_name: sc, limit: 6, ...(area && a.kind === "new" ? {location: [area]} : {}), ...(a.unit ? {unit_type: [a.unit]} : {}), ...(a.max ? {max_price: a.max} : {}), ...(a.status ? {project_status: [a.status]} : {}), ...(name ? {project_name: [name]} : {})};
    let r = await ag.call("search_new_projects", args), list = r?.data?.projects || [];
    if (area && a.kind === "new") list = list.filter(p => (p.sublocation || "").toLowerCase().includes(area.toLowerCase().split(" ")[0]));
    if (!list.length) return {by: "Square Yards", text: name ? `Square Yards has no project called "${name}" in ${c}. Check the spelling, or search the state RERA site${RERA_SITE[state] ? ": " + RERA_SITE[state] : ""}.` : `Square Yards has no ${a.status ? a.status.toLowerCase() + " " : "new "}projects${area ? " in " + area : ""}${a.max ? " under " + inr(a.max) : ""} right now.`, items: [], ask: true};
    list = list.slice(0, a.kind === "check" ? 2 : 5); log("checking RERA and registered sales…");
    const extra = await Promise.all(list.map(p => Promise.all([rera(ag, p.projectid), deals(ag, p.projectid)])));
    let flagged = 0;
    const items = list.map((p, i) => { const [rr, dd] = extra[i], flags = [];
      const late = delayFlag(rr.due, /partial/i.test(p.status) ? "only partly complete" : p.status); if (late) flags.push(late);
      const rate = dd.n >= 3 && dd.rate && (!p.price_per_sqft || (dd.rate > p.price_per_sqft * 0.4 && dd.rate < p.price_per_sqft * 2.5)) ? dd.rate : null;   // drop land or bulk deeds that distort the median
      if (flags.length) flagged++;
      const bits = [p.status, p.developer?.name && `by ${p.developer.name}`,
        rr.regs.length ? `RERA ${rr.regs.slice(0, 2).join(", ")}${rr.regs.length > 2 ? " +" + (rr.regs.length - 2) : ""}` : !/ready/i.test(p.status) && "RERA number not in Square Yards' data - look it up before paying", rr.due && `RERA completion ${new Date(rr.due).toLocaleDateString("en-IN", {month: "short", year: "numeric"})}`,
        rr.sold != null && `${rr.sold}% booked`, rate && `${dd.n} registered sales, median ₹${Math.round(rate).toLocaleString("en-IN")}/sq ft carpet`].filter(Boolean);
      return {text: `${p.projectname} · ${p.sublocation}${p.sizes ? " · " + p.sizes : ""} · ${bits.join(" · ")}${flags.length ? " · ⚠ " + flags.join("; ") : ""}`, price: p.price_starting > 0 && p.pricetext ? "₹" + p.pricetext : "", act: {label: "View", url: p.project_url}}; });
    return {kind: "property", stats: {checked: list.length}, by: "Square Yards",
      title: a.kind === "check" ? `${list[0].projectname}, ${c} - RERA and registered sales (Square Yards)` : `${a.status || "New"} projects${a.unit ? " with " + a.unit : ""} in ${area || c}${a.max ? " under " + inr(a.max) : ""} - live from Square Yards`, items,
      note: `RERA numbers, completion dates and booked units are from RERA filings; registered sales are actual deeds from the state registration office, so you can see what buyers really paid.${flagged ? " Marked projects are past their RERA completion date - ask the builder for the extension approved by RERA." : ""}${RERA_SITE[state] ? " Verify any RERA number at " + RERA_SITE[state] + "." : ""}`};
  }
  // resale
  const args = {city_name: sc, buildingtype: "Residential", limit: 12, ...(area ? {sublocality_name: area} : {}), ...(a.unit ? {unit_type: a.unit} : {}), ...(a.max ? {max_price: a.max} : {})};
  const r = await ag.call("search_resale_listings", args);
  const list = (r?.data?.combined_listings || []).filter(x => x.listing_type === "resale" && x.sale_rent_value > 0 && (!area || (x.sublocalityname || "").toLowerCase().includes(area.toLowerCase().split(" ")[0])));
  if (!list.length) return {by: "Square Yards", text: `Square Yards has no ${a.unit || "homes"} for sale${area ? " in " + area : " in " + c}${a.max ? " under " + inr(a.max) : ""} right now. Try a nearby area, a higher budget, or "new projects in ${area || c}".`, items: [], ask: true};
  const items = list.sort((x, y) => x.sale_rent_value - y.sale_rent_value).slice(0, 40).map(x => ({text: `${x.unittype || ""} ${(x.propertytype || "").toLowerCase()} · ${x.projectname || ""} · ${x.sublocalityname} · ${x.atreainsqft_value} sq ft · ${String(x.possession_status || "").toLowerCase()} · ₹${Math.round(x.sale_rent_value / x.atreainsqft_value).toLocaleString("en-IN")}/sq ft`.replace(/ · (?= · )/g, ""),
    price: inr(x.sale_rent_value), act: {label: "View", url: x.property_url}}));
  return {kind: "property", stats: {checked: list.length}, by: "Square Yards", title: `${a.unit || "Homes"} for sale in ${area || c}${a.max ? " under " + inr(a.max) : ""} - live from Square Yards`, items,
    note: `Cheapest first. Ask "check <project name>" for its RERA number, completion date and what buyers actually registered.`};
}

export async function run(f, q, opts = {}) {
  if (f.need === "bus" || f.need === "flight") {
    const last = opts.memory?.m?.ambient?.lastFrom, o = {home: opts.memory?.profile?.city || last || "", homeNote: !opts.memory?.profile?.city && last ? ` (from ${city(last)} like last time - say "from X" to change)` : ""}, log = opts.log || (() => {});
    if (f.from && opts.memory?.m?.ambient) { opts.memory.m.ambient.lastFrom = f.from; opts.memory.save?.(); }
    if (/\b(bus|buses|volvo|sleeper|flight|flights|fly|plane|airport|udaan)\b/i.test(q)) return travel(f.need, f, q, log, o);
    const [b, fl] = await Promise.all([travel("bus", f, q, log, o).catch(() => null), travel("flight", f, q, log, o).catch(() => null)]);   // "pune jana hai, options batao": show both
    if (b?.ask || fl?.ask) return b?.ask ? b : fl;
    const parts = [b, fl].filter(x => x?.items?.length);
    if (!parts.length) return b || fl;
    return {stats: {checked: parts.reduce((s, p) => s + (p.stats?.checked || 0), 0)}, by: "Paytm Travel", title: parts.map(p => p.title).join("\n"), items: parts.flatMap(p => p.items.slice(0, 3)), note: "Showing top 3 buses and top 3 flights. Say 'only bus' or 'only flight' for more."};
  }
  if (f.need === "train") { const last = opts.memory?.m?.ambient?.lastFrom; return trains(f, q, opts.log || (() => {}), {home: opts.memory?.profile?.city || last || "", homeNote: !opts.memory?.profile?.city && last ? ` (from ${city(last)} like last time)` : ""}); }
  if (f.need === "shopping") return shop(f, q, opts);
  if (f.need === "rent") return rent(f, q, opts);
  if (f.need === "property") return property(f, q, opts);
  if (f.need === "food" && wantsTable(q)) return tables(f, q, opts);
  if (f.need === "food") {                                   // connected delivery apps first (cart in one tap); otherwise real menu prices nearby
    const d = await food(f, q, opts);
    if (d.items?.length) return d;
    const m = await dishes(f, q, opts).catch(() => null);
    return m?.items?.length ? {...m, needsConnect: d.needsConnect} : d;
  }
  return null;
}
