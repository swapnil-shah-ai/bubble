import json, sys, urllib.request, concurrent.futures as cf, re
# Probes each registry remote: open (no key)? tools? browser-callable (CORS)? Read-only probes only: initialize, tools/list, OPTIONS.
ORIGIN = "https://bubble.connectswapnil.workers.dev"
def req(url, method="POST", body=None, headers=None, t=15):
    h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream", "User-Agent": "bubble-sweep/2.0"}
    h.update(headers or {})
    r = urllib.request.Request(url, data=json.dumps(body).encode() if body else None, headers=h, method=method)
    with urllib.request.urlopen(r, timeout=t) as x:
        return x.status, dict(x.headers), x.read(400000).decode("utf8", "replace")
def jparse(t):
    for line in t.splitlines()[::-1]:
        if line.startswith("data:"):
            try: return json.loads(line[5:])
            except: pass
    try: return json.loads(t)
    except: m = re.search(r"\{.*\}", t, re.S); return json.loads(m.group(0)) if m else {}
def probe(s):
    url = s["remotes"][0]["url"]; o = {"name": s["name"], "url": url, "desc": (s.get("description") or "")[:200], "web": s.get("websiteUrl")}
    if "{" in url: o["status"] = "templated"; return o
    try:
        st, hd, tx = req(url, body={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "bubble", "version": "2"}}})
        sid = hd.get("mcp-session-id") or hd.get("Mcp-Session-Id")
        h = {"MCP-Protocol-Version": "2025-06-18"};
        if sid: h["Mcp-Session-Id"] = sid
        try: req(url, body={"jsonrpc": "2.0", "method": "notifications/initialized"}, headers=h, t=8)
        except Exception: pass
        st, hd, tx = req(url, body={"jsonrpc": "2.0", "id": 2, "method": "tools/list"}, headers=h)
        d = jparse(tx); tools = d.get("result", {}).get("tools")
        if tools is None: o["status"] = "no-tools:" + json.dumps(d.get("error", {}))[:120]; return o
        o["status"] = "open"; o["tools"] = [{"n": x["name"], "d": (x.get("description") or "")[:160], "ro": (x.get("annotations") or {}).get("readOnlyHint")} for x in tools]
    except urllib.error.HTTPError as e: o["status"] = f"http{e.code}"; return o
    except Exception as e: o["status"] = "err:" + type(e).__name__; return o
    try:
        st, hd, tx = req(url, "OPTIONS", headers={"Origin": ORIGIN, "Access-Control-Request-Method": "POST", "Access-Control-Request-Headers": "content-type"}, t=10)
        hl = {k.lower(): v for k, v in hd.items()}; o["cors"] = hl.get("access-control-allow-origin"); o["cors_hdrs"] = hl.get("access-control-allow-headers", "")[:300]
    except Exception as e: o["cors"] = None
    return o
if __name__ == "__main__":
    S = [s for s in json.load(open(sys.argv[1])) if s.get("remotes")]
    seen = set(); S = [s for s in S if not (s["remotes"][0]["url"] in seen or seen.add(s["remotes"][0]["url"]))]
    print("unique remotes", len(S), flush=True)
    with open(sys.argv[2], "w") as f, cf.ThreadPoolExecutor(int(__import__("os").environ.get("W","48"))) as ex:
        for i, o in enumerate(ex.map(probe, S)):
            f.write(json.dumps(o) + "\n")
            if i % 500 == 0: print(i, flush=True)
