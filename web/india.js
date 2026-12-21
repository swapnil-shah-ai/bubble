// India knowledge for Bubble: places (cities + popular localities) and, per need, the apps Indians actually use.
// Links below were checked to open (HTTP 200) on 9 Dec 2026; sites that block checks get a Google search naming the app.

// Cities outside India: Bubble can fly there, but its local agents (food, cabs, stays) cover India only.
export const FOREIGN = new Set(["dubai", "abu dhabi", "doha", "muscat", "singapore", "bangkok", "phuket", "bali", "kuala lumpur", "hong kong", "tokyo", "london", "paris", "frankfurt", "amsterdam",
  "new york", "san francisco", "chicago", "toronto", "sydney", "melbourne", "kathmandu", "colombo", "dhaka", "maldives", "seattle", "boston", "los angeles", "dallas", "austin", "berlin", "zurich", "riyadh", "jeddah"]);
export const CITY_ALIASES = {
  ...Object.fromEntries([...FOREIGN].map(c => [c, c === "new york" ? ["new york", "nyc", "new york city"] : c === "san francisco" ? ["san francisco", "sf", "bay area"] : c === "los angeles" ? ["los angeles"] : [c]])),
  hubli: ["hubli", "hubballi"], belgaum: ["belgaum", "belagavi"], kolhapur: ["kolhapur"], solapur: ["solapur"], jalgaon: ["jalgaon"], jamnagar: ["jamnagar"], bhavnagar: ["bhavnagar"], gwalior: ["gwalior"], jabalpur: ["jabalpur"], prayagraj: ["prayagraj", "allahabad"], gorakhpur: ["gorakhpur"], meerut: ["meerut"], ludhiana: ["ludhiana"], jalandhar: ["jalandhar"], jammu: ["jammu"], srinagar: ["srinagar"], siliguri: ["siliguri"], darjeeling: ["darjeeling"], gangtok: ["gangtok"], shillong: ["shillong"], imphal: ["imphal"], puducherry: ["puducherry", "pondicherry", "pondy"], tirupati: ["tirupati"], warangal: ["warangal"], guntur: ["guntur"], nellore: ["nellore"], kakinada: ["kakinada"], rajahmundry: ["rajahmundry"], kota: ["kota"], ajmer: ["ajmer"], bikaner: ["bikaner"], jaisalmer: ["jaisalmer"], haridwar: ["haridwar"], nainital: ["nainital"], mussoorie: ["mussoorie"], ooty: ["ooty"], munnar: ["munnar"], alleppey: ["alleppey", "alappuzha"], kozhikode: ["kozhikode", "calicut"], kannur: ["kannur"], thrissur: ["thrissur"], salem: ["salem"], tiruppur: ["tiruppur"], vellore: ["vellore"], erode: ["erode"], hampi: ["hampi"], coorg: ["coorg", "madikeri", "kodagu"], gokarna: ["gokarna"], karwar: ["karwar"], haliyal: ["haliyal"], dharwad: ["dharwad"], bhuj: ["bhuj"], anand: ["anand"], nadiad: ["nadiad"], gandhinagar: ["gandhinagar"], valsad: ["valsad"], vapi: ["vapi"], navsari: ["navsari"], bharuch: ["bharuch"], mehsana: ["mehsana"], palanpur: ["palanpur"], junagadh: ["junagadh"], dwarka: ["dwarka"], somnath: ["somnath"], diu: ["diu"], daman: ["daman"], silvassa: ["silvassa"], lonavala: ["lonavala"], mahabaleshwar: ["mahabaleshwar"], alibaug: ["alibaug"], ratnagiri: ["ratnagiri"], satara: ["satara"], sangli: ["sangli"], latur: ["latur"], nanded: ["nanded"], akola: ["akola"], amravati: ["amravati"], ahmednagar: ["ahmednagar"], shirdi: ["shirdi"], pandharpur: ["pandharpur"], ujjain: ["ujjain"], sagar: ["sagar"], rewa: ["rewa"], bilaspur: ["bilaspur"], durg: ["durg"], cuttack: ["cuttack"], puri: ["puri"], rourkela: ["rourkela"], jamshedpur: ["jamshedpur"], dhanbad: ["dhanbad"], bokaro: ["bokaro"], gaya: ["gaya"], muzaffarpur: ["muzaffarpur"], darbhanga: ["darbhanga"], bareilly: ["bareilly"], aligarh: ["aligarh"], mathura: ["mathura"], vrindavan: ["vrindavan"], ayodhya: ["ayodhya"], jhansi: ["jhansi"], kurnool: ["kurnool"], anantapur: ["anantapur"], kodaikanal: ["kodaikanal"], chikmagalur: ["chikmagalur"], shimoga: ["shimoga"], davangere: ["davangere"], bellary: ["bellary"], gulbarga: ["gulbarga"], bidar: ["bidar"], bijapur: ["bijapur"], raichur: ["raichur"], hospet: ["hospet"],
  mumbai: ["mumbai","bombay","bom"], delhi: ["delhi","dilli","new delhi","ncr"], bengaluru: ["bengaluru","bangalore","blr","banglore"],
  hyderabad: ["hyderabad","hyd","secunderabad"], chennai: ["chennai","madras"], kolkata: ["kolkata","calcutta","kol"],
  pune: ["pune","poona"], ahmedabad: ["ahmedabad","amdavad"], gurugram: ["gurugram","gurgaon","ggn"], noida: ["noida","greater noida"],
  jaipur: ["jaipur"], lucknow: ["lucknow"], chandigarh: ["chandigarh","mohali","panchkula"], indore: ["indore"], bhopal: ["bhopal"],
  kochi: ["kochi","cochin","ernakulam"], coimbatore: ["coimbatore"], surat: ["surat"], vadodara: ["vadodara","baroda"], nagpur: ["nagpur"],
  goa: ["goa","panaji","panjim"], thane: ["thane"], navimumbai: ["navi mumbai"], ghaziabad: ["ghaziabad"], faridabad: ["faridabad"],
  patna: ["patna"], bhubaneswar: ["bhubaneswar"], visakhapatnam: ["visakhapatnam","vizag"], mysuru: ["mysuru","mysore"],
  mangaluru: ["mangaluru","mangalore"], dehradun: ["dehradun"], amritsar: ["amritsar"], varanasi: ["varanasi","banaras"],
  guwahati: ["guwahati"], ranchi: ["ranchi"], raipur: ["raipur"], nashik: ["nashik"], aurangabad: ["aurangabad"], rajkot: ["rajkot"],
  udaipur: ["udaipur"], jodhpur: ["jodhpur"], agra: ["agra"], kanpur: ["kanpur"], madurai: ["madurai"], trichy: ["trichy","tiruchirappalli"],
  thiruvananthapuram: ["thiruvananthapuram","trivandrum"], vijayawada: ["vijayawada"], shimla: ["shimla"], manali: ["manali"], rishikesh: ["rishikesh"],
};
const DISPLAY = {bengaluru: "Bengaluru", gurugram: "Gurugram", navimumbai: "Navi Mumbai"};
export const cityName = c => DISPLAY[c] || c.split(" ").map(w => w[0].toUpperCase() + w.slice(1)).join(" ");

