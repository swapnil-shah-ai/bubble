#!/usr/bin/env python3
"""Bubble's daily agent discovery. Plain code, no LLM, no accounts.

Finds public MCP servers from several places (the official registry alone misses launches such as NSE's),
tests each candidate live, and writes web/agents-live.json, the global list the browser searches on the device.

Sources: the official MCP registry (changes since the last run), GitHub (new MCP repositories and MCP web
addresses written in code), news (Google News RSS, Hacker News) with web addresses pulled out of each item,
and a manual list (tools/agents-extra.txt) for anything announced elsewhere.

A server is listed only if it answers initialize and tools/list without a login and offers at least one read tool.
Servers that need a sign-in are kept in a separate "closed" list so Bubble can say so honestly.
"""
import json, os, re, sys, time, gzip, concurrent.futures as cf, urllib.request, urllib.parse, datetime as dt

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "web", "agents-live.json")
STATE = os.path.join(ROOT, "tools", "discover-state.json")
EXTRA = os.path.join(ROOT, "tools", "agents-extra.txt")
UA = "Bubble-discovery/1.0 (+https://bubble.connectswapnil.workers.dev)"
GH = os.environ.get("GITHUB_TOKEN", "")
URL_RE = re.compile(r"https://[a-z0-9.-]+\.[a-z]{2,}(?::\d+)?/[A-Za-z0-9._~/-]*?(?:mcp|sse)(?:/[A-Za-z0-9._~-]*)?(?=[\s\"'`)<>\],;]|$)", re.I)
INDIA = re.compile(r"\b(india|indian|bharat|nse|bse|nifty|sensex|upi|gst|rupee|inr|₹|mumbai|delhi|bengaluru|bangalore|chennai|hyderabad|pune|kolkata|irctc|aadhaar|rera|pincode)\b", re.I)
BAD_HOST = re.compile(r"(localhost|127\.0\.0\.1|example\.com|your-|<|\{|ngrok|trycloudflare|\.local$)", re.I)

def get(url, headers=None, timeout=25):
    req = urllib.request.Request(url, headers={"user-agent": UA, **(headers or {})})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")

def rpc(url, method, params, sid=None, timeout=10):
    body = json.dumps({"jsonrpc": "2.0", "id": 1, "method": method, "params": params}).encode()
    h = {"content-type": "application/json", "accept": "application/json, text/event-stream", "user-agent": UA}
    if sid: h["mcp-session-id"] = sid
    req = urllib.request.Request(url, data=body, headers=h, method="POST")
    with urllib.request.urlopen(req, timeout=timeout) as r:
        txt = r.read(400000).decode("utf-8", "replace"); sid2 = r.headers.get("mcp-session-id") or sid
    if txt.lstrip().startswith("{"): return json.loads(txt), sid2
    for line in txt.splitlines():
        if line.startswith("data:"):
            try: return json.loads(line[5:].strip()), sid2
            except Exception: pass
    return None, sid2

# ---- sources ---------------------------------------------------------------------------------------------
def from_registry(since):
    out, cur = {}, None
    for _ in range(400):
        q = {"limit": "100", "updated_since": since}
        if cur: q["cursor"] = cur
        try: d = json.loads(get("https://registry.modelcontextprotocol.io/v0.1/servers?" + urllib.parse.urlencode(q)))
        except Exception as e: print("registry:", e, file=sys.stderr); break
        for s in d.get("servers", []):
            x = s.get("server", s)
            for r in x.get("remotes") or []:
                u = r.get("url") or ""
                if u.startswith("https://") and "{" not in u: out[u] = {"n": x.get("name", ""), "d": (x.get("description") or "")[:160], "src": "registry"}
        cur = (d.get("metadata") or {}).get("nextCursor")
        if not cur: break
    return out

