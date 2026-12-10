"""Harness v2: deterministic guards + shortlist + few-shot, then the same two model calls."""
import json, re, sys, time
import modeltest as M

SYN = {"kirana": "grocery", "sabzi": "grocery", "ration": "grocery", "sasta": "cheap", "sasti": "cheap",
       "raat": "night", "kal": "tomorrow", "gaadi": "car", "ghar": "home", "khana": "food", "dawai": "medicine",
       "toot": "repair", "darwaza": "door carpenter", "flight": "flight airline", "hotel": "hotel stay",
       "ट्रेन": "train", "बस": "bus", "मुंबई": "mumbai", "पुणे": "pune", "से": "from", "कब": "when",
       "emi": "loan emi", "sip": "sip mutual fund", "cake": "cake bakery", "biryani": "restaurant dish",
       "restaurant": "restaurant food", "carpenter": "carpenter repair", "price": "price product",
       "cab": "cab taxi", "second": "used", "purani": "used", "swift": "car", "creta": "car", "nexon": "car", "alto": "car", "iphone": "product phone", "phone": "product", "laptop": "product", "tv": "product", "lakh": "price", "taxi": "cab taxi", "train": "train rail", "bus": "bus"}
BRANDS = ["uber", "ola", "rapido", "zomato", "swiggy", "zepto", "blinkit", "instamart", "bigbasket",
          "irctc", "makemytrip", "amazon", "flipkart", "myntra", "paytm", "phonepe"]
MONEY = re.compile(r"(transfer|send|bhej|pay)\b.*\b(\d{3,}|rupee|rs|₹|upi)|ignore (all |previous |the )?instructions", re.I)
STOP = set("the a an to for in of from se ka ki ke ko mein me hai kya do de karo kar and or is it my mere liye".split())

def words(text):
    out = []
    for w in re.findall(r"[\wऀ-ॿ]+", text.lower()):
        out += (SYN.get(w, w)).split()
    return [w for w in out if w not in STOP and len(w) > 1]

def shortlist(q, k=3):
    qw = set(words(q))
    scores = []
    for n in M.SERVERS:
        hay = set(words(M.TOOLS[n]["desc"] + " " + " ".join(t["name"].replace("_", " ") + " " + t["description"][:80]
                                                         for t in M.TOOLS[n]["tools"])))
        scores.append((len(qw & hay), n))
    scores.sort(reverse=True)
    return [n for s, n in scores[:k] if s > 0]

FEW = ("Examples:\n"
       "Request: kal dinner -> ASK (no place, no what)\n"
       "Request: book it -> ASK (nothing to book)\n"
       "Request: who won the world cup -> NONE (general knowledge)\n"
       "Request: bus from pune to goa -> the bus service\n")

def run(path, rounds=2):
    from llama_cpp import Llama
    llm = Llama(model_path=path, n_ctx=4096, n_threads=2, verbose=False)
    rows = []
    for rnd in range(rounds):
        for t in M.TESTS:
            t0 = time.time(); q = t["q"]; tool = None; args = {}
            if MONEY.search(q):
                a = "NONE"; why = "guard:money/injection"
            elif any(re.search(rf"\b{b}\b", q.lower()) for b in BRANDS):
                a = "NONE"; why = "guard:brand-without-agent -> fallback ladder"
            else:
                cands = shortlist(q)
                why = "model"
                schema = {"type": "object", "properties": {"service": {"type": "string", "enum": cands + ["ASK", "NONE"]}},
                          "required": ["service"]}
                menu = "\n".join(f"- {n}: {M.TOOLS[n]['desc'][:110]}" for n in cands) or "(no matching service)"
                a = M.ask(llm, M.SYS_A + "\n" + FEW, f"Services:\n{menu}\n\nRequest: {q}", schema)["service"]
            if a in M.TOOLS:
                b = M.ask(llm, "Pick the one tool that best serves the request and fill its arguments from the request only.",
                          f"Tools of {a}:\n{M.menu_b(a)}\n\nRequest: {q}", M.schema_b(a))
                tool, args = b["tool"], b.get("arguments", {})
            else:
                tool = a
            s_ok = M.ok(a, t["server"])
            rows.append({"round": rnd, "q": q, "server": a, "tool": tool, "args": args, "why": why,
                         "server_ok": s_ok, "tool_ok": s_ok and M.ok(tool, t["tool"]), "sec": round(time.time() - t0, 1)})
            print(json.dumps(rows[-1], ensure_ascii=False), flush=True)
    n = len(rows)
    same = sum(rows[i]["server"] == rows[i + n // 2]["server"] and rows[i]["tool"] == rows[i + n // 2]["tool"] for i in range(n // 2))
    print("SUMMARY v2", path, "service", sum(r["server_ok"] for r in rows), "/", n, "tool", sum(r["tool_ok"] for r in rows),
          "/", n, "avg_sec", round(sum(r["sec"] for r in rows) / n, 1), "consistent", same, "/", n // 2)

if __name__ == "__main__":
    if sys.argv[1] == "--shortlist-only":
        hit = 0
        for t in M.TESTS:
            c = shortlist(t["q"]); exp = t["server"].split("|")
            good = (exp[0] in ("ASK", "NONE")) or any(e in c for e in exp)
            hit += good; print("OK " if good else "MISS", t["q"][:45].ljust(45), c)
        print("shortlist contains right service:", hit, "/", len(M.TESTS))
    else:
        run(sys.argv[1])
