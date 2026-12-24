// Serves the app's files, and the model files from our own address (Safari refuses Hugging Face's cross-site redirect).
const MODELS = {
  "qwen3-1.7b.gguf": "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf",
  "qwen3-0.6b.gguf": "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf",
  "embeddinggemma.gguf": "https://huggingface.co/ggml-org/embeddinggemma-300M-GGUF/resolve/main/embeddinggemma-300M-Q8_0.gguf",
  "qwen3.5-0.8b.gguf": "https://huggingface.co/unsloth/Qwen3.5-0.8B-GGUF/resolve/main/Qwen3.5-0.8B-Q4_K_M.gguf",
  "qwen3.5-2b.gguf": "https://huggingface.co/unsloth/Qwen3.5-2B-GGUF/resolve/main/Qwen3.5-2B-Q4_K_M.gguf",
  "gemma4-e4b.gguf": "https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/main/gemma-4-E4B-it-Q4_K_M.gguf",
};
// The on-device reply engine's model files (Apache 2.0), served from Bubble's own address. Only these repos and files.
const MM = {"b2-2b": "mentriaai/Ternary-Bonsai-2-2B-mentria", "b2-4b": "mentriaai/Ternary-Bonsai-2-4B-mentria", "q-4b": "mentriaai/Qwen3.5-4B-mentria"};
const MM_FILE = /^(bonsai2-[24]b-q2g128\.safetensors|qwen3\.5-4b-q4-tied-0000[12]-of-00002\.safetensors|tokenizer\.json|tokenizer_config\.json|chat_template\.jinja)$/;
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/m/") || url.pathname.startsWith("/mm/") || url.pathname.startsWith("/mm2/")) {
      let src = MODELS[url.pathname.slice(3)];
      if (url.pathname.startsWith("/mm/") || url.pathname.startsWith("/mm2/")) { const [, , repo, file] = url.pathname.split("/"); src = MM[repo] && MM_FILE.test(file || "") ? `https://huggingface.co/${MM[repo]}/resolve/main/${file}` : null; }
      if (!src || !["GET", "HEAD"].includes(req.method)) return new Response("not found", {status: 404});
      const h = {}; const range = req.headers.get("range"); if (range) h.range = range;
      // cache only good answers: Hugging Face hands out signed links that expire, and a cached error or stale link breaks every download near that edge
      const get = (u, cf) => fetch(u, {method: req.method, headers: h, redirect: "follow", cf});
      let r = await get(src, {cacheEverything: true, cacheTtlByStatus: {"200-299": 2592000, "300-599": 0}});
      if (r.status >= 400) r = await get(src + "?fresh=" + Date.now(), {cacheTtl: 0});   // a new address skips any cached failure; Hugging Face ignores the extra field
      const out = new Headers();
      for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) { const v = r.headers.get(k); if (v) out.set(k, v); }
      out.set("cross-origin-resource-policy", "same-origin"); out.set("cache-control", r.ok ? "public, max-age=2592000" : "no-store");   // never let a browser keep a failure
      return new Response(r.body, {status: r.status, headers: out});
    }
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html") && env.OPENS) {
      const ua = req.headers.get("user-agent") || "";
      const tester = /HeadlessChrome|Playwright|bot|crawl|spider/i.test(ua) || url.searchParams.has("t");
      if (!tester) ctx.waitUntil((async () => { try {
        const k = "opens:" + new Date().toISOString().slice(0, 10);
        await env.OPENS.put(k, String(parseInt(await env.OPENS.get(k) || "0", 10) + 1));
      } catch (e) {} })());
    }
    if (url.pathname === "/agents-live.json") {   // the global agent list, refreshed daily by the discovery job on GitHub; served from Bubble's own address
      try { const r = await fetch("https://raw.githubusercontent.com/swapnil-shah-ai/bubble/main/web/agents-live.json", {cf: {cacheEverything: true, cacheTtl: 3600}});
        if (r.ok) return new Response(r.body, {headers: {"content-type": "application/json", "cache-control": "public, max-age=3600"}}); } catch {}
    }
    return env.ASSETS.fetch(req);
  }
};
