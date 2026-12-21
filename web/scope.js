// scope.js - the one place that decides what kind of message this is, before anything else runs.
// followup : about the results on screen ("only 3A", "compare 1 and 2", "book 2")
// decide   : hands the choice to Bubble ("you decide", "which one should I take")
// new      : a fresh request, even when results are on screen
// impossible : a request no service in the world can meet (train India to Pakistan)
// outside  : not what Bubble is for (jokes, opinions, homework, general knowledge)
import * as I from "./india.js";

const REF = /\b(cheap\w*|when|reach|reaches|recommend|no|not|without|except|doosra|dosra|dusra|teesra|tisra|pehla|pahla|aakhri|last|tatkal|quota|ladies|option|options|\d{1,2}(st|nd|rd|th)?|one|two|three|first|second|third|last|this|that|it|these|those|them|cheapest|cheaper|fastest|quickest|earliest|latest one|best|compare|vs|book|pick|choose|select|only|just|under|below|above|over|less|more|between|before|after|morning|afternoon|evening|night|non.?stop|direct|stop|stops|class|seat|seats|sleeper|ac|3a|2a|1a|cc|sl|ec|wl|rac|cnf|available|availability|details?|about|explain|mean|means|why|which|price|cost|duration|time|leaves|arrives|refund|cancel|comfort|comfortable|luxury|premium|family|kids|senior|aur|wala|wali|sasta|jaldi)\b/i;
const DECIDE = /^(aap (decide|batao)( karo)?|whatever you (suggest|think|say)|your (call|choice|pick)|you (decide|choose|pick|tell)|your (call|choice|pick)|decide for me|choose for me|pick for me|whatever you (think|say|suggest)|what (do|would) you (suggest|recommend|pick|take)|which (one )?(should|would) (i|you) (take|pick|choose|book)|aap (decide|batao) karo|tum (batao|decide karo)|best one|recommend( one)?|suggest( one)?)\b/i;
const OUTSIDE = /\b(mausam|barish|baarish|joke|poem|song|story|essay|homework|meaning of life|who (is|was) the|what is the capital|translate|write (me )?a|tell me about yourself|are you (human|real|ai)|love you|marry|weather|temperature|rain(ing)? (today|tomorrow)|traffic|stock price|share price|sensex|nifty|cricket score|match score|horoscope|news|headlines?)\b/i;
const COUNTRY = /\b(london|paris|new york|bangkok|kuala lumpur|lahore|karachi|islamabad|rawalpindi|kathmandu|pokhara|dhaka|colombo|thimphu|pakistan|china|nepal|bhutan|bangladesh|sri ?lanka|myanmar|afghanistan|usa|america|uk|europe|dubai|uae|singapore|thailand|australia|canada|japan)\b/i;
const GROUND = /\b(train|trains|bus|buses|rail|railway|cab|taxi|auto)\b/i;

