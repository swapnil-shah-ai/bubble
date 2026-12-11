// Serves the app's files, and the model files from our own address (Safari refuses Hugging Face's cross-site redirect).
const MODELS = {
  "qwen3-1.7b.gguf": "https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf",
  "qwen3-0.6b.gguf": "https://huggingface.co/unsloth/Qwen3-0.6B-GGUF/resolve/main/Qwen3-0.6B-Q4_K_M.gguf",
  "embeddinggemma.gguf": "https://huggingface.co/ggml-org/embeddinggemma-300M-GGUF/resolve/main/embeddinggemma-300M-Q8_0.gguf",
  "gemma4-e4b.gguf": "https://huggingface.co/unsloth/gemma-4-E4B-it-GGUF/resolve/main/gemma-4-E4B-it-Q4_K_M.gguf",
};
export default {
  async fetch(req, env, ctx) {
    const url = new URL(req.url);
    if (url.pathname.startsWith("/m/")) {
      const src = MODELS[url.pathname.slice(3)];
      if (!src || !["GET", "HEAD"].includes(req.method)) return new Response("not found", {status: 404});
      const h = {}; const range = req.headers.get("range"); if (range) h.range = range;
      const r = await fetch(src, {method: req.method, headers: h, redirect: "follow", cf: {cacheEverything: true, cacheTtl: 2592000}});
      const out = new Headers();
      for (const k of ["content-type", "content-length", "content-range", "accept-ranges", "etag", "last-modified"]) { const v = r.headers.get(k); if (v) out.set(k, v); }
      out.set("cross-origin-resource-policy", "same-origin"); out.set("cache-control", "public, max-age=2592000");
      return new Response(r.body, {status: r.status, headers: out});
    }
    if (req.method === "GET" && (url.pathname === "/" || url.pathname === "/index.html")) {
      // Private open counter : date and total only, nothing about the visitor.
      if (env.OPENS) ctx.waitUntil((async () => { try {
        const k = "opens:" + new Date().toISOString().slice(0, 10);
        const n = parseInt(await env.OPENS.get(k) || "0", 10) + 1;
        await env.OPENS.put(k, String(n));
      } catch (e) {} })());
    }
    return env.ASSETS.fetch(req);
  }
};
