// Local test server with the same headers the live site will send (needed for multi-threaded model).
import http from 'http'; import fs from 'fs'; import path from 'path';
const types = {'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml'};
const MODELS = {'qwen3-1.7b.gguf': '../models/Qwen3-1.7B-Q4_K_M.gguf', 'qwen3-0.6b.gguf': '../models/Qwen3-0.6B-Q4_K_M.gguf', 'embeddinggemma.gguf': '../models/emb/embeddinggemma-300M-Q8_0.gguf'};
http.createServer((req, res) => {
  if (req.url.startsWith('/m/')) {                     // local stand-in for site.js model route (supports Range)
    const f = MODELS[req.url.slice(3)]; if (!f) { res.writeHead(404); return res.end(); }
    const size = fs.statSync(f).size, r = req.headers.range;
    if (r) { const [a, b] = r.replace('bytes=', '').split('-'); const s0 = +a, e0 = b ? +b : size - 1;
      res.writeHead(206, {'Content-Range': `bytes ${s0}-${e0}/${size}`, 'Content-Length': e0 - s0 + 1, 'Accept-Ranges': 'bytes', 'Content-Type': 'application/octet-stream'});
      return fs.createReadStream(f, {start: s0, end: e0}).pipe(res); }
    res.writeHead(200, {'Content-Length': size, 'Accept-Ranges': 'bytes', 'Content-Type': 'application/octet-stream'}); return fs.createReadStream(f).pipe(res);
  }
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(process.cwd(), p);
  fs.readFile(f, (e, d) => { if (e) { res.writeHead(404); return res.end(); }
    res.writeHead(200, {'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp'}); res.end(d); });
}).listen(process.env.PORT || 8770);
