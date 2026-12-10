// Request -> outcome with vertical agents. Code picks the tool and fills it (works on every device, no big model needed);
// the agent returns live data; Bubble shows line items the user can act on with one tap.
import { Agent, forNeed, connected } from "./agents.js";
import * as IN from "./india.js";

const IATA = {mumbai: "BOM", delhi: "DEL", bengaluru: "BLR", hyderabad: "HYD", chennai: "MAA", kolkata: "CCU", pune: "PNQ", ahmedabad: "AMD",
  goa: "GOI", jaipur: "JAI", lucknow: "LKO", kochi: "COK", cochin: "COK", kolkata: "CCU", chandigarh: "IXC", indore: "IDR", nagpur: "NAG",
  patna: "PAT", bhubaneswar: "BBI", guwahati: "GAU", srinagar: "SXR", varanasi: "VNS", amritsar: "ATQ", coimbatore: "CJB", trivandrum: "TRV",
  thiruvananthapuram: "TRV", visakhapatnam: "VTZ", vizag: "VTZ", udaipur: "UDR", surat: "STV", vadodara: "BDQ", bhopal: "BHO", raipur: "RPR",
  ranchi: "IXR", dehradun: "DED", mangalore: "IXE", mangaluru: "IXE", madurai: "IXM", leh: "IXL", port_blair: "IXZ", jodhpur: "JDH", rajkot: "RAJ",
  noida: "DEL", gurugram: "DEL", "navi mumbai": "BOM", thane: "BOM", dubai: "DXB", singapore: "SIN", bangkok: "BKK", london: "LHR", "abu dhabi": "AUH", doha: "DOH", muscat: "MCT", riyadh: "RUH", jeddah: "JED",
  kathmandu: "KTM", colombo: "CMB", dhaka: "DAC", "kuala lumpur": "KUL", "hong kong": "HKG", tokyo: "NRT", sydney: "SYD", melbourne: "MEL", paris: "CDG",
  frankfurt: "FRA", amsterdam: "AMS", "new york": "JFK", newark: "EWR", "san francisco": "SFO", chicago: "ORD", toronto: "YYZ", bali: "DPS", phuket: "HKT", maldives: "MLE", male: "MLE"};
const city = p => { if (!p) return ""; const c = IN.cityName ? IN.cityName(p) : p; return (c || p).split(",")[0].trim(); };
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
  const a = forNeed(need)[0]; if (!a) return null;
  const date = tripDate(q), ag = agent(a); log(`asking ${a.name}…`); await ag.open();
  if (need === "flight") {
    const o = IATA[key(cityOf(from))], d = IATA[key(cityOf(to))];
    if (!o || !d) return {by: a.name, text: `${a.name} needs an airport - which airport for ${!o ? city(from) : city(to)}?`, items: []};
    const r = await ag.call("search_flights", {origin: o, destination: d, departure_date: date, sort_by: "cheapest"});
    const list = [...(r.flights || []), ...(r.moreFlights || [])], seen = new Set(), items = [];
    for (const x of list.sort((p, q) => p.price - q.price)) { const k = x.flightNumber; if (seen.has(k)) continue; seen.add(k);
      items.push({text: `${x.airline} ${x.flightNumber} · ${x.departTime}→${x.arriveTime} · ${x.duration}${x.stops ? ` · ${x.stops} stop` : " · non-stop"}`, price: rupee(x.price),
        act: {label: "Book", url: x.bookingUrl}}); if (items.length >= 6) break; }
    const fastest = list.reduce((b, x) => !b || x.durationMinutes < b.durationMinutes ? x : b, null);
    const _st = {checked: list.length};
    return {stats: _st, by: a.name, title: `Flights ${city(from)} → ${city(to)}, ${nice(date)} - cheapest first (live from ${a.name})${f.from ? "" : opts.homeNote || ""}`, items,
      note: fastest ? `Fastest: ${fastest.airline} ${fastest.flightNumber}, ${fastest.duration}, ${rupee(fastest.price)}. Tap Book to finish seat and payment on ${a.name}.` : ""};
  }
  if (need === "bus") {
    const r = await ag.call("search_buses", {source: cityOf(from), destination: cityOf(to), date, sort_by: "recommended"});
    if (r.needsDisambiguation) return {by: a.name, text: `${a.name} wasn't sure which ${city(from)} or ${city(to)} - try the full city name.`, items: []};
    const all = [...(r.buses || []), ...(r.moreBuses || [])];
    const night = /\b(raat|night|overnight)\b/i.test(q), morning = /\b(subah|morning)\b/i.test(q);
    const pick = all.filter(x => { const h = parseInt(x.departTime); return night ? (h >= 18 || h < 2) : morning ? (h >= 5 && h < 12) : true; });
    const items = (pick.length ? pick : all).slice(0, 6).map(x => ({text: `${x.operator} · ${x.busType} · ${x.departTime}→${x.arriveTime} · ${x.duration}${x.rating ? ` · ★${x.rating}` : ""}${x.seatsLeft ? ` · ${x.seatsLeft} seats left` : ""}`,
      price: rupee(x.price), act: {label: "Pick seat", url: x.bookingUrl}}));
    const cheap = all.reduce((b, x) => !b || x.price < b.price ? x : b, null);
    return {stats: {checked: r.totalBeforeFilter || all.length}, by: a.name, title: `Buses ${city(from)} → ${city(to)}, ${nice(date)}${night ? " (night)" : ""}${f.from ? "" : opts.homeNote || ""} - ${all.length ? (r.totalBeforeFilter || all.length) + " found" : "none found"} (live from ${a.name})`, items,
      note: cheap ? `Cheapest: ${cheap.operator} at ${rupee(cheap.price)}. Tap to pick your seat and pay on ${a.name}.` : ""};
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

export const handles = f => (["bus", "flight", "train"].includes(f.need) && !!(f.to || f.place)) || ["food", "shopping"].includes(f.need);
const byId = id => forNeed(id === "indiarestros" ? "dishes" : id === "yaanmitra" ? "train" : "shopping").find(a => a.id === id);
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
  const items = (tr?.options || []).filter(x => !left(x)).slice(0, 6).map(x => ({text: `${x.title} · ${hm(x.depart)}→${hm(x.arrive)} · ${dur(x.durationMin)}${x.priceNote ? " · " + x.priceNote : ""}`, price: rupee(x.price),
    act: {label: "Book", url: x.bookingLinks?.[0]?.url || x.source?.url}}));
  return {by: "Yaanmitra", title: `Trains ${cityOf(from)} → ${cityOf(to)}, ${nice(date)}${tr ? ` - ${tr.count} found` : " - none found"} (seat status live${r.data === "snapshot" ? ", checked recently" : ""})${f.from ? "" : o.homeNote || ""}`, items,
    note: `${rolled ? "Today's trains have left, so these are tomorrow's. " : ""}WL = waitlist, AVL = seats available. Other ways: ${other.join(", ")}.`, stats: {checked: tr?.count || 0}};
}

