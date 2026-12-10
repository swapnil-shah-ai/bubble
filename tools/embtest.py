import json, sys, numpy as np
from llama_cpp import Llama
ex = json.load(open("needs_examples.json")); held = json.load(open("heldout.json")); big = json.load(open("india300.json"))
for path, prefix in [("../models/emb/multilingual-e5-small-Q8_0.gguf", "query: "), ("../models/emb/granite-embedding-107m-multilingual-Q8_0.gguf", "")]:
    m = Llama(model_path=path, embedding=True, n_ctx=512, verbose=False, n_threads=2)
    E = lambda t: (lambda v: v / np.linalg.norm(v))(np.array(m.embed(prefix + t)))
    protos = [(k, E(s)) for k, v in ex.items() for s in v]
    def classify(q):
        e = E(q); best = {}
        for k, v in protos: s = float(e @ v); best[k] = max(best.get(k, -1), s)
        r = sorted(best.items(), key=lambda x: -x[1]); return r[0][0], r[0][1], r[0][1] - r[1][1]
    def score(cases):
        ok = 0; bad = []
        for c in cases:
            if "need" not in c["exp"]: continue
            q = c.get("q") or c["seq"][-1]; n, s, mg = classify(q)
            if n in c["exp"]["need"].split("|"): ok += 1
            else: bad.append(f"{q[:45]} -> {n} ({s:.2f},{mg:.2f})")
        return ok, len([c for c in cases if "need" in c["exp"]]), bad
    a, n, bad = score(held); b, nb, _ = score([c for c in big if "q" in c])
    print(path.split("/")[-1], f"heldout {a}/{n}", f"set {b}/{nb}"); print("  " + "\n  ".join(bad[:8]))
