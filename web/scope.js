// scope.js - the one place that decides what kind of message this is, before anything else runs.
// followup : about the results on screen ("only 3A", "compare 1 and 2", "book 2")
// decide   : hands the choice to Bubble ("you decide", "which one should I take")
// new      : a fresh request, even when results are on screen
// impossible : a request no service in the world can meet (train India to Pakistan)
// outside  : not what Bubble is for (jokes, opinions, homework, general knowledge)
import * as I from "./india.js";

const REF = /\b(cheap\w*|tatkal|quota|ladies|option|options|\d{1,2}(st|nd|rd|th)?|one|two|three|first|second|third|last|this|that|it|these|those|them|cheapest|cheaper|fastest|quickest|earliest|latest one|best|compare|vs|book|pick|choose|select|only|just|under|below|above|over|less|more|between|before|after|morning|afternoon|evening|night|non.?stop|direct|stop|stops|class|seat|seats|sleeper|ac|3a|2a|1a|cc|sl|ec|wl|rac|cnf|available|availability|details?|about|explain|mean|means|why|which|price|cost|duration|time|leaves|arrives|refund|cancel|comfort|comfortable|luxury|premium|family|kids|senior|aur|wala|wali|sasta|jaldi)\b/i;
const DECIDE = /^(you (decide|choose|pick|tell)|your (call|choice|pick)|decide for me|choose for me|pick for me|whatever you (think|say|suggest)|what (do|would) you (suggest|recommend|pick|take)|which (one )?(should|would) (i|you) (take|pick|choose|book)|aap (decide|batao) karo|tum (batao|decide karo)|best one|recommend( one)?|suggest( one)?)\b/i;
const OUTSIDE = /\b(joke|poem|song|story|essay|homework|meaning of life|who (is|was) the|what is the capital|translate|write (me )?a|tell me about yourself|are you (human|real|ai)|love you|marry|weather|temperature|rain(ing)? (today|tomorrow)|traffic|stock price|share price|sensex|nifty|cricket score|match score|horoscope|news|headlines?)\b/i;
const COUNTRY = /\b(lahore|karachi|islamabad|rawalpindi|kathmandu|pokhara|dhaka|colombo|thimphu|pakistan|china|nepal|bhutan|bangladesh|sri ?lanka|myanmar|afghanistan|usa|america|uk|europe|dubai|uae|singapore|thailand|australia|canada|japan)\b/i;
const GROUND = /\b(train|trains|bus|buses|rail|railway|cab|taxi|auto)\b/i;

export function classify(q, hasPool) {
  const t = String(q).trim(), low = t.toLowerCase(), words = low.split(/\s+/).length;
  if (GROUND.test(low) && COUNTRY.test(low)) return {kind: "impossible", why: "ground"};
  if (OUTSIDE.test(low)) return {kind: "outside", topic: (low.match(OUTSIDE) || [])[0]};
  const need = I.findNeed(t), placed = need && (need.from || need.to || need.place || /\b(in|near|from|to|se|mein)\b/.test(low));
  const thing = need?.strong && String(need.item || "").split(/\s+/).some(w => w.length > 2 && !/^(any|one|ones|the|some|all|wala|wali|wale|option|options)$/.test(w) && !REF.test(w) && !/^\d+$/.test(w));   // names a product or dish, not a result
  const short = hasPool && words <= 3 && !placed && !thing;
  if (hasPool && /\b(comfort|comfortable|comfy|luxury|premium|aaram|aram|spacious|best class|highest class)\b/.test(low) && (short || !need?.strong)) return {kind: "comfort"};
  if (DECIDE.test(low)) return {kind: hasPool ? "decide" : "outside"};
  if (short && REF.test(low)) return {kind: "followup"};
  if (hasPool && !placed && /^(only|just|sirf|bas)\b/.test(low)) return {kind: "followup"};
  if (need?.strong) return {kind: "new", need};
  if (hasPool && REF.test(low)) return {kind: "followup"};
  return {kind: "new", need};
}

// What Bubble says when it turns something down. Short lines, honest, with the nearest thing it can do.
export function decline(c) {
  if (c.kind === "impossible") return "No passenger train or bus runs across that border today, so there's nothing to book.\nBubble can find flights, or trains and buses within India.";
  const topic = (c.topic || "").toLowerCase();
  if (/news|headline/.test(topic)) return "Bubble doesn't read the news yet.\nNo news agent it can reach answers this today. It's on the list for a later version.";
  if (/weather|temperature|rain/.test(topic)) return "Bubble can't check the weather yet.\nNo weather agent it can reach answers this today. It's on the list for a later version.";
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
