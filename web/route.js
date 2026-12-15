// Route: a form -> where it can be done. Data-driven: needs with real agents try agents; every need has app links.
import * as IN from "./india.js";

// Needs where live Indian agents exist in the registry (census Dec 2026). Adding one = one entry here.
export const AGENT_NEEDS = new Set(["bus", "train", "flight", "hotel", "usedcar", "shopping", "grocery", "finance", "status"]);
const VERB = {food: "order", cake: "order", grocery: "order", medicine: "order", cab: "book", bus: "book", train: "book", flight: "book", hotel: "book",
  movie: "book", doctor: "book", homeservice: "book", sports: "book", shopping: "buy", usedcar: "search", rent: "search", property: "search", finance: "calculate", status: "check"};
const title = s => (s || "").replace(/\b\w/g, c => c.toUpperCase());

function placeInfo(name) {
  if (!name) return {};
  const pl = IN.findPlaces(name);
  return {name, city: pl.city || "", locality: pl.locality || "", pretty: title(name) + (pl.city && !name.includes(pl.city) && !(IN.CITY_ALIASES[pl.city] || []).includes(name) ? `, ${IN.cityName(pl.city)}` : "")};
}

export function links(form, named) {
  const n = IN.NEEDS[form.need]; if (!n) return [];
  const from = placeInfo(form.from), to = placeInfo(form.to === "airport" && from.city ? `${IN.cityName(from.city)} airport` : form.to), at = placeInfo(form.place);
  const city = at.city || from.city || to.city || "";
  const p = {q: form.item || n.say, near: at.pretty || "", citySlug: city, localityTitle: at.locality ? title(at.locality) : "",
             from: form.from ? {name: form.from} : null, to: form.to ? {name: form.to} : null, fromName: from.pretty || "", toName: to.pretty || ""};
  if (["bus", "train", "flight", "cab"].includes(form.need)) p.near = "";
  if (["bus", "train", "flight", "cab"].includes(form.need) && (p.fromName || p.toName)) p.q = `${p.fromName ? p.fromName + " to " : "to "}${p.toName || ""}${form.item ? " " + form.item : ""}`.trim();
  let apps = n.apps;
  if (named) { const hit = Object.values(IN.NEEDS).flatMap(x => x.apps).find(a => a.name.toLowerCase().startsWith(named)); if (hit) apps = [hit, ...apps.filter(a => a.name !== hit.name)]; }
  return apps.map(a => ({name: a.name, url: a.url(p)}));
}

export function summary(form) {
  const from = placeInfo(form.from), to = placeInfo(form.to), at = placeInfo(form.place);
  if (["cab", "bus", "train", "flight"].includes(form.need) && (form.from || form.to)) return `${form.item && form.need !== "cab" ? form.item + ", " : ""}${from.pretty || "here"} to ${to.pretty || (form.to === "airport" ? "airport" : "?")}${form.when ? ", " + form.when : ""}`;
  return `${form.item || IN.NEEDS[form.need]?.say || ""}${at.pretty ? " near " + at.pretty : ""}${form.when ? ", " + form.when : ""}`;
}

export function linkText(form, ls, reason) {
  const real = ls.filter(l => !/^Google/.test(l.name)).slice(0, 2).map(l => l.name.replace(/ (hotels|flights|movies|trains|calculator)$/i, ""));
  const v = VERB[form.need] || "do this";
  const what = summary(form).replace(/\s+/g, " ").trim();
  const head = reason || `Ready: ${what}${form.placeFrom ? ` (using ${form.placeFrom})` : ""}.`;
  return `${head} Tap an app to finish - it opens with this filled in.${real.length ? ` (${real.join(" and ")} ${real.length > 1 ? "don't" : "doesn't"} let outside agents ${v} yet, so Bubble can't show live results here.)` : ""}`;
}

// Clean words for an agent: the model-understood form, not the raw message
export function agentQuery(form, raw, today = new Date()) {
  const d = (w => { const rel = {aaj: 0, aj: 0, today: 0, tonight: 0, kal: 1, tomorrow: 1, parso: 2, parson: 2}; if (w in rel) return new Date(today.getTime() + rel[w] * 864e5).toISOString().slice(0, 10); return w; })(form.when);
  switch (form.need) {
    case "bus": case "train": case "flight": return `${form.need} from ${form.from || "?"} to ${form.to || "?"}${d ? " on " + d : ""} ${form.item || ""}`.trim();
    case "hotel": return `hotel in ${form.place || form.to || ""} ${d ? "from " + d : ""} ${form.item && form.item !== "a stay" ? form.item : ""}`.trim();
    case "usedcar": return `second hand ${form.item || "car"} in ${placeInfo(form.place).city || form.place}`;
    case "shopping": return `${form.item} price`;
    default: return raw;
  }
}
