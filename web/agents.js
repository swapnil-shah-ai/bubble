// Vertical agents Bubble can work with. "connect" = the user logs in once on the app's own page (OTP), like opening the app;
// the access stays only on this device. Open agents need no login.
import { MCP } from "./bubble.js";

const HERE = () => (typeof location !== "undefined" ? location.origin : "http://localhost:8770");
const LOCAL = () => /^http:\/\/(localhost|127\.0\.0\.1)/.test(HERE());
export const AGENTS = [
  {id: "zomato", name: "Zomato", url: "https://mcp-server.zomato.com/mcp", does: ["food"], login: true, localOnly: true},          // Zomato only lets approved apps log in today
  {id: "swiggy", name: "Swiggy", url: "https://mcp.swiggy.com/food", does: ["food"], login: true, localOnly: true},          // live site waits for Swiggy's approval
  {id: "instamart", name: "Swiggy Instamart", url: "https://mcp.swiggy.com/im", does: ["grocery"], login: true, localOnly: true, authAs: "swiggy"},
  {id: "paytm", name: "Paytm Travel", url: "https://travel.paytm.com/mcp/mcp", does: ["flight", "bus"], login: false, relay: true},
  {id: "yaanmitra", name: "Yaanmitra", url: "https://yaanmitra.in/mcp", does: ["train"], login: false, relay: true},
  {id: "indiarestros", name: "IndiaRestros", url: "https://indiarestros.com/mcp", does: ["dishes"], login: false, relay: true},
  {id: "cheapest", name: "CheapestInIndia", url: "https://mcp.cheapestinindia.com/mcp", does: ["shopping"], login: false, relay: true},
  {id: "cleartrip", name: "Cleartrip", url: "https://mcp.cleartrip.com/mcp", does: ["flight", "hotel"], login: true, localOnly: true},
  {id: "kite", name: "Zerodha Kite", url: "https://mcp.kite.trade/mcp", does: ["stocks"], login: true},
  {id: "upstox", name: "Upstox", url: "https://mcp.upstox.com/mcp", does: ["stocks"], login: true},
];
export const usable = a => !a.localOnly || LOCAL();
export const forNeed = need => AGENTS.filter(a => a.does.includes(need) && usable(a));

// ---- storage (this device only)
let store = {getItem: () => null, setItem: () => {}, removeItem: () => {}};
export function useStore(s) { store = s; }
const K = id => "bubble.agent." + id;
const get = id => { try { return JSON.parse(store.getItem(K(id))) || {}; } catch { return {}; } };
const put = (id, v) => store.setItem(K(id), JSON.stringify(v));
const authId = a => a.authAs || a.id;
export const connected = a => !a.login || !!get(authId(a)).token;
export function disconnect(a) { put(authId(a), {}); }

// ---- small helpers
let RELAY = "";
export function setRelay(r) { RELAY = r; }
async function jfetch(url, opts = {}, viaRelay) {
  const u = viaRelay && RELAY ? `${RELAY}?u=${encodeURIComponent(url)}` : url;
  try { return await fetch(u, opts); }
  catch (e) { if (!viaRelay && RELAY) return jfetch(url, opts, true); throw e; }   // browser blocked: go through relay
}
const b64u = buf => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const rand = n => b64u(crypto.getRandomValues(new Uint8Array(n)));
const origin = u => new URL(u).origin;

async function discover(a) {
  const base = origin(a.url); let prm = {};
  for (const p of [`/.well-known/oauth-protected-resource${new URL(a.url).pathname}`, "/.well-known/oauth-protected-resource"]) {
    try { const r = await jfetch(base + p); if (r.ok) { prm = await r.json(); break; } } catch {}
  }
  const as = (prm.authorization_servers || [base])[0].replace(/\/$/, "");
  for (const p of ["/.well-known/oauth-authorization-server", "/.well-known/openid-configuration"]) {
    const asOrigin = origin(as), path = new URL(as).pathname.replace(/\/$/, "");
    for (const u of [asOrigin + p + path, as + p]) { try { const r = await jfetch(u); if (r.ok) return {...(await r.json()), scopes: prm.scopes_supported, resource: prm.resource}; } catch {} }
  }
  throw new Error(`${a.name} didn't say how to log in`);
}