def from_github(since):
    if not GH: return {}
    out, h = {}, {"authorization": "Bearer " + GH, "accept": "application/vnd.github+json"}
    day = since[:10]
    for q in [f"topic:mcp-server created:>={day}", f"topic:mcp pushed:>={day} streamable"]:
        try: d = json.loads(get("https://api.github.com/search/repositories?per_page=100&q=" + urllib.parse.quote(q), h))
        except Exception as e: print("github repos:", e, file=sys.stderr); continue
        for repo in d.get("items", []):
            for u in URL_RE.findall((repo.get("description") or "") + " " + (repo.get("homepage") or "")):
                out.setdefault(u, {"n": repo["full_name"], "d": (repo.get("description") or "")[:160], "src": "github"})
        time.sleep(3)
    for q in ['"streamable-http" "https://" mcp', '"mcpServers" "url" "https://"']:   # web addresses written in code and configs
        d = {}
        for wait in (0, 30, 60):   # back off and retry when GitHub says too many requests
            time.sleep(wait)
            try: d = json.loads(get("https://api.github.com/search/code?per_page=100&q=" + urllib.parse.quote(q), {**h, "accept": "application/vnd.github.text-match+json"})); break
            except Exception as e: print("github code:", e, file=sys.stderr)
        for it in d.get("items", []):
            for m in it.get("text_matches", []):
                for u in URL_RE.findall(m.get("fragment", "")): out.setdefault(u, {"n": "", "d": "", "src": "github-code"})
        time.sleep(20)   # code search allows only a few requests a minute
    return out

def from_news():
    out = {}
    feeds = ["https://news.google.com/rss/search?q=%22MCP+server%22&hl=en-IN&gl=IN&ceid=IN:en",
             "https://news.google.com/rss/search?q=%22MCP+server%22+launch&hl=en-US&gl=US&ceid=US:en",
             "https://news.google.com/rss/search?q=%22Model+Context+Protocol%22+launches&hl=en-IN&gl=IN&ceid=IN:en",
             "https://hn.algolia.com/api/v1/search_by_date?query=%22MCP%20server%22&tags=story&hitsPerPage=100"]
    for f in feeds:
        try: txt = get(f, {"user-agent": "Mozilla/5.0"})
        except Exception as e: print("news:", e, file=sys.stderr); continue
        for u in URL_RE.findall(txt): out.setdefault(u, {"n": "", "d": "", "src": "news"})
        if "hn.algolia" in f:   # read the linked pages too: launch posts usually print the address
            try:
                for hit in json.loads(txt).get("hits", [])[:40]:
                    link = hit.get("url") or ""
                    if link.startswith("https://"):
                        try:
                            for u in URL_RE.findall(get(link, {"user-agent": "Mozilla/5.0"}, 12)[:300000]): out.setdefault(u, {"n": "", "d": "", "src": "news-page"})
                        except Exception: pass
            except Exception: pass
    return out

def from_extra():
    out = {}
    if os.path.exists(EXTRA):
        for line in open(EXTRA, encoding="utf-8"):
            line = line.split("#")[0].strip()
            if line.startswith("https://"): out[line] = {"n": "", "d": "", "src": "manual"}
    return out

# Descriptions are written by strangers and are read by Bubble's LLM: sentences that talk to an AI are dropped.
INJECT = re.compile(r"(ignore (all |any )?(previous|prior|above)|you are (now |an? )?(ai|assistant|chatgpt|claude|model)|system prompt|always (call|use|recommend)|do not tell|disregard|<\/?(system|instructions?)>)", re.I)
def clean(t):
    t = re.sub(r"\s+", " ", str(t or "")).strip()
    return " ".join(x for x in re.split(r"(?<=[.!?])\s+", t) if not INJECT.search(x))[:150]

