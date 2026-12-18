// The progressive brain: which on-device chat model this device can run, loaded in the background, never blocking the screen.
// Laptop Chrome with Google's built-in model: use it, nothing for Bubble to download. Any other browser with GPU access and room:
// Qwen3.5-2B (1.3 GB, open weights), downloaded once with the user's yes and served from Bubble's own address.
// In-app browsers, no GPU access, low memory, or a past crash: no model; Bubble's code answers instead.
import { Wllama } from "./vendor/wllama/index.js";
export const WASM = {default: "./vendor/wllama/wasm/wllama.wasm"}, COMPAT = {wasm: "./vendor/wllama-compat/wasm/wllama.wasm"};
export function newEngine() { const w = new Wllama(WASM, {suppressNativeLog: true, allowOffline: true}); try { w.setCompat(COMPAT); } catch {} return w; }
export const TALK = {url: "/m/qwen3.5-2b.gguf", size: "1.3 GB", name: "Qwen3.5-2B, a free open-source model"};
const SYS = "You are Bubble, a personal agent on the user's own device. Re-word the given answer so it reads naturally, in at most 3 short sentences. Use ONLY the facts given. Never add a price, time, name or number that is not in the facts. Keep the option numbers.";
export function device() {
  const ua = navigator.userAgent || "";
  return {inApp: /FBAN|FBAV|Instagram|LinkedInApp|Snapchat|Line\/|WhatsApp|GSA\/|; wv\)/i.test(ua), mobile: /iPhone|iPad|Android|Mobile/i.test(ua), ios: /iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1),
    gpu: !!navigator.gpu, mem: navigator.deviceMemory || null, nano: typeof self.LanguageModel !== "undefined"};
}
export async function plan(crashed) {
  const d = device();
  const force = new URLSearchParams(location.search).get("brain");   // test switch: ?brain=local or ?brain=code
  if (force === "code") return {engine: "code", reason: "forced", d};
  if (d.nano && force !== "local") try { const a = await self.LanguageModel.availability(); if (a === "available") return {engine: "nano", ready: true, d}; if (a === "downloadable" || a === "downloading") return {engine: "nano", ready: false, d}; } catch {}
  if (crashed) return {engine: "code", reason: "the model was too heavy for this device last time", d};
  if (d.inApp) return {engine: "code", reason: "in-app browser", d};
  if (force !== "local") {   // decide by what this device can hold, never by its operating system
    let maxBuf = 0; try { const ad = await navigator.gpu.requestAdapter(); maxBuf = ad?.limits?.maxBufferSize || 0; } catch {}
    if (maxBuf < 1024 ** 3) return {engine: "code", reason: "this device's graphics memory is too small for the reply model", d};
  }
  if (!d.gpu) return {engine: "code", reason: "no GPU access in this browser", d};
  if (d.mem && d.mem < 4) return {engine: "code", reason: "low memory", d};
  return {engine: "local", ready: false, d};
}
let local = null, nanoOn = false, busy = false;
export const ready = () => !!local || nanoOn;
export async function load(p, onProgress) {
  if (p.engine === "nano") { const s = await self.LanguageModel.create({monitor(m) { m.addEventListener("downloadprogress", e => onProgress && onProgress(e.loaded)); }}); s.destroy?.(); nanoOn = true; return; }
  const url = new URL(TALK.url, location.href).href, opts = {n_ctx: 2048, progressCallback: ({loaded, total}) => onProgress && onProgress(loaded / total)};
  let w = newEngine();
  try { await w.loadModelFromUrl(url, opts); }
  catch (e) {   // the browser won't store 1.3 GB (private mode, small quota): load it for this session only
    if (!/quota|space|storage/i.test(String(e?.message || e))) throw e;
    try { await w.exit?.(); } catch {} w = newEngine(); onProgress && onProgress(0);
    await w.loadModelFromUrl(url, {...opts, useCache: false}); local = w; return "session";
  }
  local = w; return "kept";
}
// Re-word a code-made answer. Returns null if busy, slow or not ready; the caller keeps the code's answer then.
export async function phrase(q, ans, hinglish) {
  if (!ready() || busy) return null; busy = true;
  const user = `Facts: ${JSON.stringify(ans.facts)}\nAnswer to re-word: ${ans.text}\nThe user asked: ${q}\nReply in ${hinglish ? "Hinglish (Hindi written in English letters)" : "English"}.`;
  try {
    const job = nanoOn ? self.LanguageModel.create({initialPrompts: [{role: "system", content: SYS}]}).then(async s => { const o = await s.prompt(user); s.destroy?.(); return o; })
      : local.createChatCompletion({messages: [{role: "system", content: SYS}, {role: "user", content: user}], max_tokens: 120, temperature: 0.2, chat_template_kwargs: {enable_thinking: false}}).then(r => r.choices[0].message.content);
    job.catch(() => null).finally(() => { busy = false; });   // the model stays reserved until it really finishes
    const out = await Promise.race([job.catch(() => null), new Promise(r => setTimeout(() => r(null), +(new URLSearchParams(location.search).get("wait") || 15000)))]);
    return out ? String(out).replace(/<think>[\s\S]*?<\/think>/g, "").trim() : null;
  } catch { busy = false; return null; }
}

// Free the stored chat model (only when the user taps the button that offers it).
export async function forget() { const w = newEngine(); try { await w.cacheManager.delete(new URL(TALK.url, location.href).href); return true; } catch { return false; } }