// Step 1 of connect: register Bubble with the app (once), then send the user to the app's own login page.
export async function startConnect(a, back = "/") {
  const id = authId(a), redirect = HERE() + "/connect.html", meta = await discover(a);
  let s = get(id);
  if (!s.client || s.redirect !== redirect) {
    const r = await jfetch(meta.registration_endpoint, {method: "POST", headers: {"content-type": "application/json"},
      body: JSON.stringify({client_name: "Bubble", redirect_uris: [redirect], grant_types: ["authorization_code", "refresh_token"], response_types: ["code"], token_endpoint_auth_method: "none"})});
    const j = await r.json().catch(() => ({}));
    if (!j.client_id) throw new Error(j.error === "invalid_redirect_uri" ? `${a.name} hasn't approved Bubble's web address yet` : `${a.name} refused to register Bubble (${r.status})`);
    s = {client: j.client_id, secret: j.client_secret, redirect};
  }
  const verifier = rand(48), state = rand(16);
  const challenge = b64u(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier)));
  put(id, {...s, verifier, state, token_url: meta.token_endpoint, back});
  store.setItem("bubble.connecting", id);
  const scope = (meta.scopes || meta.scopes_supported || []).filter(x => /tools|read|write|offline/.test(x)).join(" ");
  const q = new URLSearchParams({response_type: "code", client_id: s.client, redirect_uri: redirect, code_challenge: challenge, code_challenge_method: "S256", state, ...(scope ? {scope} : {}), resource: meta.resource || a.url});
  return `${meta.authorization_endpoint}?${q}`;
}

// Step 2 (on connect.html): exchange the code for this device's access.
export async function finishConnect(params) {
  const id = store.getItem("bubble.connecting"); const s = get(id);
  if (!id || !s.state) throw new Error("No login was in progress");
  if (params.get("error")) throw new Error(params.get("error_description") || params.get("error"));
  if (params.get("state") !== s.state) throw new Error("Login check failed - please try again");
  const body = new URLSearchParams({grant_type: "authorization_code", code: params.get("code"), redirect_uri: s.redirect, client_id: s.client, code_verifier: s.verifier});
  if (s.secret) body.set("client_secret", s.secret);
  const r = await jfetch(s.token_url, {method: "POST", headers: {"content-type": "application/x-www-form-urlencoded"}, body});
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error(`Login didn't complete (${r.status} ${j.error || ""})`);
  put(id, {client: s.client, secret: s.secret, redirect: s.redirect, token_url: s.token_url, token: j.access_token, refresh: j.refresh_token, exp: Date.now() + (j.expires_in || 3600) * 1000});
  store.setItem("bubble.connecting", ""); return {id, back: s.back || "/"};
}

async function token(a) {
  const id = authId(a), s = get(id);
  if (!s.token) return null;
  if (s.exp && Date.now() > s.exp - 60000 && s.refresh) {
    const body = new URLSearchParams({grant_type: "refresh_token", refresh_token: s.refresh, client_id: s.client}); if (s.secret) body.set("client_secret", s.secret);
    try { const j = await (await jfetch(s.token_url, {method: "POST", headers: {"content-type": "application/x-www-form-urlencoded"}, body})).json();
      if (j.access_token) put(id, {...s, token: j.access_token, refresh: j.refresh_token || s.refresh, exp: Date.now() + (j.expires_in || 3600) * 1000}); } catch {}
  }
  return get(id).token;
}

// A live session with one agent.
export class Agent {
  constructor(a) { this.a = a; this.m = new MCP({u: a.url, p: false}, RELAY); this.m.viaRelay = !!a.relay && !!RELAY; this.ready = null; this.list = null; }
  async open() {
    if (!this.ready) this.ready = (async () => {
      const t = this.a.login ? await token(this.a) : null;
      if (this.a.login && !t) throw Object.assign(new Error(`Connect ${this.a.name} first`), {needsLogin: true});
      this.m.auth = t; await this.m.init(); this.list = await this.m.tools();
    })().catch(e => { this.ready = null; if (/401|refused \(401\)/.test(e.message)) { disconnect(this.a); e.needsLogin = true; } throw e; });
    return this.ready;
  }
  tool(re) { return (this.list || []).find(t => re.test(t.name)); }
  async call(name, args) {
    const raw = await this.m.call(name, args);
    if (/^ERROR:/.test(raw)) throw new Error(raw.slice(7, 300));
    try { return JSON.parse(raw); } catch { return raw; }
  }
}
