"""Bubble v0 - user-owned horizontal agent, discovery + invocation proof.

Flow: intent -> capability -> discover (official MCP Registry, live)
      -> trust score -> MCP handshake (tools/list) -> pick tool -> call -> receipt.
Standards used as-is: MCP Registry API v0.1, MCP streamable HTTP (JSON-RPC 2.0).
LLM slot: parse_intent() is rule-based here; a small local model replaces it later.
"""
import json, sys, time, re, datetime
import requests

REGISTRY = "https://registry.modelcontextprotocol.io/v0.1/servers"
UA = {"User-Agent": "bubble-v0/0.1"}

# ---- 1. intent -> capability (LLM slot) ----
CAPS = {
    "flight_status": (["flight", "landed", "on time", "delayed", "status"], ["flight", "airport", "aviation"]),
    "flight_fares":  (["fare", "cheap flight", "ticket price"], ["flight", "fare"]),
}
def parse_intent(text):
    t = text.lower()
    flight_no = re.search(r"\b([a-z0-9]{2})\s?(\d{2,4})\b", t)
    for cap, (keys, queries) in CAPS.items():
        if any(k in t for k in keys):
            return {"capability": cap, "queries": queries,
                    "flight": (flight_no.group(1) + flight_no.group(2)).upper() if flight_no else None}
    return {"capability": None, "queries": [], "flight": None}

# ---- 2. discover (live registry) ----
def discover(queries, per_query=30):
    seen = {}
    for q in queries:
        r = requests.get(REGISTRY, params={"search": q, "limit": per_query}, headers=UA, timeout=20)
        for item in r.json().get("servers", []):
            s = item["server"]; meta = item.get("_meta", {}).get("io.modelcontextprotocol.registry/official", {})
            name = s["name"]
            prev = seen.get(name)
            if prev and prev["version"] >= s.get("version", ""):
                continue
            seen[name] = {"name": name, "title": s.get("title", ""), "description": s.get("description", ""),
                          "version": s.get("version", ""), "remotes": s.get("remotes", []),
                          "updated": meta.get("updatedAt", ""), "is_latest": meta.get("isLatest", True)}
    return list(seen.values())

# ---- 3. trust score (transparent, every point explained) ----
def score(c, words):
    pts, why = 0, []
    if c["remotes"]:
        pts += 3; why.append("+3 hosted (no install on your device)")
    else:
        why.append("+0 needs local install")
    text = (c["title"] + " " + c["description"]).lower()
    hits = sum(w in text for w in words)
    pts += 2 * hits; why.append(f"+{2*hits} matches what you asked ({hits} words)")
    if c["updated"]:
        age = (datetime.datetime.now(datetime.timezone.utc) -
               datetime.datetime.fromisoformat(c["updated"].replace("Z", "+00:00"))).days
        if age <= 60: pts += 2; why.append(f"+2 updated {age} days ago")
        else: why.append(f"+0 last updated {age} days ago")
    if re.match(r"^(com|ai|app|io|net|org)\.[a-z0-9-]+/", c["name"]):
        pts += 1; why.append("+1 publisher namespace tied to a domain (not proof of identity)")
    return pts, why

# ---- 4. MCP streamable HTTP client ----
def _parse(resp):
    ct = resp.headers.get("content-type", "")
    if "text/event-stream" in ct:
        for line in resp.text.splitlines():
            if line.startswith("data:"):
                d = json.loads(line[5:].strip())
                if "result" in d or "error" in d:
                    return d
        return {}
    return resp.json() if resp.text.strip() else {}

class MCP:
    def __init__(self, url):
        self.url, self.sid, self.n = url, None, 0
    def _post(self, method, params=None, notify=False):
        h = {**UA, "Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
        if self.sid: h["Mcp-Session-Id"] = self.sid
        body = {"jsonrpc": "2.0", "method": method}
        if params is not None: body["params"] = params
        if not notify:
            self.n += 1; body["id"] = self.n
        r = requests.post(self.url, json=body, headers=h, timeout=30)
        self.sid = r.headers.get("Mcp-Session-Id", self.sid)
        if notify: return None
        if r.status_code >= 400: raise RuntimeError(f"HTTP {r.status_code}: {r.text[:200]}")
        return _parse(r)
    def connect(self):
        init = self._post("initialize", {"protocolVersion": "2025-06-18", "capabilities": {},
                                         "clientInfo": {"name": "bubble", "version": "0.1"}})
        self._post("notifications/initialized", notify=True)
        return init.get("result", {}).get("serverInfo", {})
    def tools(self):
        return self._post("tools/list", {}).get("result", {}).get("tools", [])
    def call(self, name, args):
        return self._post("tools/call", {"name": name, "arguments": args})

# ---- 5. run ----
def run(text, top=5):
    log = {"request": text, "started": datetime.datetime.now().isoformat(timespec="seconds")}
    intent = parse_intent(text); log["intent"] = intent
    print(f"\nYou: {text}\nBubble understood: capability={intent['capability']} flight={intent['flight']}")
    cands = discover(intent["queries"])
    words = ["flight", "status", "live", "arrival", "track"] if intent["capability"] == "flight_status" else ["fare", "flight", "price"]
    ranked = sorted(((*score(c, words), c) for c in cands), key=lambda x: -x[0])
    print(f"\nDiscovered {len(cands)} servers in the official MCP Registry. Top {top}:")
    for pts, why, c in ranked[:top]:
        print(f"  [{pts:>2}] {c['name']}  - {c['description'][:80]}")
        for w in why: print(f"        {w}")
    log["discovered"] = len(cands); log["shortlist"] = [c["name"] for _, _, c in ranked[:top]]
    attempts = []
    for pts, why, c in ranked[:top]:
        if not c["remotes"]: continue
        url = c["remotes"][0]["url"]
        try:
            m = MCP(url); info = m.connect(); tools = m.tools()
            attempts.append({"server": c["name"], "url": url, "ok": True, "tools": [t["name"] for t in tools]})
            print(f"\nConnected: {c['name']} ({info.get('name','?')}) -> {len(tools)} tools: {[t['name'] for t in tools][:8]}")
            # pick a tool whose schema accepts a flight number
            for t in tools:
                props = (t.get("inputSchema") or {}).get("properties", {})
                key = next((k for k in props if re.search(r"flight|ident|number|callsign", k, re.I)), None)
                if key and intent["flight"] and re.search(r"status|flight|track", t["name"], re.I):
                    print(f"Calling {t['name']}({key}={intent['flight']}) ...")
                    res = m.call(t["name"], {key: intent["flight"]})
                    out = json.dumps(res.get("result", res.get("error")), ensure_ascii=False)[:1200]
                    print("Result:", out)
                    log["executed"] = {"server": c["name"], "tool": t["name"], "args": {key: intent["flight"]}, "result_preview": out[:400]}
                    log["attempts"] = attempts
                    return log
        except Exception as e:
            attempts.append({"server": c["name"], "url": url, "ok": False, "error": str(e)[:160]})
            print(f"\nFailed: {c['name']} -> {str(e)[:120]}")
    log["attempts"] = attempts
    return log

if __name__ == "__main__":
    receipt = run(" ".join(sys.argv[1:]) or "is flight AI2993 on time")
    with open("/home/claude/bubble/receipt.json", "w") as f:
        json.dump(receipt, f, indent=2)
    print("\nReceipt saved: receipt.json")
