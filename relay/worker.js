// Bubble relay v0.2: carries agent requests for services that block browsers. Not an open proxy:
// only hosts from Bubble's index, only MCP JSON-RPC (plus the OAuth token step for connected agents), no cookies, nothing logged or stored.
// The user's own access token for a connected agent passes through untouched (needed to call it) and is never kept.
import { HOSTS } from "./hosts.js";
const AGENT_HOSTS = new Set(["mcp.swiggy.com", "mcp-server.zomato.com", "mcp.cleartrip.com", "mcp.kite.trade", "mcp.upstox.com", "travel.paytm.com", "api.ccreward.app", "api.datagalactica.com", "api.groww.in", "api.shikayat.co", "app.nexusca.ai", "appealing-lyric-32.authkit.app", "auth.zepto.co.in", "clerk.nexusca.ai", "datagalactica.com", "dial.behaf.co", "indiacos.com", "indiapropertyregister.com", "jomjhbbpcwyeumjohsrs.supabase.co", "mcp.cashfree.com", "mcp.dalalos.in", "mcp.dhan.co", "mcp.ecourtsindia.com", "mcp.fyers.in", "mcp.groww.in", "mcp.nyayassist.ai", "mcp.razorpay.com", "mcp.zepto.co.in", "obtainable-food-54.authkit.app", "www.b2bangalore.com"]);
// Fair use: each address gets up to 120 relayed calls a minute (per relay instance), so one visitor can't exhaust the partners' goodwill.
const HITS = new Map();
function limited(ip) { const now = Date.now(), m = Math.floor(now / 60000), k = ip + ":" + m, n = (HITS.get(k) || 0) + 1; HITS.set(k, n);
  if (HITS.size > 5000) for (const key of HITS.keys()) if (!key.endsWith(":" + m)) HITS.delete(key);
  return n > 120; }
const TOKEN_PATHS = /^\/([\w-]+\/){0,4}(token|register|clients)$/;
const METHODS = new Set(["initialize", "notifications/initialized", "tools/list", "tools/call"]);
const CORS = {"Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "content-type, accept, mcp-session-id, mcp-protocol-version, authorization",
  "Access-Control-Expose-Headers": "mcp-session-id"};
const UA = "Bubble/2.0 (personal AI agent; +https://bubble.connectswapnil.workers.dev)";   // who is calling, for the agent's own logs and link tagging
const bad = (code, msg) => new Response(JSON.stringify({error: msg}), {status: code, headers: {...CORS, "content-type": "application/json"}});
export default {
  async fetch(req) {
    if (req.method === "OPTIONS") return new Response(null, {headers: CORS});
    if (req.method !== "OPTIONS" && limited(req.headers.get("cf-connecting-ip") || "?")) return bad(429, "too many requests - try again in a minute");
    const u = new URL(req.url).searchParams.get("u") || "";
    if (req.method === "GET") {                                   // login discovery documents of connectable agents only
      let t; try { t = new URL(u); } catch { return bad(400, "bad target"); }
      if (t.protocol !== "https:" || !AGENT_HOSTS.has(t.hostname) || !t.pathname.startsWith("/.well-known/")) return bad(403, "not allowed");
      const r = await fetch(t.toString(), {headers: {accept: "application/json", "user-agent": UA}});
      return new Response(r.body, {status: r.status, headers: {...CORS, "content-type": r.headers.get("content-type") || "application/json"}});
    }
    if (req.method !== "POST") return bad(405, "POST only");
    let target; try { target = new URL(u); } catch { return bad(400, "bad target"); }
    const agent = AGENT_HOSTS.has(target.hostname);
    if (target.protocol !== "https:" || !(HOSTS.has(target.hostname) || agent)) return bad(403, "not a Bubble service");
    const body = await req.text();
    if (body.length > 65536) return bad(413, "too large");
    if (agent && TOKEN_PATHS.test(target.pathname)) {           // OAuth code->token, refresh and client registration for connected agents
      const r = await fetch(target.toString(), {method: "POST", headers: {"content-type": req.headers.get("content-type") || "application/json", "accept": "application/json", "user-agent": UA}, body});
      return new Response(r.body, {status: r.status, headers: {...CORS, "content-type": r.headers.get("content-type") || "application/json"}});
    }
    let rpc; try { rpc = JSON.parse(body); } catch { return bad(400, "not JSON"); }
    if (rpc.jsonrpc !== "2.0" || !METHODS.has(rpc.method)) return bad(400, "not an MCP request");
    const h = {"content-type": "application/json", "accept": req.headers.get("accept") || "application/json, text/event-stream", "user-agent": UA};
    for (const k of ["mcp-session-id", "mcp-protocol-version"]) { const v = req.headers.get(k); if (v) h[k] = v; }
    const auth = req.headers.get("authorization"); if (agent && auth && /^Bearer [\w.~+\/=-]+$/.test(auth)) h.authorization = auth;
    const r = await fetch(target.toString(), {method: "POST", headers: h, body, redirect: "follow"});
    const out = new Headers(CORS); out.set("content-type", r.headers.get("content-type") || "application/json");
    const sid = r.headers.get("mcp-session-id"); if (sid) out.set("mcp-session-id", sid);
    return new Response(r.body, {status: r.status, headers: out});
  }
};
