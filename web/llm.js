// Bubble's on-device intelligence: one engine (Mentria's WebGPU engine, MIT, vendor/mentria-js) for every device.
// The model is chosen by what this device can hold - never by its operating system - and only one is offered.
// If a model ever makes the page reload, Bubble remembers and offers the next smaller one.
const DIST = "/vendor/mentria-js/";
export const TIERS = [   // best first; each was scored on Bubble's 37-case exam (see CHANGELOG 1.14.0)
  {id: "q-4b", repo: "q-4b", shards: ["qwen3.5-4b-q4-tied-00001-of-00002.safetensors", "qwen3.5-4b-q4-tied-00002-of-00002.safetensors"], cfg: "QWEN35_4B_CONFIG", mb: 2800, size: "2.8 GB", gpuMB: 2048, memGB: 8},
  {id: "b2-4b", repo: "b2-4b", shards: ["bonsai2-4b-q2g128.safetensors"], cfg: "QWEN35_4B_CONFIG", mb: 1100, size: "1.1 GB", gpuMB: 1024, memGB: 6, stream: true},
  {id: "b2-2b", repo: "b2-2b", shards: ["bonsai2-2b-q2g128.safetensors"], cfg: "QWEN35_2B_CONFIG", mb: 520, size: "520 MB", gpuMB: 512, memGB: 0, stream: true}];
const store = {get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} }};
// what this device can hold: graphics buffer limit + memory hint (when the browser gives one) + any past reload
export async function choose() {
  if (!navigator.gpu) return null;
  let maxMB = 0; try { const a = await navigator.gpu.requestAdapter(); maxMB = (a?.limits?.maxBufferSize || 0) / 1048576; } catch {}
  if (!maxMB) return null;
  const mem = navigator.deviceMemory || 0, cap = store.get("bubble.llm.cap");   // cap: a tier that made the page reload, never offered again
  const capAt = cap ? TIERS.findIndex(t => t.id === cap) : -1;
  return TIERS.find((t, i) => i > capAt && maxMB >= t.gpuMB && (t.memGB === 0 || mem >= t.memGB || (!mem && maxMB >= 2 * t.gpuMB))) || null;
}
// a reload while loading or replying = that model is too big here: remember, step down next time
export function checkCrash() {
  const was = store.get("bubble.llm.busy"); if (!was) return null;
  store.set("bubble.llm.busy", null); store.set("bubble.llm.cap", was); store.set("bubble.llm.on", null); return was;
}
let engine = null, tier = null;
export const ready = () => !!engine;
export const current = () => tier;
export async function load(t, onProgress) {
  store.set("bubble.llm.busy", t.id);
  try {
    const M = await import(DIST + "mentria.js"), e = new M.MentriaEngine(DIST + "worker.js");
    // the engine reports two passes (download, then preparing on the graphics chip), each 0-100%: show one bar that only moves forward
    let phase = 0, last = 0, shown = 0;
    e.onProgress = p => { if (!p || !p.total || !onProgress) return; const f = Math.min(1, p.loaded / p.total);
      if (f < last - 0.15) phase++; last = f; shown = Math.max(shown, phase ? Math.min(0.99, 0.85 + 0.15 * f) : 0.85 * f); onProgress(shown, phase > 0); };
    await e.init(); const base = location.origin + "/mm/" + t.repo + "/";
    await e.loadModel({modelUrl: base, shards: t.shards, config: M[t.cfg], allowTiedEmbed: true, tokenizerUrl: base, weightUpload: "writeBuffer", ...(t.stream ? {streamingLoad: true} : {})});
    engine = e; tier = t; store.set("bubble.llm.on", t.id); return t;
  } finally { store.set("bubble.llm.busy", null); }
}
// one proposal: returns the model's raw text (the harness parses and checks it)
export async function propose(system, user, prefix, maxMs = 30000) {
  if (!engine) throw new Error("not loaded");
  store.set("bubble.llm.busy", tier.id); let txt = "";
  try {
    await Promise.race([engine.generate({messages: [{role: "system", content: system}, {role: "user", content: user}], maxTokens: 160, temperature: 0, topK: 1, topP: 1,
      repetitionPenalty: 1.0, enableThinking: false, assistantPrefix: prefix}, ev => { if (typeof ev.token === "string" && !/^<\|[^|]*\|>$/.test(ev.token)) txt += ev.token; }),
      new Promise((_, no) => setTimeout(() => no(new Error("slow")), maxMs))]);
  } finally { store.set("bubble.llm.busy", null); }
  return txt.trim().startsWith("{") ? txt : prefix + txt;
}
// what's saved on this device, and removing it (the engine keeps models in the browser's "mentria-models" cache)
export async function stored() {
  try { const c = await caches.open("mentria-models"), keys = await c.keys(), out = [];
    for (const t of TIERS) { const mine = keys.filter(r => r.url.includes("/mm/" + t.repo + "/")); if (!mine.length) continue;
      let bytes = 0; for (const r of mine) { const res = await c.match(r); bytes += +(res?.headers.get("content-length") || 0); }
      out.push({tier: t, bytes: bytes || t.mb * 1e6, keys: mine}); }
    return out; } catch { return []; }
}
export async function remove(s) {
  const c = await caches.open("mentria-models"); for (const r of s.keys) await c.delete(r);
  if (tier && tier.id === s.tier.id) { try { engine.terminate?.(); } catch {} engine = null; tier = null; }
  if (store.get("bubble.llm.on") === s.tier.id) store.set("bubble.llm.on", null);
}
export const wasOn = () => store.get("bubble.llm.on");
// tests only: plug in a stand-in engine with the same generate() shape
export function _useEngine(e, t = TIERS[2]) { engine = e; tier = t; }