// Popular localities -> city (so "malad", "koramangala", "hitech city" carry their city)
const LOC = {
  mumbai: "malad goregaon andheri bandra borivali kandivali powai juhu dadar worli colaba lower parel parel kurla ghatkopar chembur vile parle santacruz khar mulund bhandup vikhroli matunga sion wadala byculla mahim lokhandwala versova jogeshwari dahisar churchgate fort marine lines bkc",
  delhi: "connaught place cp karol bagh lajpat nagar saket hauz khas dwarka rohini pitampura janakpuri rajouri garden vasant kunj greater kailash gk defence colony chandni chowk laxmi nagar mayur vihar south extension nehru place okhla",
  bengaluru: "koramangala indiranagar whitefield hsr layout hsr jayanagar jp nagar btm layout btm marathahalli electronic city hebbal yelahanka malleshwaram rajajinagar bellandur sarjapur mg road brigade road banashankari basavanagudi",
  hyderabad: "hitech city gachibowli madhapur kondapur banjara hills jubilee hills kukatpally ameerpet begumpet secunderabad miyapur kphb manikonda",
  chennai: "t nagar adyar velachery anna nagar mylapore guindy tambaram omr porur nungambakkam besant nagar",
  pune: "kothrud hinjewadi baner aundh viman nagar koregaon park kharadi wakad hadapsar shivajinagar camp magarpatta",
  kolkata: "salt lake park street new town ballygunge howrah dum dum behala garia",
  gurugram: "cyber city golf course road sohna road dlf phase mg road gurgaon sector",
  ahmedabad: "satellite navrangpura bopal prahlad nagar vastrapur maninagar sg highway thaltej",
  noida: "noida sector",
};
export const LOCALITIES = {};
for (const [city, s] of Object.entries(LOC)) {
  // multi-word localities first
  const multi = s.match(/\b(connaught place|karol bagh|lajpat nagar|hauz khas|rajouri garden|vasant kunj|greater kailash|defence colony|chandni chowk|laxmi nagar|mayur vihar|south extension|nehru place|vile parle|lower parel|marine lines|hsr layout|jp nagar|btm layout|electronic city|mg road|brigade road|hitech city|banjara hills|jubilee hills|t nagar|anna nagar|besant nagar|viman nagar|koregaon park|salt lake|park street|new town|dum dum|cyber city|golf course road|sohna road|dlf phase|prahlad nagar|sg highway|noida sector|gurgaon sector)\b/g) || [];
  multi.forEach(m => LOCALITIES[m] = city);
  s.replace(/\b(connaught place|karol bagh|lajpat nagar|hauz khas|rajouri garden|vasant kunj|greater kailash|defence colony|chandni chowk|laxmi nagar|mayur vihar|south extension|nehru place|vile parle|lower parel|marine lines|hsr layout|jp nagar|btm layout|electronic city|mg road|brigade road|hitech city|banjara hills|jubilee hills|t nagar|anna nagar|besant nagar|viman nagar|koregaon park|salt lake|park street|new town|dum dum|cyber city|golf course road|sohna road|dlf phase|prahlad nagar|sg highway|noida sector|gurgaon sector)\b/g, "")
    .split(/\s+/).filter(Boolean).forEach(w => { if (!LOCALITIES[w]) LOCALITIES[w] = city; });
}