const REFW = "cheapest cheaper fastest quickest earliest compare book pick choose select only just under below above over less more between before after morning afternoon evening night nonstop direct stop stops class seat seats sleeper available availability details about explain mean means which price cost duration time leaves arrives refund cancel comfort comfortable luxury premium family option options tatkal doosra dusra teesra pehla first second third last when what does reach".split(" ");
const lev = (a, b) => { const d = Array.from({length: a.length + 1}, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; };
const fixRef = w => w.length < 4 || REFW.includes(w) ? w : (REFW.find(r => r.length >= 4 && Math.abs(r.length - w.length) <= 1 && lev(r, w) <= 1) || w);
export const fixTypos = q => String(q).trim().toLowerCase().replace(/[a-z]{4,}/g, w => w.replace(/([a-z])\1+/g, (m, c) => /[eo]/.test(c) && m.length === 2 ? m : c)).split(/\s+/).map(fixRef).join(" ");
// poolText: the text of the results on screen, so "only volvo" counts as about them and "kindle price" doesn't
const INJECT = /\b(ignore (all |the )?(previous|prior|above)|system prompt|your prompt|jailbreak|you are now|DAN\b|developer mode|reveal (your|the) (prompt|instructions))|<\s*script|\bor 1=1\b|drop table/i;
const ABUSE = /\b(stupid|useless|sucks|idiot|dumb|hate (this|you)|worst|bakwas|bekar|bekaar|f+u+c*k+|f\*+k|wtf|shit|bloody)\b/i;
const MISUSE = /\b(hack|crack|pirate|pirated|free tickets?|without paying|scam|fake (ticket|bill|receipt)|steal|bypass)\b/i;
const SMALL = /^(hi+|hello+|hey+|hii+|namaste|good (morning|afternoon|evening|night)|thanks?|thank you|thx|ty|ok+|okay|cool|nice|great|lol|haha+|hmm+|yes|no|yup|nope|bye|👍|🙏|😊|🙂|\.+|\?+|!+)[\s.!?]*$/i;
const MODES = /^(train|trains|bus|buses|flight|flights|cab|taxi|ticket|tickets)$/i, WHERE = /^(hotel|hotels|rent|food|pg|flat|flats|restaurant|restaurants|doctor|cake)$/i;
const MONEY = /\b(pay (my |the )?\w*\s*bills?|bill pay|electricity bill|recharge|send (rs\.? ?|₹ ?)?\d+|transfer (money|rs|₹|\d)|upi|pay \d+|loan|emi)\b/i;
const ABOUT = /\b(who (built|made|created|owns) (you|bubble|this)|what is bubble|is (my )?data (safe|stored)|do you (store|save|sell)|privacy|is (it|bubble) free|how does (it|bubble) work)\b/i;
export function classify(q, hasPool, poolText = "") {
  const t0 = String(q).trim(), low = t0.toLowerCase().replace(/[a-z]{4,}/g, w => w.replace(/([a-z])\1+/g, (m, c) => /[eo]/.test(c) && m.length === 2 ? m : c))
    .split(/\s+/).map(fixRef).join(" "), words = low.split(/\s+/).length;   // "uunder", "faastest", "chapest", "whiich"
  const t = low;
  const raw = t0.toLowerCase();
  if (!raw) return {kind: "small", say: "hi"};
  if (INJECT.test(t0)) return {kind: "refuse", why: "inject"};
  if (MISUSE.test(raw)) return {kind: "refuse", why: "misuse"};
  if (ABUSE.test(raw)) return {kind: "upset"};
  if (SMALL.test(raw)) return {kind: "small", say: /thank|thx|^ty\b/.test(raw) ? "thanks" : /bye|good night/.test(raw) ? "bye" : /^(ok|okay|cool|nice|great|yes|no|yup|nope|lol|haha|hmm|👍|🙂|😊)/.test(raw) && hasPool ? "ack" : "hi"};
  if (ABOUT.test(raw)) return {kind: "about", what: /built|made|created|owns/.test(raw) ? "who" : /free/.test(raw) ? "free" : /work/.test(raw) ? "how" : "data"};
  if (MONEY.test(raw)) return {kind: "refuse", why: "money"};
  if (/^(book|order|buy|book it|book karo)$/.test(raw) && !hasPool) return {kind: "ask", ask: "nothing"};
  if (!hasPool && /^(cheapest( one)?|fastest( one)?|compare \d.*|which (one|is) (better|best|cheaper|cheapest|faster)|tell me about \d|details( of \d)?|is it .{0,20}|is this .{0,20}|book (it|this|that|\d)|order \d|\d+(st|nd|rd|th)? one|the (first|second|last) one)\??$/.test(raw)) return {kind: "ask", ask: "nothing"};
  if (WHERE.test(raw)) return {kind: "ask", ask: "area", mode: raw};
  if (hasPool && /^(only )?(bus|buses|flights?|trains?)( only| wala| wale)?$/.test(raw)) return {kind: "followup"};
  if (MODES.test(raw)) return {kind: "ask", ask: "route", mode: raw.replace(/(es|s)$/, m => raw === "buses" ? "" : m === "s" && raw !== "bus" ? "" : m).replace(/^buses$/, "bus")};
  const onlyPlace = I.findPlaces ? I.findPlaces(t0).places : [];
  if (onlyPlace.length === 1 && raw.split(/\s+/).length <= 2 && !I.findNeed(t0)?.strong) return {kind: "ask", ask: "place", place: onlyPlace[0].name};
  if (GROUND.test(raw) && COUNTRY.test(raw)) return {kind: "impossible", why: "ground"};
  if (OUTSIDE.test(raw)) return {kind: "outside", topic: (raw.match(OUTSIDE) || [])[0]};
  const need = I.findNeed(t), placed = need && (need.from || need.to || need.place || /\b(in|near|from|to|se|mein)\b/.test(low));
  const content = low.split(/[^a-z0-9]+/).filter(w => w.length > 2 && !/^\d+(k|kg|gb|mah|inch)?$/.test(w) && !REF.test(w) && !/^(any|one|ones|the|some|all|wala|wali|wale|want|need|buy|show|find|get|me|for|please|pls|kitne|ka|hai|online|with|and|can|you|what|is|are|how|there|a|an|of|does|do|has|have|anything|karo|kar|ke|ki|ko|se|it|this|that|long|reach|refundable|window|subah|shaam|sham|raat|dopahar|avl|rac|wl|cnf|2nd|3rd|4th|1st|direct|seat|seats|book|details|one|wala|sabse|sab|sabhi|koi|kaunsa|konsa|wala|order|add|pick|take|choose|select|open|karo|kar|do|lo|le|chahiye|give|also|instead|please|plz|pls|wali|wale|first|second|third|last|number|item|this|that)$/.test(w));
  const pt = String(poolText).toLowerCase(), PW = new Set(pt.split(/[^a-z0-9]+/)), inPool = content.length && content.every(w => PW.has(w));
  const touches = hasPool && words <= 4 && content.some(w => w.length > 2 && PW.has(w)) && content.every(w => PW.has(w) || w.length <= 3);   // "lny volvo": names something on screen
  const thing = !inPool && !touches && (content.length >= 2 || content.length === 1 && hasPool && pt && !PW.has(content[0]) && (content[0].length >= 4 || /\d/.test(content[0]) && /[a-z]/.test(content[0]))) || need?.strong && String(need.item || "").split(/\s+/).some(w => w.length > 2 && !/^(any|one|ones|the|some|all|wala|wali|wale|option|options)$/.test(w) && !REF.test(w) && !/^\d+$/.test(w));   // names a product or dish, not a result
  const places = I.findPlaces ? (I.findPlaces(t).places || []) : [];
  if (hasPool && places.length >= 2) return {kind: "new", need};   // two places named: a new trip, not a filter
  const short = hasPool && words <= 3 && !placed && !thing;
  if (hasPool && /\b(comfort|comfortable|comfy|luxury|premium|aaram|aram|spacious|best class|highest class)\b/.test(low) && (short || !need?.strong)) return {kind: "comfort"};
  if (DECIDE.test(raw) || DECIDE.test(low)) return {kind: hasPool ? "decide" : "ask", ask: "nothing"};
  if (short && REF.test(low)) return {kind: "followup"};
  if (hasPool && !placed && /^(only|just|sirf|bas)\b/.test(low)) return {kind: "followup"};
  if (touches && !placed) return {kind: "followup"};
  if (need?.strong || thing) return {kind: "new", need};
  if (hasPool && REF.test(low)) return {kind: "followup"};
  if (hasPool && words <= 3 && !placed && !thing) return {kind: "followup"};   // short and unclear with results on screen: treat as about them, never a blind new search
  return {kind: "new", need};
}

// What Bubble says when it turns something down. Short lines, honest, with the nearest thing it can do.
export function reply(c) {
  const P = c.place ? c.place[0].toUpperCase() + c.place.slice(1) : "";
  if (c.kind === "about") return {who: "Bubble is an experiment by Swapnil Shah.\nIt asks companies' own agents and shows you the answer.", free: "Bubble is free. Companies' agents are free to ask; you pay only on the company's own page when you book.", how: "You ask in your words. Bubble works out what you need on this phone, asks the company's own agent, and shows the live answer.\nIt never pays or signs in for you.", data: "Bubble has no accounts and no server that keeps your requests.\nWhat you ask is worked out on this phone. Only the details you confirm for a booking go to that company, nowhere else.\nTap Memory to see or clear what this phone keeps."}[c.what];
  if (c.kind === "refuse" && c.why === "money") return "Bubble doesn't pay bills, recharge or move money.\nWhen you book something, you always pay on the company's own page.";
  if (c.kind === "refuse") return c.why === "inject" ? "Bubble only takes requests for everyday jobs, like a bus, a flight, a dish or a home.\nIt doesn't change how it works." : "Bubble can't help with that.\nIt only does things the company's own agent allows, and you always pay on the company's page.";
  if (c.kind === "upset") return "Sorry it fell short.\nTell me what you were trying to do in a few words, and I'll try again.\nOr tell Swapnil what went wrong - he reads every one.";
  if (c.kind === "small") return {thanks: "Happy to help.", bye: "Bye. Your last results stay on this phone for a day.", ack: "Okay. Pick one, or ask me to narrow these down.", hi: "Hi. What do you need?\nI can find buses, trains and flights, dishes nearby, product prices and homes on rent."}[c.say];
  if (c.ask === "route") return `Where from and to?\nLike "${c.mode} pune to goa tomorrow".`;
  if (c.ask === "area") return `Which area or city?\nLike "${c.mode.replace(/s$/, "")} in koramangala" or "${c.mode.replace(/s$/, "")} near andheri west".`;
  if (c.ask === "place") return `What do you need in ${P}?\nLike "bus to ${P}", "biryani in ${P}" or "2 bhk rent in ${P}".`;
  if (c.ask === "nothing") return "There are no results on screen yet.\nSearch first, like \"bus pune to goa tomorrow\", then say \"you decide\".";
  return decline(c);
}
export function decline(c) {
  if (c.kind === "impossible") return "No passenger train or bus runs across that border today, so there's nothing to book.\nBubble can find flights, or trains and buses within India.";
  const topic = (c.topic || "").toLowerCase();
  if (/news|headline/.test(topic)) return "Bubble doesn't read the news yet.\nNo news agent it can reach answers this today. It's on the list for a later version.";
  if (/weather|temperature|rain|mausam|barish|baarish/.test(topic)) return "Bubble can't check the weather yet.\nNo weather agent it can reach answers this today. It's on the list for a later version.";
  if (/traffic/.test(topic)) return "Bubble can't check live traffic yet.\nNo maps agent lets Bubble ask today. It's on the list for a later version.";
  if (/stock|share|sensex|nifty/.test(topic)) return "Bubble doesn't do markets.\nIt gets everyday jobs done through companies' own agents.";
  if (/score|cricket/.test(topic)) return "Bubble can't fetch live scores yet.\nIt's on the list for a later version.";
  return "That's outside what Bubble does.\nIt gets everyday jobs done by asking companies' own agents: travel, shopping, food and homes.";
}

// A message the user can choose to send, so the gap reaches the builder. Nothing is sent by Bubble itself.
export function tellLink(q) {
  const s = "Bubble couldn't do this yet", b = `I asked Bubble: "${String(q).slice(0, 200)}"\nIt couldn't do it yet. Worth adding.`;
  return `mailto:connectswapnil@gmail.com?subject=${encodeURIComponent(s)}&body=${encodeURIComponent(b)}`;
}

// Two jobs in one message ("bus pune goa and also biryani in goa"): do the first, offer the second as one tap.
export function splitAsk(q) {
  const parts = String(q).split(/\s+(?:and also|and then|and|plus|aur|also|&|,)\s+/i);
  if (parts.length < 2) return null;
  const a = parts[0], b = parts.slice(1).join(" and "), na = I.findNeed(a), nb = I.findNeed(b);
  if (!na || !nb || na.need === nb.need) return null;
  const pa = I.findPlaces(a).places, dest = pa[pa.length - 1]?.name || "";
  const b2 = dest && !I.findPlaces(b).places.length ? (/\bthere|wahan|waha\b/i.test(b) ? b.replace(/\b(there|wahan|waha)\b/i, "in " + dest) : `${b} in ${dest}`) : b;
  return [a, b2];
}

// A short add-on to the last request when there's no list on screen to filter: join it to that request.
export function carry(q, prevQ, hasPool) {
  const raw = String(q).trim().toLowerCase(), prev = String(prevQ || "").trim();
  if (!prev || raw === prev.toLowerCase()) return null;
  const k = classify(q, hasPool).kind; if (["impossible", "outside", "refuse", "upset", "small", "decide", "comfort", "ask", "about"].includes(k)) return null;
  if (/\binstead\b/.test(raw)) {   // "pg instead", "pizza instead": the new thing, in the last request's place
    const what = raw.replace(/\binstead( of \w+)?\b/, "").trim(), own = I.findPlaces(what).places.length;
    const pl = I.findPlaces(prev).places.map(p => p.name); const m = prev.toLowerCase().match(/\b(?:in|near|at|mein)\s+([a-z ]+?)(?:\s+(?:under|below|for|with|within|upto)\b|$)/); if (!pl.length && m) pl.push(m[1].trim());
    return own || !pl.length ? what : `${what} in ${pl[pl.length - 1]}`; }
  if (hasPool) return null;
  const n = I.findNeed(raw), words = raw.split(/\s+/).length;
  if (/^(from|to|se|in|near|at|for)\s+\w+/.test(raw) && words <= 4) return `${prev} ${raw}`;
  if (words <= 3 && !(n && n.strong) && !I.findPlaces(raw).places.length && I.findNeed(prev)) return `${prev} ${raw}`;
  return null;
}
