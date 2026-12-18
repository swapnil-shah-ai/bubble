import json, re, time, sys, glob
from llama_cpp import Llama
SYS = "You are Bubble, a personal agent. Answer the user's question in at most 2 short sentences, using ONLY the facts given. Never invent prices, times, names or numbers. If the facts do not answer it, say you don't know."
CASES = [
 ("which one is better?", {"options": [{"n":1,"name":"IndiGo 6E 5323","dep":"00:45","dur":"1h 50m","stops":"non-stop","price":"₹7,349"},{"n":2,"name":"Akasa Air QP 1139","dep":"04:10","dur":"1h 50m","stops":"non-stop","price":"₹7,544"},{"n":3,"name":"Air India Express IX 2367","dep":"05:35","dur":"9h 50m","stops":"1 stop","price":"₹7,838"}], "cheapest":1, "fastest":[1,2]}),
 ("is the second one worth the extra money?", {"options":[{"n":1,"name":"IndiGo 6E 5323","dep":"00:45","price":"₹7,349"},{"n":2,"name":"Akasa Air QP 1139","dep":"04:10","price":"₹7,544"}], "difference":"₹195", "note":"2 leaves at 04:10 instead of 00:45"}),
 ("what does WL 52 mean?", {"glossary":{"WL":"waitlist - no confirmed seat yet","RAC":"reservation against cancellation - shared berth","AVL":"seats available"}, "option":{"name":"Shanti Express","status":"SL: WL 52"}}),
 ("why is this flat so cheap?", {"listing":{"name":"Sheth Auris Bliss 2 BHK","rent":"₹18,000/mo"},"usual_rent_in_area":"₹45,000/mo","flag":"less than half the usual rent - see the flat before paying anything"}),
 ("kaunsa sasta hai?", {"options":[{"n":1,"name":"Virbhumi Express","price":"₹435"},{"n":2,"name":"Shanti Express","price":"₹330"}], "cheapest":2}),
 ("who will win the election?", {"options":[]}),
]
def nums(s): return set(re.findall(r"\d[\d,]*(?::\d\d)?", s))
for path in sorted(glob.glob(sys.argv[1] if len(sys.argv)>1 else "*.gguf")):
    m = Llama(model_path=path, n_ctx=1024, n_threads=2, verbose=False)
    tot_tok = tot_t = 0; ok = 0; print("=====", path)
    for q, facts in CASES:
        msgs=[{"role":"system","content":SYS},{"role":"user","content":"Facts: "+json.dumps(facts, ensure_ascii=False)+"\nQuestion: "+q}]
        t=time.time(); r=m.create_chat_completion(messages=msgs, max_tokens=70, temperature=0.2)
        dt=time.time()-t; txt=r["choices"][0]["message"]["content"]; txt=re.sub(r"<think>.*?</think>","",txt,flags=re.S).strip()
        n=r["usage"]["completion_tokens"]; tot_tok+=n; tot_t+=dt
        bad = nums(txt) - nums(json.dumps(facts, ensure_ascii=False)) - {"1","2","3"}
        ok += not bad
        print(f"  [{'OK ' if not bad else 'BAD'+str(bad)}] {q} -> {txt[:200]!r}")
    print(f"  grounded {ok}/{len(CASES)}  {tot_tok/tot_t:.1f} tok/s on 2 CPU threads")