// Find place mentions: returns {city, locality, from, to}
export function findPlaces(q) {
  const t = " " + q.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, " ").replace(/\s+/g, " ") + " ";
  const hits = [];
  for (const [city, al] of Object.entries(CITY_ALIASES)) for (const a of al) { const i = t.indexOf(" " + a + " "); if (i >= 0) hits.push({i, city, name: a, kind: "city"}); }
  for (const [loc, city] of Object.entries(LOCALITIES)) { const i = t.indexOf(" " + loc + " "); if (i >= 0 && !hits.some(h => h.name === loc)) hits.push({i, city, name: loc, kind: "locality"}); }
  hits.sort((a, b) => a.i - b.i);
  const uniq = []; for (const h of hits) if (!uniq.some(u => u.i <= h.i && h.i < u.i + u.name.length + 1)) uniq.push(h);
  const res = {places: uniq};
  const loc = uniq.find(h => h.kind === "locality"); if (loc) res.locality = loc.name;
  if (uniq.length) res.city = (loc || uniq[0]).city;
  // "X se Y", "from X to Y", "X to Y"
  if (uniq.length >= 2) { res.from = uniq[0]; res.to = uniq[1];
    const pre1 = t.slice(Math.max(0, uniq[1].i - 6), uniq[1].i + 1), pre0 = t.slice(Math.max(0, uniq[0].i - 4), uniq[0].i + 1);
    if (/ (from|frm) $/.test(pre1) && !/ from $/.test(pre0) || new RegExp(" " + uniq[1].name + " (se|thi|hun|hoon|sein) ").test(t) && !new RegExp(" " + uniq[0].name + " (se|thi) ").test(t)) { res.from = uniq[1]; res.to = uniq[0]; } }   // "to goa from hubli", "goa, hubli se"
  if (uniq.length === 1) { const h = uniq[0]; const pre = t.slice(Math.max(0, h.i - 6), h.i + 1);
    if (/ (to|for|till|tak) $/.test(pre) || new RegExp(" " + h.name + " (jaana|jana|jaane|trip|ke liye) ").test(t)) res.to = h; }
  const ap = t.indexOf(" airport ");
  if (ap >= 0 && uniq.length) { const c = res.city; const before = uniq.filter(h => h.i < ap);
    if (before.length) { res.from = before[0]; res.to = {name: `${cityName(c)} airport`, city: c, kind: "airport"}; } }
  return res;
}

