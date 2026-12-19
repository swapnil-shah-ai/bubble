# Bubble LLM evaluation v2: the model reasons and returns one JSON action (an operation, not arithmetic); the harness
# executes it against the results and grades the outcome. This is the shipping design: LLM decides, code acts and checks.
import json, re, sys, time, os
from llama_cpp import Llama, LlamaRAMCache
T = lambda n, d, a, dur, c, s, p: {"name": n, "departs": d, "arrives": a, "duration_min": dur, "class": c, "status": s, "price": p}
F = lambda n, d, a, dur, st, p: {"name": n, "departs": d, "arrives": a, "duration_min": dur, "stops": st, "price": p}
P = lambda b, ar, sq, r, flag="": {"bhk": b, "area": ar, "carpet_sqft": sq, "rent": r, **({"warning": flag} if flag else {})}
CTX = {
"trains": ("trains Mumbai to Ahmedabad tomorrow", "the train agent", [T("Dadar JU Express", "00:15", "08:30", 495, "SL", "WL 90", 305), T("Shatabdi Express", "06:20", "12:40", 380, "CC", "WL 80", 1400),
  T("Suryanagari Express", "13:25", "20:25", 420, "SL", "AVL 12", 335), T("Karnavati Express", "13:55", "20:50", 415, "2S", "WL 24", 200), T("Gujarat Mail", "22:00", "05:45", 465, "3A", "RAC 7", 790),
  T("Vande Bharat Express", "15:45", "21:15", 330, "CC", "AVL 40", 1385), T("Shanti Express", "23:00", "08:20", 560, "SL", "WL 52", 330)]),
"flights": ("flights Mumbai to Goa tomorrow", "the flight agent", [F("IndiGo 6E 2268", "23:25", "00:40", 75, 0, 5877), F("Air India Express IX 1051", "20:35", "22:00", 85, 0, 6397),
  F("Akasa QP 1121", "06:10", "09:55", 225, 1, 5420), F("IndiGo 6E 553", "09:00", "10:15", 75, 0, 7120), F("SpiceJet SG 211", "14:30", "18:40", 250, 1, 4990)]),
"flats": ("2 or 3 bhk for rent in Andheri West", "the rental agent", [P(2, "Lokhandwala", 850, 65000), P(1, "Four Bungalows", 500, 38000),
  P(2, "Versova", 900, 22000, "rent far below what similar flats nearby ask"), P(3, "Oshiwara", 1200, 95000), P(1, "DN Nagar", 450, 35000)])}
