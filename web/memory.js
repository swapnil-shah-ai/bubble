// Memory - lives only on this device. Three kinds:
//  conversation: the last few requests (for follow-ups)
//  profile: what you told Bubble (home, office, diet, budget, preferred apps)
//  ambient: what Bubble noticed from use (usual area, usual apps) - shown to you, used only after it repeats
const KEY = "bubble.memory.v1";
const EMPTY = () => ({profile: {}, ambient: {areas: {}, apps: {}, needs: {}}, convo: []});

export class Memory {
  constructor(store) { this.store = store; this.m = EMPTY(); try { const s = store?.getItem(KEY); if (s) this.m = Object.assign(EMPTY(), JSON.parse(s)); } catch {} }
  save() { try { this.store?.setItem(KEY, JSON.stringify(this.m)); } catch {} }
  get profile() { return this.m.profile; }
  set(key, value) { this.m.profile[key] = value; this.save(); }
  forget(key) {
    if (!key || /^(all|everything|sab|sabkuch)$/.test(key)) { this.m = EMPTY(); this.save(); return "everything"; }
    const k = Object.keys(this.m.profile).find(x => x === key || key.includes(x));
    if (k) { delete this.m.profile[k]; this.save(); return k; }
    if (/usual|area|ambient|habit/.test(key)) { this.m.ambient = EMPTY().ambient; this.save(); return "usual places and apps"; }
    return null;
  }
  // conversation
  last() { return this.m.convo.at(-1) || null; }
  push(turn) { this.m.convo.push({...turn, t: Date.now()}); this.m.convo = this.m.convo.slice(-8); this.save(); }
  recent(ms = 20 * 60e3) { const l = this.last(); return l && Date.now() - l.t < ms ? l : null; }
  // ambient: learned from use, applied only when seen 3+ times
  observe(form) {
    const a = this.m.ambient;
    if (form.need) a.needs[form.need] = (a.needs[form.need] || 0) + 1;
    if (form.place && form.place !== "home" && form.place !== "office") a.areas[form.place] = (a.areas[form.place] || 0) + 1;
    this.save();
  }
  tapped(app) { this.m.ambient.apps[app] = (this.m.ambient.apps[app] || 0) + 1; this.save(); }
  usualArea() { const e = Object.entries(this.m.ambient.areas).sort((a, b) => b[1] - a[1])[0]; return e && e[1] >= 3 ? e[0] : null; }
  usualApp(apps) { return apps.map(a => [a, this.m.ambient.apps[a] || 0]).sort((a, b) => b[1] - a[1]).find(x => x[1] >= 2)?.[0] || null; }
  // what the model sees: short, no history dump
  summary() {
    const p = this.m.profile, bits = [];
    for (const k of ["home", "office", "diet", "budget", "city"]) if (p[k]) bits.push(`${k}: ${p[k]}`);
    const ua = this.usualArea(); if (ua) bits.push(`usual area: ${ua}`);
    return bits.join("; ");
  }
  describe() {
    const p = this.m.profile, a = this.m.ambient, lines = [];
    const prof = Object.entries(p).map(([k, v]) => `${k}: ${v}`);
    lines.push(prof.length ? "You told me - " + prof.join(", ") : "You haven't told me anything yet. Try: 'my home is Malad', 'main veg hoon'.");
    const areas = Object.entries(a.areas).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} (${v}x)`);
    const apps = Object.entries(a.apps).sort((x, y) => y[1] - x[1]).slice(0, 3).map(([k, v]) => `${k} (${v}x)`);
    if (areas.length || apps.length) lines.push("I noticed - " + [areas.length ? "areas: " + areas.join(", ") : "", apps.length ? "apps: " + apps.join(", ") : ""].filter(Boolean).join("; "));
    lines.push("All of this stays on this phone. Say 'forget home' or 'forget everything' to remove it.");
    return lines.join("\n");
  }
}

// Things people say to set or clear memory (code, not the model: these must never be misread)
export function memoryCommand(q) {
  const t = q.toLowerCase().trim().replace(/[.!]+$/, "");
  if (/^(memory|my memory|what do you know|what do you remember|meri details|profile)$/.test(t)) return {cmd: "show"};
  let m = t.match(/^(?:forget|delete|remove|bhool jao|bhul jao)\s*(?:my\s+)?(.*)$/); if (m) return {cmd: "forget", key: m[1].trim() || "all"};
  m = t.match(/^(?:my |mera |meri )(home|ghar|office|work)\s*(?:is|hai|=|:)?\s*(?:in|at|mein)?\s*(.+?)(?:\s+(?:hai|me|mein))?$/) || t.match(/^(home|ghar|office|work)\s*(?:is|hai|=|:)\s*(?:in|at|mein)?\s*(.+?)(?:\s+(?:hai|me|mein))?$/);
  if (m && m[2] && m[2].split(" ").length <= 4) return {cmd: "set", key: /home|ghar/.test(m[1]) ? "home" : "office", value: m[2]};
  m = t.match(/^(?:i am|i'm|im|main|mai|me|my diet is|diet|i eat only|i eat)\s*:?\s+(pure\s+|only\s+)?(veg|vegetarian|vegan|jain|non[\s-]?veg|eggetarian)(?:\s+(?:hoon|hu|hun|food|only))?$/);
  if (m) return {cmd: "set", key: "diet", value: m[2].replace(/vegetarian/, "veg").replace(/\s/, "-")};
  m = t.match(/^(?:my )?budget\s*(?:is|hai)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+\s*(?:k|lakh)?)$/); if (m) return {cmd: "set", key: "budget", value: m[1]};
  m = t.match(/^(?:i live in|main .* mein rehta hoon|my city is)\s+(.+)$/); if (m) return {cmd: "set", key: "city", value: m[1]};
  return null;
}