// Needs -> words people type -> apps they'd use. {q} = what to search, {city}, {from}, {to}, {near} = "biryani near Malad Mumbai"
const S = s => encodeURIComponent(s);
const G = (app, extra = "") => ({name: app, url: p => `https://www.google.com/search?q=${S(`${app} ${p.q}${p.near ? " " + p.near : ""} ${extra}`.trim())}`});
export const NEEDS = {
  food: {words: "food table tables reservation reserve dine lunch dinner breakfast nashta nasta khana khaana bhook hungry biryani pizza burger momos dosa idli thali paneer chicken mutton noodles chinese pav bhaji vada pav shawarma rolls kebab dessert ice cream icecream chai coffee restaurant restaurants cafe dhaba order eat tiffin indian chaat sandwich sushi cheesecake brownie brownies waffle waffles donut donuts doughnut cupcake tiramisu gelato kulfi falafel pasta salad steak tacos dimsum dimsums ramen bao croissant bagel smoothie shake shakes milkshake juice lassi kulcha paratha poha upma misal dabeli bhel panipuri golgappa samosa kachori jalebi rasgulla gulab jamun mithai sweets halwa barbeque bbq seafood fish prawns thai mexican italian continental dal makhani butter naan frankie wrap wraps fries",
    say: "food", apps: [
      {name: "Swiggy", url: p => `https://www.swiggy.com/search?query=${S(p.q)}`},
      {name: "Zomato", url: p => `https://www.zomato.com/${p.citySlug || "mumbai"}/delivery?q=${S(p.q)}`},
      {name: "Google Maps", url: p => `https://www.google.com/maps/search/${S(p.q + (p.near ? " near " + p.near : ""))}`}]},
  cake: {words: "cake cakes pastry pastries bakery birthday anniversary flowers bouquet gift gifts",
    say: "cake/gift", apps: [
      {name: "Swiggy", url: p => `https://www.swiggy.com/search?query=${S(p.q)}`},
      {name: "FNP", url: p => `https://www.fnp.com/search?q=${S(p.q)}`},
      {name: "Google Maps", url: p => `https://www.google.com/maps/search/${S(p.q + (p.near ? " near " + p.near : ""))}`}]},
  grocery: {words: "grocery groceries kirana sabzi sabji vegetables veggies fruits milk doodh bread eggs anda atta rice chawal dal oil maggi ration",
    say: "groceries", apps: [
      {name: "Zepto", url: p => `https://www.zeptonow.com/search?query=${S(p.q)}`},
      {name: "Instamart", url: p => `https://www.swiggy.com/instamart/search?query=${S(p.q)}`},
      {name: "BigBasket", url: p => `https://www.bigbasket.com/ps/?q=${S(p.q)}`},
      G("Blinkit")]},
  medicine: {words: "medicine medicines dawai dawa tablet tablets syrup pharmacy chemist dolo crocin paracetamol vicks benadryl cough fever goli band aid bandaid ors",
    say: "medicine", apps: [
      {name: "Tata 1mg", url: p => `https://www.1mg.com/search/all?name=${S(p.q)}`},
      {name: "PharmEasy", url: p => `https://pharmeasy.in/search/all?name=${S(p.q)}`}]},
  cab: {words: "cab cabs taxi auto rickshaw ride drop pickup uber ola rapido airport",
    say: "a ride", apps: [
      {name: "Uber", url: p => "https://m.uber.com/ul/?action=setPickup&" + (p.from ? "pickup[formatted_address]=" + S(p.fromName) : "pickup=my_location") + (p.to ? "&dropoff[formatted_address]=" + S(p.toName) : "")},
      G("Ola"), G("Rapido")]},
  bus: {words: "bus buses volvo sleeper",
    say: "bus tickets", apps: [G("redBus"), G("AbhiBus")]},
  train: {words: "train trains railway rail irctc tatkal ticket pnr",
    say: "train tickets", apps: [G("IRCTC"), G("ConfirmTkt"), G("ixigo trains")]},
  flight: {words: "flight flights fly plane airline airfare",
    say: "flights", apps: [{name: "Google Flights", url: p => `https://www.google.com/travel/flights?q=${S("Flights " + (p.fromName ? "from " + p.fromName + " " : "") + (p.toName ? "to " + p.toName : p.q))}`}, G("MakeMyTrip flights")]},
  hotel: {words: "hotel hotels stay room rooms resort homestay hostel oyo",
    say: "a stay", apps: [G("MakeMyTrip hotels"), G("Booking.com"), {name: "Google Maps", url: p => `https://www.google.com/maps/search/${S("hotels " + (p.near || p.q))}`}]},
  shopping: {words: "buy price shoes shirt tshirt jeans kurta saree phone iphone samsung laptop earphones headphones watch tv fridge shopping power bank charger sale deal sneakers sneaker footwear sandals slippers chappal heels boots trainers dress top lehenga handbag bag backpack wallet sunglasses perfume jacket hoodie trousers",
    say: "shopping", apps: [
      {name: "Amazon", url: p => `https://www.amazon.in/s?k=${S(p.q)}`},
      {name: "Flipkart", url: p => `https://www.flipkart.com/search?q=${S(p.q)}`}, G("Myntra")]},
  movie: {words: "movie movies film films cinema show tickets pvr inox",
    say: "movie tickets", apps: [G("BookMyShow"), G("District movies")]},
  doctor: {words: "doctor dr clinic dentist dermatologist skin hospital appointment checkup",
    say: "a doctor", apps: [{name: "Practo", url: p => `https://www.practo.com/${p.citySlug || "mumbai"}/${/dent/i.test(p.q) ? "dentist" : /skin|derma/i.test(p.q) ? "dermatologist" : "general-physician"}`},
      {name: "Google Maps", url: p => `https://www.google.com/maps/search/${S(p.q + (p.near ? " near " + p.near : ""))}`}]},
  homeservice: {words: "plumber electrician carpenter cleaning cleaner maid salon haircut spa massage repair ac servicing pest control painting painter",
    say: "home services", apps: [{name: "Urban Company", url: p => `https://www.urbancompany.com/${p.citySlug || "mumbai"}`}, {name: "Google Maps", url: p => `https://www.google.com/maps/search/${S(p.q + (p.near ? " near " + p.near : ""))}`}]},
  usedcar: {words: "second hand used car cars bike scooty",
    say: "used vehicles", apps: [{name: "Cars24", url: p => `https://www.cars24.com/buy-used-car?city=${S(p.citySlug || "")}`}, G("OLX")]},
  rent: {words: "rent kiraye kiraya kiraaye flat pg room 1bhk 2bhk 3bhk bhk apartment house",
    say: "a place to rent", apps: [{name: "NoBroker", url: p => `https://www.nobroker.in/property/rent/${p.citySlug || "mumbai"}/${S(p.localityTitle || "")}`}, G("MagicBricks")]},
  property: {words: "resale rera builder builders developer possession launch",
    say: "a home to buy", apps: [{name: "Square Yards", url: p => `https://www.squareyards.com/sale/property-for-sale-in-${p.citySlug || "mumbai"}`}, G("99acres"), G("MagicBricks")]},
  finance: {words: "emi loan loans sip fd interest insurance calculator tax gst mutual fund ppf nps premium",
    say: "money maths", apps: [G("EMI calculator"), G("SIP calculator")]},
  status: {words: "landed status delayed delay arrival departure pnr",
    say: "live status", apps: [{name: "Google", url: p => `https://www.google.com/search?q=${S(p.q + " status")}`}]},
  sports: {words: "turf box cricket football badminton court gym sports club swimming pool",
    say: "sports venues", apps: [G("Playo"), {name: "Google Maps", url: p => `https://www.google.com/maps/search/${S(p.q + (p.near ? " near " + p.near : ""))}`}]},
};
const BRAND_NEED = {swiggy: "food", zomato: "food", eatsure: "food", dominos: "food", zepto: "grocery", blinkit: "grocery", instamart: "grocery", bigbasket: "grocery", jiomart: "grocery",
  uber: "cab", ola: "cab", rapido: "cab", namma: "cab", redbus: "bus", abhibus: "bus", irctc: "train", confirmtkt: "train", ixigo: "train", indigo: "flight", makemytrip: "flight", mmt: "flight",
  oyo: "hotel", bookmyshow: "movie", bms: "movie", pvr: "movie", inox: "movie", pharmeasy: "medicine", "1mg": "medicine", netmeds: "medicine", apollo: "medicine",
  amazon: "shopping", flipkart: "shopping", myntra: "shopping", meesho: "shopping", ajio: "shopping", nykaa: "shopping", practo: "doctor", urbanclap: "homeservice", urban: "homeservice",
  cars24: "usedcar", olx: "usedcar", nobroker: "rent", magicbricks: "rent", squareyards: "property", lodha: "property", godrej: "property", hiranandani: "property", oberoi: "property", prestige: "property", sobha: "property", dlf: "property", playo: "sports", fnp: "cake"};