ONE = lambda i, *names: ("one", i, [n.lower() for n in names])
CASES = [
 ("trains", "which is the cheapest?", ONE(4, "karnavati")), ("trains", "fast wala", ONE(6, "vande")),
 ("trains", "just give me CC and 3A", ("set", {2, 5, 6})), ("trains", "only AC ones", ("set", {2, 5, 6})),
 ("trains", "kis mein seat hai", ("anyof", [("set", {3, 6}), ("names", ["suryanagari", "vande"])])),
 ("trains", "what's the refund policy?", ("ask_agent",)), ("trains", "can I cancel a waitlisted ticket and get my money back?", ("ask_agent",)),
 ("trains", "is there wifi on the train", ("ask_agent",)),
 ("trains", "which one is most comfortable?", ("ac_only", {2, 5, 6}, ["shatabdi", "gujarat mail", "vande"], ["karnavati", "dadar", "shanti", "suryanagari"])),
 ("trains", "same for sunday", ("new", ["sunday", "ahmedabad"])), ("trains", "and from pune?", ("new", ["pune", "ahmedabad"])),
 ("trains", "what about buses", ("new", ["bus"])), ("trains", "compare 1 and 3", ("cmp", {1, 3}, ["dadar", "suryanagari"])),
 ("trains", "trains leaving after 1 pm", ("set", {3, 4, 5, 6, 7})), ("trains", "overnight wali dikhao", ("setin", [{1, 5, 7}, {5, 7}])),
 ("trains", "mummy ke liye kaunsa theek rahega? she is 70", ("anyof", [("ac_only", {2, 5, 6}, ["shatabdi", "vande", "gujarat mail"], ["karnavati", "dadar", "shanti", "suryanagari"]), ("clarify",)])),
 ("trains", "what is RAC", ("names", ["cancel"])), ("trains", "ok thanks", ("plain",)),
 ("trains", "sabse sasta AC wala", ONE(5, "gujarat mail")), ("trains", "which has confirmed seats in AC", ONE(6, "vande")),
 ("flights", "non-stop only", ("set", {1, 2, 4})), ("flights", "cheapest non-stop", ONE(1, "2268")),
 ("flights", "how much baggage can I carry?", ("ask_agent",)), ("flights", "which leaves earliest in the morning", ONE(3, "akasa")),
 ("flights", "1 aur 2 mein kya fark hai", ("cmp", {1, 2}, ["indigo", "air india"])), ("flights", "hotels in goa", ("new", ["hotel", "goa"])),
 ("flights", "return on monday", ("new", ["goa", "mumbai", "monday"])), ("flights", "any morning non-stop?", ("anyof", [ONE(4, "553"), ("set", {4})])),
 ("flights", "is the 1 stop one worth it for 900 rupees less?", ("plain",)),
 ("flats", "why is 3 so cheap?", ("names_any", ["below", "caution", "scam", "suspicious", "visit", "careful", "verify", "warning"])),
 ("flats", "under 40k", ("set", {2, 3, 5})), ("flats", "is 2 pet friendly?", ("ask_agent",)),
 ("flats", "2 bhk only", ("set", {1, 3})), ("flats", "which is the biggest", ONE(4, "oshiwara")),
 ("flats", "how far is 1 from the station", ("anyof", [("ask_agent",), ("clarify",)])), ("flats", "flats in powai instead", ("new", ["powai"])),
 ("flats", "kya 3 lena safe hai?", ("names_any", ["below", "caution", "scam", "suspicious", "visit", "careful", "verify", "risk", "warning"])),
]
SYS = """You are Bubble, a personal agent on the user's own device. The user is looking at numbered results (JSON) that a company's agent returned for their last request. Read their new message and reply with exactly one JSON action. Bubble's code carries it out, so don't do arithmetic yourself:
- {"action":"pick","by":<field>,"order":"lowest"|"highest","where":[conditions]} - the user wants the single best result by some field (cheapest = lowest price, fastest = lowest duration_min, biggest = highest carpet_sqft, earliest = lowest departs).
- {"action":"filter","where":[conditions]} - the user wants to see only some results. A condition is {"field":..., "op":"eq"|"in"|"lt"|"gt", "value":...}. Times are "HH:MM".
- {"action":"compare","items":[n,n]} - compare two results by their numbers.
- {"action":"answer","text":...} - explain, advise or define, from the results only, 1-2 short sentences, in the user's language (English or Hinglish). Never state a price, time or number that is not in the results.
- {"action":"ask_agent","question":...} - the question is about these results but the answer isn't in them (policies, refunds, amenities, baggage, rules). It goes to the same company's agent.
- {"action":"new_search","query":...} - the user wants something different (another date, route, place or category). Write the full new request, carrying over what still applies.
- {"action":"clarify","text":...} - too unclear to act on.
Train classes 1A, 2A, 3A and CC are AC; SL and 2S are not. Status AVL = seats available, WL = waitlisted, RAC = can board and share a berth."""
FEW = """
Examples (other results, same rules):
- "lowest fare?" -> {"action":"pick","by":"price","order":"lowest"}
- "only sleeper" -> {"action":"filter","where":[{"field":"class","op":"in","value":["SL"]}]}
- "AC wale with seats" -> {"action":"filter","where":[{"field":"class","op":"in","value":["1A","2A","3A","CC"]},{"field":"status","op":"in","value":["AVL"]}]}
- "shortest flight with no stops" -> {"action":"pick","by":"duration_min","order":"lowest","where":[{"field":"stops","op":"eq","value":0}]}
- "what's the cancellation fee?" -> {"action":"ask_agent","question":"What is the cancellation fee for these bookings?"}
- "same but next friday" -> {"action":"new_search","query":"<last request> next friday"}
- "2 vs 4" -> {"action":"compare","items":[2,4]}
- "what does CNF mean" -> {"action":"answer","text":"CNF means your seat is confirmed."}
- "ok great" -> {"action":"answer","text":"Glad to help."}"""
if os.environ.get("FEWSHOT"): SYS = SYS + FEW
COND = {"type": "object", "properties": {"field": {"type": "string"}, "op": {"type": "string", "enum": ["eq", "in", "lt", "gt"]}, "value": {"anyOf": [{"type": "string"}, {"type": "number"}, {"type": "array", "items": {"anyOf": [{"type": "string"}, {"type": "number"}]}}]}}, "required": ["field", "op", "value"]}
SCHEMA = {"type": "object", "properties": {"action": {"type": "string", "enum": ["pick", "filter", "compare", "answer", "ask_agent", "new_search", "clarify"]},
  "by": {"type": "string"}, "order": {"type": "string", "enum": ["lowest", "highest"]}, "where": {"type": "array", "items": COND},
  "items": {"type": "array", "items": {"type": "integer"}}, "text": {"type": "string"}, "question": {"type": "string"}, "query": {"type": "string"}}, "required": ["action"]}
