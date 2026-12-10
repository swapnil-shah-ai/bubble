import json, numpy as np, sys
from llama_cpp import Llama
ex = json.load(open("needs_examples.json"))
sets = {n: [c for c in json.load(open(f)) if "need" in c["exp"]] for n, f in [("h1","heldout.json"),("h2","heldout2.json"),("h3","heldout3.json")]}
for path, pre in [("granite-embedding-107m-multilingual-Q8_0.gguf",""),("embeddinggemma-300M-Q8_0.gguf","task: classification | query: "),("bge-m3-q8_0.gguf","")]:
    m = Llama(model_path="../models/emb/"+path, embedding=True, n_ctx=512, verbose=False, n_threads=2)
    E = lambda t: (lambda v: v/np.linalg.norm(v))(np.array(m.embed(pre+t)).reshape(-1) if np.array(m.embed(pre+t)).ndim==1 else np.array(m.embed(pre+t)).mean(0))
    P = [(k, E(s)) for k,v in ex.items() for s in v]
    out=[]
    for name, cs in sets.items():
        ok=0
        for c in cs:
            e=E(c["q"]); best={}
            for k,v in P: best[k]=max(best.get(k,-1), float(e@v))
            top=max(best,key=best.get); ok+= top in c["exp"]["need"].split("|")
        out.append(f"{name} {ok}/{len(cs)}")
    print(path, " | ".join(out), flush=True)
