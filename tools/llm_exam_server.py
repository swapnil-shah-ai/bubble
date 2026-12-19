# Same 37 cases, grading and prompts as bubble_eval2.py, but the model runs in a llama-server (PrismML's runtime for ternary models).
import json, sys, time, os, urllib.request
import bubble_eval2 as B
URL = "http://127.0.0.1:8090/v1/chat/completions"
PRE = '{"action":"'
def first_json(t):
    d = 0
    for i, ch in enumerate(t):
        d += ch == "{"; d -= ch == "}"
        if d == 0 and ch == "}": return json.loads(t[:i + 1])
    raise ValueError("no complete JSON")
def ask(sys_, user):
    if os.environ.get("FREE"):   # like the browser engine: no grammar, reply starts with a fixed prefix, lenient parse
        body = {"messages": [{"role": "system", "content": sys_}, {"role": "user", "content": user}, {"role": "assistant", "content": PRE}], "max_tokens": 260,
                "temperature": 0, "cache_prompt": True, "chat_template_kwargs": {"enable_thinking": False}}
        r = urllib.request.urlopen(urllib.request.Request(URL, json.dumps(body).encode(), {"Content-Type": "application/json"}), timeout=600)
        txt = json.loads(r.read())["choices"][0]["message"]["content"]
        return first_json(txt if txt.lstrip().startswith("{") else PRE + txt)
    body = {"messages": [{"role": "system", "content": sys_}, {"role": "user", "content": user}], "max_tokens": 260, "temperature": 0, "cache_prompt": True,
            "response_format": {"type": "json_schema", "json_schema": {"name": "a", "schema": B.SCHEMA}}, "chat_template_kwargs": {"enable_thinking": False}}
    r = urllib.request.urlopen(urllib.request.Request(URL, json.dumps(body).encode(), {"Content-Type": "application/json"}), timeout=600)
    return json.loads(json.loads(r.read())["choices"][0]["message"]["content"])
name = sys.argv[1]; ok = 0; bad = []; t0 = time.time()
for c, q, spec in B.CASES:
    ctx = B.CTX[c]; items = ctx[2]
    user = f"Last request: {ctx[0]}\nResults from {ctx[1]}:\n" + "\n".join(f"{i+1}. {json.dumps(x, ensure_ascii=False)}" for i, x in enumerate(items)) + f"\n\nUser's new message: {q}"
    try: out = ask(B.SYS, user)
    except Exception as e: out = {"action": "ERROR", "text": str(e)[:80]}
    if B.check(out, spec, items, q): ok += 1
    else: bad.append((q, json.dumps(out, ensure_ascii=False)[:150]))
rec = {"model": name + (" +examples" if os.environ.get("FEWSHOT") else "") + (" no-grammar" if os.environ.get("FREE") else ""), "score": ok, "of": len(B.CASES), "secs": round(time.time() - t0), "fails": bad}
print(json.dumps(rec, ensure_ascii=False)); open("bonsai.jsonl", "a").write(json.dumps(rec, ensure_ascii=False) + "\n")