const WORD2NEED = {...BRAND_NEED};
for (const [k, v] of Object.entries(NEEDS)) for (const w of v.words.split(" ")) if (!WORD2NEED[w]) WORD2NEED[w] = k;
export const NEED_WORDS = Object.keys(WORD2NEED);
export const needVocab = need => new Set([...(NEEDS[need]?.words.split(" ") || []), ...Object.entries(BRAND_NEED).filter(([, v]) => v === need).map(([k]) => k)]);

// Spelling tolerance: buryani -> biryani, piza -> pizza, resturant -> restaurant
function lev(a, b) { if (Math.abs(a.length - b.length) > 2) return 9; const d = Array.from({length: a.length + 1}, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : 1));
  return d[a.length][b.length]; }
const KEEP = new Set("andar ander andr under upar neeche niche bahar wala wali wale liye chahiye chaiye karna karo milega milegi kitna kitne sasta saste".split(" ").concat("electricity bill bills recharge payment pay india pakistan nepal bhutan bangladesh china lanka dubai usa america london europe singapore thailand".split(" ")));   // Hinglish connecting words: never "fix" them into items (andar is not anda)
export function fixWord(w) {
  if (WORD2NEED[w] || w.length < 4 || KEEP.has(w)) return w;
  let best = null, bd = 9;
  for (const c of NEED_WORDS) { if (c.length < 4) continue; const d = lev(w, c); if (d < bd) { bd = d; best = c; } }
  return best && best[0] === w[0] && w.length >= 5 && bd <= (w.length >= 8 ? 2 : 1) ? best : w;
}