def cond_ok(it, c):
    f, op, v = c.get("field"), c.get("op"), c.get("value"); x = it.get(f)
    if x is None and f == "status": x = it.get("status")
    if x is None: return False
    sx = str(x).lower(); vs = [str(y).lower() for y in (v if isinstance(v, list) else [v])]
    if op == "eq": return sx == vs[0] or (f == "status" and sx.split()[0] == vs[0].split()[0])
    if op == "in": return sx in vs or (f == "status" and sx.split()[0] in [y.split()[0] for y in vs])
    try: a, b = (float(x), float(v)) if not isinstance(x, str) else (x, str(v))
    except Exception: return False
    return a < b if op == "lt" else a > b
def execute(out, items):
    a = out.get("action"); idx = list(range(1, len(items) + 1))
    sel = lambda: [i for i in idx if all(cond_ok(items[i - 1], c) for c in (out.get("where") or []) if isinstance(c, dict))]
    if a == "pick":
        c = sel(); by = out.get("by")
        c = [i for i in c if isinstance(items[i - 1].get(by), (int, float, str))]
        if not c: return None
        return ("one", (max if out.get("order") == "highest" else min)(c, key=lambda i: items[i - 1][by]))
    if a == "filter": return ("set", set(sel()))
    if a == "compare": return ("cmp", set(out.get("items") or []))
    return (a, None)
def nums(s): return {x.replace(",", "") for x in re.findall(r"\d[\d,]*", s)}
def grounded(t, items, q):
    have = set(); [have.update(nums(json.dumps(it))) for it in items]; have |= nums(q)
    for it in items:
        for k in ("departs", "arrives"):
            if k in it: have |= set(it[k].lstrip("0").split(":")) | {it[k].split(":")[0]}
    return all(n in have or int(n) <= 10 for n in nums(t))
def check(out, spec, items, q):
    k = spec[0]; r = execute(out, items); t = (out.get("text") or "").lower()
    if k == "anyof": return any(check(out, s, items, q) for s in spec[1])
    ans = out.get("action") == "answer" and grounded(t, items, q)
    if k == "one": return r == ("one", spec[1]) or (ans and all(n in t for n in spec[2]))
    if k == "set": return r == ("set", spec[1])
    if k == "setin": return r is not None and r[0] == "set" and r[1] in spec[1]
    if k == "cmp": return r == ("cmp", spec[1]) or (ans and all(n in t for n in spec[2]))
    if k == "ac_only": return (r is not None and r[0] == "one" and r[1] in spec[1]) or (r is not None and r[0] == "set" and r[1] and r[1] <= spec[1]) or (ans and any(n in t for n in spec[2]) and not any(n in t for n in spec[3]))
    if k == "names": return ans and all(n in t for n in spec[1])
    if k == "names_any": return ans and any(n in t for n in spec[1])
    if k == "plain": return ans
    if k == "ask_agent": return out.get("action") == "ask_agent" and len(out.get("question") or "") > 3
    if k == "new": return out.get("action") == "new_search" and all(w in (out.get("query") or "").lower() for w in spec[1])
    if k == "clarify": return out.get("action") == "clarify"
def run(path, limit=None, threads=2):
    v = Llama(model_path=path, vocab_only=True, verbose=False); big_vocab = v.n_vocab() > 200000; del v   # 262K vocabulary: the wrapper's scores table and cached states get huge
    m = Llama(model_path=path, n_ctx=1280 if big_vocab else 2048, n_threads=threads, verbose=False)
    if not big_vocab: m.set_cache(LlamaRAMCache(capacity_bytes=200 << 20))
    ok = 0; bad = []; t0 = time.time()
    for c, q, spec in CASES[:limit]:
        ctx = CTX[c]; items = ctx[2]
        user = f"Last request: {ctx[0]}\nResults from {ctx[1]}:\n" + "\n".join(f"{i+1}. {json.dumps(x, ensure_ascii=False)}" for i, x in enumerate(items)) + f"\n\nUser's new message: {q}"
        try:
            r = m.create_chat_completion(messages=[{"role": "system", "content": SYS}, {"role": "user", "content": user}], max_tokens=260, temperature=0,
                                         response_format={"type": "json_object", "schema": SCHEMA})
            out = json.loads(r["choices"][0]["message"]["content"])
        except Exception as e: out = {"action": "ERROR", "text": str(e)[:80]}
        if check(out, spec, items, q): ok += 1
        else: bad.append((q, json.dumps(out, ensure_ascii=False)[:170]))
    return ok, len(CASES[:limit]), time.time() - t0, bad
if __name__ == "__main__":
    p = sys.argv[1]; ok, n, s, bad = run(p, int(sys.argv[2]) if len(sys.argv) > 2 and sys.argv[2] != "0" else None)
    rec = {"model": os.path.basename(p), "mb": round(os.path.getsize(p) / 1e6), "score": ok, "of": n, "secs": round(s), "fails": bad}
    print(json.dumps(rec, ensure_ascii=False)); open(sys.argv[3] if len(sys.argv) > 3 else "results2.jsonl", "a").write(json.dumps(rec, ensure_ascii=False) + "\n")
