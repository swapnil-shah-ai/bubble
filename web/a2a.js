// A2A client (agent-to-agent): find an agent by its card, hand it a task, handle its questions.
// Bubble is only a client: it talks to other companies' agents; it does not need to be one.
export async function fetchCard(origin, fetcher = (u, o) => fetch(u, o)) {
  for (const p of ["/.well-known/agent-card.json", "/.well-known/agent.json"]) {
    try { const r = await fetcher(origin.replace(/\/$/, "") + p, {headers: {accept: "application/json"}});
      if (r.ok) { const c = await r.json(); if (c && (c.url || c.supportedInterfaces) && c.name) return c; } } catch {}
  }
  return null;
}
const endpoint = c => c.url || c.supportedInterfaces?.find(i => /jsonrpc/i.test(i.protocolBinding || i.transport || ""))?.url || c.supportedInterfaces?.[0]?.url;
const textOf = parts => (parts || []).map(p => p.text ?? (p.kind === "data" || p.data ? JSON.stringify(p.data) : "")).filter(Boolean).join("\n");

export class A2A {
  constructor(card, fetcher = (u, o) => fetch(u, o)) { this.card = card; this.url = endpoint(card); this.fetch = fetcher; this.taskId = null; this.contextId = null; }
  needsSignIn() { return !!(this.card.security?.length || Object.keys(this.card.securitySchemes || {}).length); }
  async rpc(method, params) {
    const r = await this.fetch(this.url, {method: "POST", headers: {"content-type": "application/json", accept: "application/json"},
      body: JSON.stringify({jsonrpc: "2.0", id: Date.now(), method, params})});
    return r.json();
  }
  // send a task (or an answer to the agent's question); returns {state, text, ask, done}
  async send(text) {
    const message = {role: "user", kind: "message", messageId: (crypto.randomUUID?.() || String(Math.random())), parts: [{kind: "text", text}]};
    if (this.taskId) message.taskId = this.taskId; if (this.contextId) message.contextId = this.contextId;
    let j = await this.rpc("message/send", {message});
    if (j.error?.code === -32601) j = await this.rpc("SendMessage", {message: {...message, role: "ROLE_USER", content: message.parts}});   // newer spec name
    if (j.error) return {state: "failed", text: j.error.message || "agent error", done: true};
    const res = j.result?.task || j.result?.message || j.result;
    if (res?.kind === "message" || res?.role) return {state: "completed", text: textOf(res.parts || res.content), done: true};
    this.taskId = res.id || this.taskId; this.contextId = res.contextId || this.contextId;
    const state = String(res.status?.state || "").toLowerCase().replace(/^task_state_/, "").replace(/_/g, "-");
    const status = textOf(res.status?.message?.parts);
    const out = textOf((res.artifacts || []).flatMap(a => a.parts || []));
    if (state === "input-required") return {state, text: status || "The app needs more detail.", ask: true, done: false};
    if (state === "auth-required") return {state, text: "This app needs you to sign in first.", done: true};
    return {state, text: out || status, done: ["completed", "failed", "canceled", "cancelled", "rejected"].includes(state)};
  }
}
