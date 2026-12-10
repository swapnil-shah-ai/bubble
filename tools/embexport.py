import json, numpy as np
from llama_cpp import Llama
m = Llama(model_path="../models/emb/embeddinggemma-300M-Q8_0.gguf", embedding=True, n_ctx=512, verbose=False, n_threads=2)
PRE = 'task: classification | query: '
E = lambda t: (lambda v: v / np.linalg.norm(v))(np.array(m.embed(PRE + t)))
ex = json.load(open("needs_examples.json"))
vecs = {k: [[round(float(x), 4) for x in E(s)] for s in v] for k, v in ex.items()}
json.dump(vecs, open("need_vectors.json", "w"), separators=(",", ":"))
protos = [(k, np.array(v)) for k, vs in vecs.items() for v in vs]
def top(q):
    e = E(q); best = {}
    for k, v in protos: best[k] = max(best.get(k, -1), float(e @ v))
    r = sorted(best.items(), key=lambda x: -x[1]); return r[0][0], round(r[0][1], 3), round(r[0][1] - r[1][1], 3)
for q in ["what is the capital of france", "asdfghjkl", "hi", "who won the match", "tell me a joke", "i am bored", "craving something spicy near powai", "fix leaking tap", "ola se office jaana hai", "bp tablets refill for mom", "dimension of earth", "send money to mom"]:
    print(q.ljust(36), top(q))
print("dims", len(next(iter(vecs.values()))[0]))
