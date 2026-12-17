# Builds web/fieldmap.json: for every open agent's tool fields, which of Bubble's slots it means.
# Rerun after each agent census; new agents need this data refresh, not code changes.
# Input: full.json from probe_full.py (each agent's tools/list). Model: EmbeddingGemma 300M, same as on the device.
import json, sys, numpy as np, re
from urllib.parse import urlparse
from llama_cpp import Llama
SLOTS = json.load(open(sys.argv[3])) if len(sys.argv) > 3 and sys.argv[3] else None
SLOTS = SLOTS or {"query": "what the person is searching for: search words, keywords, product, dish or item name",
 "place": "city, area or locality where the person wants it", "from": "starting city or origin of a journey", "to": "destination city of a journey",
 "date": "date of travel, visit or booking", "time": "time of day for the booking or visit", "party": "number of people, guests, travellers or adults",
 "name": "the person's full name", "first_name": "the person's first name", "last_name": "the person's last name or surname",
 "phone": "the person's mobile phone number", "email": "the person's email address", "amount": "amount of money, price or budget in rupees",
 "pincode": "six digit Indian PIN code or postal code", "limit": "how many results to return"}
SCORE, MARGIN = 0.5, 0.1
GUARD = re.compile(r"return|arriv|(^|_)end|until|expir|(^|_)to_?date|min_|max_|_id$|^id$|token|session|province|state", re.I)
m = Llama(model_path=sys.argv[1], embedding=True, n_ctx=512, verbose=False, n_threads=2)
E = lambda s: (lambda v: v / np.linalg.norm(v))(np.array(m.embed(s), dtype=np.float32))
S = {k: E("title: none | text: " + v) for k, v in SLOTS.items()}
out, cache = {}, {}
for a in json.load(open(sys.argv[2])):
    host = urlparse(a["u"]).netloc
    for t in a.get("tools") or []:
        for k, p in ((t.get("inputSchema") or {}).get("properties") or {}).items():
            if GUARD.search(k) or not isinstance(p, dict): continue
            txt = k.replace("_", " ") + (" - " + p["description"][:180] if p.get("description") else "")
            if txt not in cache:
                v = E("task: search result | query: " + txt); sc = sorted(((float(v @ S[s]), s) for s in S), reverse=True)
                cache[txt] = sc[0][1] if sc[0][0] >= SCORE and sc[0][0] - sc[1][0] >= MARGIN else None
            if cache[txt]: out.setdefault(host, {}).setdefault(t["name"], {})[k] = cache[txt]
json.dump({"slots": SLOTS, "score": SCORE, "margin": MARGIN, "map": out}, open(sys.argv[4] if len(sys.argv) > 4 else "fieldmap.json", "w"), separators=(",", ":"))
print(sum(len(f) for h in out.values() for f in h.values()), "fields mapped across", len(out), "agents")
