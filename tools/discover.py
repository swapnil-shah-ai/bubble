"""Live discovery: search the official MCP registry per request, skip servers the census found dead, rank, fetch tools live."""
import json, re, urllib.parse, httpx
import harness2 as H

REG = "https://registry.modelcontextprotocol.io/v0.1/servers"
INDIA = re.compile(r"india|indian|₹|rupee|inr|mumbai|delhi|bangalore|bengaluru|pune|goa|chennai|hyderabad|kolkata|gurgaon|ahmedabad|jaipur", re.I)

def _alive():
    ok = set()
    try:
        for r in json.load(open("census_classified.json")):
            if r.get("cat") in ("open, works now", "sign-in (OAuth)"): ok.add(r["name"])
        for r in json.load(open("redo_ok.json")):
            if r.get("cli_status") == 200 and r.get("cli_init_ok"): ok.add(r["name"])
    except FileNotFoundError: pass
    return ok
ALIVE = _alive()
_tool_cache = {}

# The "what" of a request -> registry search terms. Time and place words are inputs, never search terms.
WHAT = {"bus": ["bus"], "train": ["train", "railway"], "rail": ["train"], "flight": ["flight"], "airline": ["flight"],
        "hotel": ["hotel"], "stay": ["hotel"], "restaurant": ["restaurant"], "food": ["restaurant", "food"],
        "dish": ["restaurant"], "biryani": ["restaurant"], "pizza": ["restaurant"], "cab": ["cab", "taxi"],
        "taxi": ["taxi"], "loan": ["loan", "emi"], "emi": ["emi", "loan"], "sip": ["sip", "mutual fund"],
        "car": ["used car", "car"], "used": ["used car"], "grocery": ["grocery"], "cake": ["cake", "bakery"],
        "bakery": ["bakery"], "carpenter": ["carpenter", "home services"], "repair": ["home services", "repair"],
        "product": ["price"], "price": ["price"], "medicine": ["pharmacy", "medicine"], "doctor": ["doctor"],
        "weather": ["weather"], "status": ["flight status", "tracker"], "landed": ["flight status"], "time": [], "movie": ["movie"], "event": ["events"], "job": ["jobs"], "rent": ["rental"],
        "property": ["property"], "insurance": ["insurance"], "stock": ["stock"], "gold": ["gold price"]}
FOREIGN = re.compile(r"\b(us|usa|u\.s\.|united states|uk|europe|texas|california|canada|australia|cz|sk|brazil|uae|dubai|china|chinese|12306|pakistan|japan|germany|german|france|french|portugal|spain|italy|poland|mexico|singapore|europe|european|toronto|nigeria|kenya)\b", re.I)

import math, collections
def _stem(w):
    return w[:-1] if len(w) > 3 and w.endswith('s') and not w.endswith('ss') else w
def _build_index():
    latest = {}
    for e in json.load(open("registry_all.json")):
        sv = e["server"]
        if e.get("_meta", {}).get("io.modelcontextprotocol.registry/official", {}).get("isLatest", True):
            latest[sv["name"]] = sv
    docs = {n: sv for n, sv in latest.items() if sv.get("remotes") and (not ALIVE or n in ALIVE)}
    toks = {n: set(_stem(w) for w in re.findall(r"[a-z]+", (sv.get("description", "") + " " + n.replace(".", " ").replace("/", " ").replace("-", " ")).lower()))
            for n, sv in docs.items()}
    df = collections.Counter(w for t in toks.values() for w in t)
    return docs, toks, df, len(docs)
DOCS, TOKS, DF, N = _build_index()

def search(q, k=3):
    """Local index over the census of live servers (the registry API only matches names, alphabetically)."""
    qw = H.words(q)
    terms = []
    for w in qw:
        for t in WHAT.get(w, []):
            for p in t.split():
                p = _stem(p)
                if p not in terms: terms.append(p)
    if not terms: return []                      # no recognisable "what" -> never guess a service
    other = [_stem(w) for w in qw if len(w) > 3 and not w.isdigit()]
    scored = []
    for n, tk in TOKS.items():
        hit = sum(math.log(N / (1 + DF[t])) for t in terms if t in tk)
        if terms and hit == 0: continue
        text = DOCS[n].get("description", "").lower()
        head = set(_stem(w) for w in re.findall(r"[a-z]+", text)[:6])   # what the service IS, not what it mentions
        sc = hit * 3 + 3 * sum(1 for t in terms if t in head) + 0.5 * sum(1 for w in other if w in tk) + (4 if INDIA.search(text) else 0) - (4 if FOREIGN.search(text) else 0)
        cc = n.split(".")[0]
        if len(cc) == 2 and cc not in ("in", "ai", "io", "co", "me", "so", "to", "sh", "gg", "fm", "tv", "cc", "ly", "is", "it", "my", "us"[:0]): sc -= 6   # another country's domain
        if re.search(r"[\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]", DOCS[n].get("description", "")): continue  # CJK-only services
        if sc > 0: scored.append((sc, n))
    scored.sort(key=lambda x: -x[0])
    return [(n, DOCS[n]) for sc, n in scored[:k]]

def tools_of(name, url):
    if name in _tool_cache: return _tool_cache[name]
    h = {"Content-Type": "application/json", "Accept": "application/json, text/event-stream"}
    def parse(t):
        if "data:" in t: t = [l[5:] for l in t.splitlines() if l.startswith("data:")][-1]
        return json.loads(t)
    with httpx.Client(timeout=15, follow_redirects=True) as c:
        r = c.post(url, json={"jsonrpc": "2.0", "id": 1, "method": "initialize", "params": {
            "protocolVersion": "2025-06-18", "capabilities": {}, "clientInfo": {"name": "bubble", "version": "0.1"}}}, headers=h)
        if r.status_code != 200: raise RuntimeError(f"needs sign-in or refused ({r.status_code})")
        sid = r.headers.get("mcp-session-id")
        if sid: h["Mcp-Session-Id"] = sid
        c.post(url, json={"jsonrpc": "2.0", "method": "notifications/initialized"}, headers=h)
        tl = parse(c.post(url, json={"jsonrpc": "2.0", "id": 2, "method": "tools/list", "params": {}}, headers=h).text)
    tools = [{"name": t["name"], "description": (t.get("description") or "")[:300], "inputSchema": t.get("inputSchema")}
             for t in tl["result"]["tools"]]
    _tool_cache[name] = tools
    return tools

def candidates(q, k=3):
    """Returns {name: {url, desc, tools}} for up to k live servers, discovered fresh."""
    out = {}
    for n, s in search(q, k=k + 3):
        url = s["remotes"][0]["url"]
        try:
            out[n] = {"url": url, "desc": s.get("description", ""), "tools": tools_of(n, url)}
        except Exception:
            continue
        if len(out) >= k: break
    return out

if __name__ == "__main__":
    import sys
    for n, v in candidates(" ".join(sys.argv[1:])).items():
        print(n, "|", v["desc"][:80], "|", len(v["tools"]), "tools")
