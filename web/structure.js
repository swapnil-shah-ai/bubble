// Turns a result line (what the user sees) into fields the on-device intelligence and the harness can reason over.
// Only fields actually present in the line are filled; nothing is guessed. Works for every vertical's text format (flows.js).
const num = s => { const n = +String(s ?? "").replace(/[^\d.]/g, ""); return isFinite(n) && String(s ?? "").match(/\d/) ? n : undefined; };
export const AC_CLASSES = ["1A", "2A", "3A", "CC", "EC", "3E"];          // Indian Railways AC classes
export function structure(it) {
  const t = String(it.text || ""), parts = t.split(" · ").map(x => x.trim()), f = {name: parts[0]};
  const tm = t.match(/(\d{1,2}:\d{2})\s*→\s*(\d{1,2}:\d{2})/); if (tm) { f.departs = tm[1].padStart(5, "0"); f.arrives = tm[2].padStart(5, "0"); }
  const du = t.match(/(?:^|·\s*)(\d+)h(?:\s*(\d+)m)?(?=\s*(?:·|$))|(?:^|·\s*)(\d+)m(?=\s*(?:·|$))/);
  if (du) f.duration_min = du[3] ? +du[3] : (+du[1]) * 60 + (+(du[2] || 0));
  if (/\bnon-stop\b/i.test(t)) f.stops = 0; else { const st = t.match(/·\s*(\d+)\s*stops?\b/i); if (st) f.stops = +st[1]; }
  const cl = t.match(/\b(1A|2A|3A|3E|CC|EC|SL|2S|GN)\s*:\s*([A-Z/]+(?:\s*\d+)?)/); if (cl) { f.class = cl[1]; f.status = cl[2].replace(/\s+/g, " ").trim(); f.ac = AC_CLASSES.includes(cl[1]); }
  const bhk = t.match(/\b(\d)\s*BHK\b/i); if (bhk) { f.bhk = +bhk[1]; const area = parts.slice(1).filter(x => !/\d|furnish|⚠|ready|construction|possession/i.test(x)); if (area.length) f.area = area.join(", "); }
  if (!tm || !parts[1]) {} else if (/sleeper|seater|volvo|\bac\b/i.test(parts[1]) && !cl) { f.type = parts[1]; f.ac = /\bac\b/i.test(parts[1]) && !/non[- ]?ac/i.test(parts[1]); }
  const sq = t.match(/([\d,]+)\s*sq\s*ft\b(?!\))/i); if (sq && !/\/sq ft/i.test(sq[0])) f.carpet_sqft = num(sq[1]);
  const rt = t.match(/★\s*([\d.]+)/); if (rt) f.rating = +rt[1];
  const sl = t.match(/(\d+)\s*seats left/i); if (sl) f.seats_left = +sl[1];
  const eta = t.match(/·\s*(\d+)\s*min\b/); if (eta) f.eta_min = +eta[1];
  const warn = t.match(/⚠\s*([^·]+)/); if (warn) f.warning = warn[1].trim();
  const p = num(it.price); if (p !== undefined) f.price = p;
  if (it.classes?.length) { f.fares = Object.fromEntries(it.classes.map(c => [c.name, c.price])); f.ac = it.classes.some(c => AC_CLASSES.includes(String(c.name).split(/\s+/)[0].toUpperCase())); }   // every class the train runs
  return f;
}
// what the intelligence sees: numbered, compact, only the fields that exist
export const structureAll = items => (items || []).map(structure);