// dishes on menus near you (no login): real menu prices, veg marks
async function dishes(f, q, opts) {
  const ag = agent(byId("indiarestros")); (opts.log || (() => {}))("asking IndiaRestros…"); await ag.open();
  const want = (f.item || "").replace(/\b(veg|jain|food|khana|near|order)\b/gi, "").trim() || "thali";
  const cityWords = new RegExp("\\b(" + Object.values(IN.CITY_ALIASES).flat().join("|") + ")\\b", "gi");
  const rawPlace = (f.place || opts.memory?.profile?.home || "").split(",")[0].trim(), stripped = rawPlace.replace(cityWords, "").trim();
  const place = stripped || rawPlace, c = place ? key(place) : (opts.memory?.profile?.city || "mumbai");
  const isCity = !!(IN.CITY_ALIASES || {})[c], veg = /\b(veg|jain)\b/i.test(f.item + " " + q) && !/non.?veg/i.test(q);
  const args = {q: want, limit: 12, ...(veg ? {veg: true} : {})};
  if (isCity) args.city = c; else if (place) { args.locality = place; args.city = cityOf(place).toLowerCase(); }
  let r = await ag.call("search_dishes", args);
  if (!(r.results || []).length && args.locality) { delete args.locality; r = await ag.call("search_dishes", args); }
  const seen = {}, items = [];
  for (const d of r.results || []) { if ((seen[d.rid] = (seen[d.rid] || 0) + 1) > 2) continue;
    items.push({text: `${d.name} · ${d.r_name}, ${d.locality}`, price: rupee(d.price), veg: d.veg, act: {label: "Order", url: `https://www.swiggy.com/search?query=${encodeURIComponent(d.r_name)}`, menu: d.restaurant_url}}); if (items.length >= 6) break; }
  return {stats: {checked: (r.results || []).length}, by: "IndiaRestros", title: `${want} near ${place ? city(place) : "you"} - real menu prices (IndiaRestros)`, items,
    note: items.length ? "Prices are from the restaurants' own menus. Order opens that restaurant on Swiggy, where you pay." : ""};
}

// shopping: live prices across Amazon, Flipkart, Croma and more
async function shop(f, q, opts) {
  const ag = agent(byId("cheapest")); (opts.log || (() => {}))("checking prices…"); await ag.open();
  const want = (f.item || q).replace(/\b(buy|kharidna|kharid|price|sasta|cheapest|best|online)\b/gi, "").trim();
  const max = (q.match(/(?:under|below|upto|up to|ke andar|tak)\s*₹?\s*(\d+)\s*(k|000)?/i) || []);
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
  const items = good.sort((a, b) => a.price - b.price).slice(0, 6).map(p => ({text: `${p.title} · ${p.store.replace(/\.(com|in)$/, "")}${p.discountPercent ? ` · ${p.discountPercent}% off MRP` : ""}${p.lowestPrice && p.lowestPrice < p.price ? ` · lowest seen ${rupee(p.lowestPrice)}` : ""}`, price: rupee(p.price), act: {label: "Buy", url: p.productUrl}}));
  return {stats: {checked: r.total || list.length, removed: list.length - good.length}, by: "CheapestInIndia", title: `${want} - live prices across Indian stores (CheapestInIndia)`, items, note: (over ? over + " " : "") + (r.total ? `Sorted by relevance from ${r.total} listings. Tap Buy to open the store with this product.` : "")};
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
  if (f.need === "food") {                                   // connected delivery apps first (cart in one tap); otherwise real menu prices nearby
    const d = await food(f, q, opts);
    if (d.items?.length) return d;
    const m = await dishes(f, q, opts).catch(() => null);
    return m?.items?.length ? {...m, needsConnect: d.needsConnect} : d;
  }
  return null;
}