// What does the person need? Returns {need, item} where item is the thing to search ("biryani", "birthday cake")
const UNITS = /^(inch|inches|in|gb|tb|mb|mah|w|watt|hp|kg|g|l|ltr|litre|ml|cc|mp|hz|k|tk|mm|cm|m)$/;
const FOODW = () => new Set(NEEDS.food.words.split(" "));
export function findNeed(q) {
  q = String(q).replace(/\b(?:but|by|and)?\s*not\s+(?:too\s+|very\s+|so\s+)?(?:pricy|pricey|expensive|costly|mehenga)\b/gi, " budget ");   // "not pricy" is a wish for value, not part of the product
  const toks = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).map(fixWord);
  const places = new Set(Object.keys(LOCALITIES).concat(...Object.values(CITY_ALIASES)).flatMap(x => x.split(" ")));
  let need = null, hitWord = null;
  // specific things beat generic ones ("biryani" beats "lunch", "cake" beats "birthday")
  const priority = ["cake","medicine","grocery","flight","train","bus","hotel","movie","doctor","homeservice","usedcar","property","rent","sports","cab","shopping","food"];
  const found = toks.map(t => WORD2NEED[t]).filter(Boolean);
  const brandHit = toks.find(t => BRAND_NEED[t]);
  const GENERIC_NEED = new Set("food lunch dinner breakfast order eat hungry bhook khana restaurant restaurants nashta nasta birthday club ticket tickets price buy deal sale delivery service".split(" "));
  const AMBIG = new Set(["ac", "service", "near", "home", "auto", "show", "court", "club", "used", "second", "hand", "room", "stay", "ride", "drop", "pickup", "deal", "sale", "watch", "phone", "tv", "status", "running", "live", "class"]);
  const joined = " " + toks.join(" ") + " ";
  const PHRASE = {"ac service": "homeservice", "ac repair": "homeservice", "ac servicing": "homeservice", "car wash": "homeservice", "bike wash": "homeservice", "south indian": "food", "north indian": "food",
    "for sale": "property", "flat for sale": "property", "flats for sale": "property", "buy flat": "property", "buy a flat": "property", "buy house": "property", "buy a house": "property", "buy home": "property", "flat kharidna": "property", "ghar kharidna": "property",
    "new project": "property", "new projects": "property", "new launch": "property", "under construction": "property", "underconstruction": "property", "ready to move": "property", "stamp duty": "property", "registration charges": "property", "possession date": "property",
    "home loan": "finance", "car loan": "finance", "personal loan": "finance", "bike taxi": "cab", "flight status": "status", "train status": "status",
    "jana hai": "bus", "jaana hai": "bus", "jana he": "bus", "jaana he": "bus", "trip to": "bus", "travel to": "bus", "going to": "bus", "jaunga": "bus", "jaungi": "bus", "jaana": "bus", "jana": "bus"};
  const TRAVELP = /^(jana hai|jaana hai|jana he|jaana he|trip to|travel to|going to|jaunga|jaungi|jaana|jana)$/;
  const phraseHit = Object.keys(PHRASE).find(p => joined.includes(" " + p + " ") && !(TRAVELP.test(p) && toks.some(t => WORD2NEED[t] && !GENERIC_NEED.has(t) && !AMBIG.has(t))));
  const strongWords = toks.filter(t => WORD2NEED[t] && !GENERIC_NEED.has(t) && !AMBIG.has(t) && t.length >= 2);
  const strongNeeds = new Set(strongWords.map(t => WORD2NEED[t]));
  const buyHit = toks.some(t => /^(buy|kharid|kharidna|kharidni|kharido)$/.test(t));
  var strongWord = strongNeeds.size === 1 ? strongWords[0] : null;
  const statusHit = toks.find(t => /^(landed|delayed|delay|status|pnr|arrived|departed)$/.test(t));
  if (phraseHit) need = PHRASE[phraseHit];
  else if (statusHit) need = "status";
  else if (buyHit && !brandHit) need = "shopping";
  else if (brandHit) need = BRAND_NEED[brandHit];
  else { const strong = toks.find(t => WORD2NEED[t] && !GENERIC_NEED.has(t)); need = strong ? WORD2NEED[strong] : null;
    if (!need) for (const p of priority) if (found.includes(p)) { need = p; break; } }
  if (!need) return null;
  const generic = new Set("food lunch dinner breakfast order eat need want hungry bhook khana restaurant restaurants nashta nasta".split(" "));
  const STOP = new Set("kaise kese milega milegi milta kab kahan kidhar lagi lag lagti kuch kucch koi wala wali wale khatam ho gayi gaya gaye hoga hua hui kam karwana karna karni bhejna bhejo achi acha achha best good nice min mins minute minutes east west north south this next weekend week s mom mummy papa bhai log logo pe par pr aur jan feb mar apr may jun jul aug sep oct nov dec i me my mujhe mere liye for the a an in at near to from se ka ki ke ko mein me hai he kya do de karo kar and or is it need want chahiye batao dikhao please pls plz today aaj aj kal tomorrow tonight raat subah shaam abhi now anytime asap jaldi under below within budget rs inr lakh k ghar home deliver delivery order book get find options option some good best acha accha nearby around".split(" "));
  const HI = {goli: "tablets", goliyan: "tablets", kharab: "repair", kharaab: "repair", toota: "repair", tuta: "repair", doodh: "milk", dudh: "milk", anda: "eggs", ande: "eggs", sabzi: "vegetables", sabji: "vegetables", chawal: "rice", aloo: "potato", pyaz: "onion", tamatar: "tomato", dawai: "medicine", dawa: "medicine", chai: "chai"};
  const META = new Set("price prices rate cost buy sale deal deals cheap cheapest sasta sasti kitna kitne ka ki options book booking ticket tickets need".split(" "));
  const APPN = new Set(["zepto","blinkit","instamart","swiggy","zomato","uber","ola","rapido","amazon","flipkart","myntra","bigbasket","redbus","irctc","pvr","inox"]);
  const out = []; let inNear = false; const landmark = [];
  toks.forEach((t, i) => {
    if (/^(near|paas|opposite|behind|beside|nearby)$/.test(t)) { inNear = true; return; }
    if (inNear) { if (WORD2NEED[t] && !generic.has(t) && WORD2NEED[t] === need) inNear = false; else { if (!STOP.has(t)) landmark.push(t); return; } }
    if (STOP.has(t) || KEEP.has(t) || places.has(t) || generic.has(t) || META.has(t) || APPN.has(t)) return;
    if (/^\d+$/.test(t)) { if ((out.length && i > 0 && !STOP.has(toks[i - 1]) && !places.has(toks[i - 1])) || UNITS.test(toks[i + 1] || "")) out.push(t); return; }   // "iphone 16", "dolo 650", "27 inch"
    if (t === "birthday" && need !== "cake") return;
    out.push(HI[t] || t);
  });
  let item = out.slice(0, 4).join(" ");
  if (need === "cake" && /birthday/.test(toks.join(" ")) && !/birthday/.test(item)) item = "birthday " + (item || "cake");
  if (!item) item = NEEDS[need].say;
  const named = toks.find(t => APPN.has(t));
  const TRAVEL = new Set(["bus", "train", "flight", "cab"]);
  if (TRAVEL.has(need)) item = out.filter(w => !WORD2NEED[w] || !["bus","train","flight","cab"].includes(WORD2NEED[w]) || /sleeper|volvo|tatkal|ac/.test(w)).join(" ");
  if (need === "shopping" && toks.some(t => places.has(t)) && item.trim().split(/\s+/).some(w => FOODW().has(w))) need = "food";   // "buy cheesecake in ahmedabad" is food in a place, not a product
  return {need, strong: !!phraseHit || !!statusHit || (buyHit && !brandHit) || (!!(strongWord || brandHit) && (WORD2NEED[strongWord] === need || !!brandHit)), item: item.trim(), fixed: toks.join(" "), named, landmark: landmark.filter(w => !places.has(w)).join(" ")};
}