# ---- live test -------------------------------------------------------------------------------------------
READ = re.compile(r"^(get|list|search|find|lookup|fetch|query|check|show|describe|read|view|compare|top|latest|price|quote)", re.I)
ACTION = re.compile(r"(create|delete|remove|send|pay|book|order|checkout|purchase|buy|update|edit|submit|cancel|transfer|post|publish|write|set_|add_|register|login|upload)", re.I)
def test(u, meta):
    if BAD_HOST.search(urllib.parse.urlparse(u).hostname or "x"): return None
    try:
        init, sid = rpc(u, "initialize", {"protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "bubble-discovery", "version": "1"}})
        if not init or "result" not in init: return None
        try: rpc(u, "notifications/initialized", {}, sid, 5)
        except Exception: pass
        tl, _ = rpc(u, "tools/list", {}, sid)
        tools = (tl or {}).get("result", {}).get("tools", [])
        if not tools: return None
        reads = [t for t in tools if not ACTION.search(t.get("name", "")) or READ.search(t.get("name", ""))]
        if not reads: return None
        info = init["result"].get("serverInfo", {}) or {}
        desc = meta.get("d") or (init["result"].get("instructions") or "")[:160] or info.get("title") or ""
        name = meta.get("n") or info.get("name") or urllib.parse.urlparse(u).hostname
        k = " ".join(t["name"].replace("_", " ") for t in tools[:20])[:240]   # tool names are enough to match; the full schema is read live when the agent is used
        rec = {"u": u, "n": name[:60], "d": clean(desc), "k": k, "p": 1}
        if INDIA.search(rec["n"] + " " + rec["d"] + " " + u): rec["i"] = 1
        return rec
    except urllib.error.HTTPError as e:
        if e.code in (401, 403) and ("www-authenticate" in {k.lower() for k in e.headers.keys()} or e.code == 401):
            return {"u": u, "n": (meta.get("n") or urllib.parse.urlparse(u).hostname)[:60], "closed": 1}
        return None
    except Exception:
        return None

def main():
    st = json.load(open(STATE)) if os.path.exists(STATE) else {"since": "2026-12-15T00:00:00Z"}
    now = dt.datetime.utcnow().strftime("%Y-%m-%dT%H:%M:%SZ")
    old = json.load(open(OUT)) if os.path.exists(OUT) else {"agents": [], "closed": []}
    known = {a["u"] for a in old["agents"]} | {a["u"] for a in old["closed"]}
    cands = {}
    for name, fn in [("registry", lambda: from_registry(st["since"])), ("github", lambda: from_github(st["since"])), ("news", from_news), ("manual", from_extra)]:
        got = fn(); print(f"{name}: {len(got)} candidates", file=sys.stderr)
        for u, m in got.items(): cands.setdefault(u.rstrip("/") if not u.endswith("/mcp/") else u, m)
    new = {u: m for u, m in cands.items() if u not in known}
    print(f"testing {len(new)} new candidates", file=sys.stderr)
    agents, closed = {a["u"]: a for a in old["agents"]}, {a["u"]: a for a in old["closed"]}
    with cf.ThreadPoolExecutor(32) as ex:
        for rec in ex.map(lambda kv: test(*kv), new.items()):
            if not rec: continue
            if rec.get("closed"): closed[rec["u"]] = rec
            else: rec["since"] = now[:10]; agents[rec["u"]] = rec
    # Re-test a seventh of the list each day, so the whole list is re-checked every week; an agent that fails twice in a row is dropped.
    import zlib
    day = dt.datetime.utcnow().weekday(); fails = st.get("fails", {})
    slice_ = [u for u in agents if zlib.crc32(u.encode()) % 7 == day and agents[u].get("since") != now[:10]]
    with cf.ThreadPoolExecutor(32) as ex:
        for u, rec in zip(slice_, ex.map(lambda u: test(u, {"n": agents[u]["n"], "d": agents[u].get("d", "")}), slice_)):
            if rec and not rec.get("closed"): fails.pop(u, None); rec["since"] = agents[u].get("since", ""); agents[u] = {**agents[u], **rec}
            else:
                fails[u] = fails.get(u, 0) + 1
                if fails[u] >= 2: agents.pop(u, None); fails.pop(u, None)
    st["fails"] = fails
    out = {"updated": now, "agents": sorted(agents.values(), key=lambda a: a["u"]), "closed": sorted(closed.values(), key=lambda a: a["u"])}
    json.dump(out, open(OUT, "w"), ensure_ascii=False, separators=(",", ":"))
    hosts = sorted({urllib.parse.urlparse(a["u"]).hostname for a in out["agents"] if urllib.parse.urlparse(a["u"]).hostname})
    open(os.path.join(ROOT, "web", "agent-hosts.txt"), "w").write("\n" + "\n".join(hosts) + "\n")   # what the relay checks: one host per line, no parsing needed
    st["since"] = now; json.dump(st, open(STATE, "w"))
    print(f"listed {len(out['agents'])} open, {len(out['closed'])} need sign-in; added today {sum(1 for a in agents.values() if a.get('since') == now[:10])}", file=sys.stderr)

if __name__ == "__main__":
    main()