// A clear, honest answer that still gets the person to the last tap.
export function fallbackAnswer(need, item, places, reason, named, landmark = "") {
  const n = NEEDS[need]; if (!n) return null;
  const tn = x => x ? (x.kind === "airport" ? x.name : x.kind === "city" ? cityName(x.city) : titleCase(x.name)) : "";
  if (["bus", "train", "flight", "cab"].includes(need) && (places.from || places.to)) {
    item = `${places.from ? tn(places.from) + " " : ""}to ${tn(places.to || places.from)}${item ? " " + item : ""}`.trim();
    if (!places.from) item = item.replace(/^to /, "to ");
  }
  const citySlug = places.city || "";
  let near = places.locality ? `${titleCase(places.locality)} ${cityName(places.city)}` : places.city ? cityName(places.city) : "";
  if (landmark) near = `${titleCase(landmark)}${near ? ", " + near : ""}`;
  if (["bus", "train", "flight"].includes(need) || (need === "cab" && (places.from || places.to))) near = "";
  const p = {q: item, near, citySlug, localityTitle: places.locality ? titleCase(places.locality) : "",
             from: places.from, to: places.to, fromName: places.from ? titleCase(places.from.name) : "", toName: places.to ? titleCase(places.to.name) : ""};
  let apps = n.apps;
  if (named) { const hit = Object.values(NEEDS).flatMap(x => x.apps).find(a => a.name.toLowerCase().startsWith(named));
    apps = hit ? [hit, ...apps.filter(a => a.name !== hit.name)] : [G(titleCase(named)), ...apps]; }
  const links = apps.map(a => ({name: a.name, url: a.url(p)}));
  const real = links.filter(l => !/^Google/.test(l.name)).slice(0, 2).map(l => l.name.replace(/ (hotels|flights|movies|trains)$/, ""));
  const head = reason || (real.length ? `${real.join(" and ")} ${real.length > 1 ? "don't" : "doesn't"} let Bubble ${VERB[need] || "do this"} for you yet.` : `No app lets Bubble ${VERB[need] || "do this"} for you yet.`);
  return {text: `${head} I've set it up for "${item}"${near ? ` near ${near}` : ""} - just tap:`, links};
}
const VERB = {food: "order", cake: "order", grocery: "order", medicine: "order", cab: "book", bus: "book", train: "book", flight: "book", hotel: "book", movie: "book", doctor: "book", homeservice: "book", sports: "book", shopping: "buy", usedcar: "search", rent: "search"};
// Words that describe the thing (for needs found by the model, not by a known word): "geyser kharab" -> "geyser repair"
export function contentWords(q, placeText = "") {
  const HI = {kharab: "repair", kharaab: "repair", toota: "repair", tuta: "repair", goli: "tablets", band: "not working"};
  const STOPW = new Set("i me my mujhe mere hai he ho gaya gayi gaye kya karo kar do de please pls yaar bhai koi kuch ka ki ke ko mein me se pe the a an to for in at near need want chahiye bhejo aaj kal abhi today now hai andar ander andr upar neeche niche bahar liye".split(" "));
  const pw = new Set((placeText || "").toLowerCase().split(/\s+/));
  const out = (q.toLowerCase().match(/[\p{L}\p{N}]+/gu) || []).filter(w => !STOPW.has(w) && !pw.has(w) && !LOCALITIES[w] && !Object.values(CITY_ALIASES).flat().includes(w)).map(w => HI[w] || w);
  return out.slice(0, 3).join(" ");
}
const titleCase = s => s.replace(/\b\w/g, c => c.toUpperCase());
