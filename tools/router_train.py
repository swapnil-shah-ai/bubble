# Trains Bubble's follow-up router: a tiny layer (one weight row per kind) on top of the on-device understanding model.
# Uses the same model file and prompt the browser uses, so the phone sees exactly these vectors. Run from web/:
#   python3 tools/router_train.py ../models/emb/embeddinggemma-300M-Q8_0.gguf
import json, sys, numpy as np
from llama_cpp import Llama
from sklearn.linear_model import LogisticRegression
from sklearn.feature_extraction.text import TfidfVectorizer
PRE = "task: classification | query: "            # must match classify.js PREFIX
m = Llama(model_path=sys.argv[1], embedding=True, n_ctx=512, verbose=False, n_threads=2, pooling_type=1)
E = lambda L: np.array([(lambda v: v / np.linalg.norm(v))(np.array(m.embed(PRE + q))) for q in L])
tr, ho = json.load(open("tools/router_examples.json") if __import__("os").path.exists("tools/router_examples.json") else open("router_examples.json")), json.load(open("tools/router_heldout.json") if __import__("os").path.exists("tools/router_heldout.json") else open("router_heldout.json"))
X = [q for v in tr.values() for q in v]; Y = [k for k, v in tr.items() for _ in v]
Xh = [q for v in ho.values() for q in v]; Yh = [k for k, v in ho.items() for _ in v]
EX, EH = E(X), E(Xh)
def score(clf, th=0.45):
    P = clf.predict_proba(EH); right = ask = 0; wrong = []
    for q, y, p in zip(Xh, Yh, P):
        o = np.argsort(-p); c = clf.classes_[o[0]]
        if p[o[0]] < th: ask += 1
        elif c == y: right += 1
        else: wrong.append((q, y, c, round(float(p[o[0]]), 2)))
    return right, ask, wrong
for C in (5, 20, 50):
    r, a, w = score(LogisticRegression(C=C, max_iter=5000).fit(EX, Y))
    print(f"C={C}: held-out right {r}/{len(Xh)}, clarify {a}, wrong {len(w)}", w)
# model-free router (character patterns): runs on every phone with nothing to download
vec = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True)
lex = LogisticRegression(C=5, max_iter=5000).fit(vec.fit_transform([x.lower() for x in X]), Y)
emb = LogisticRegression(C=20, max_iter=5000).fit(EX, Y)
PL, PE = lex.predict_proba(vec.transform([x.lower() for x in Xh])), emb.predict_proba(EH)
for name, P, th in (("lexical only", PL, 0.3), ("model only", PE, 0.45), ("both", (PL + PE) / 2, 0.4)):
    r = a = 0; w = []
    for q, y, p in zip(Xh, Yh, P):
        o = np.argsort(-p); c = lex.classes_[o[0]]
        if p[o[0]] < th: a += 1
        elif c == y: r += 1
        else: w.append((q, y, c))
    print(f"{name}: right {r}/{len(Xh)}, clarify {a}, wrong {len(w)}", w)
vec2 = TfidfVectorizer(analyzer="char_wb", ngram_range=(3, 5), sublinear_tf=True); allq = [x.lower() for x in X + Xh]
lexf = LogisticRegression(C=5, max_iter=5000).fit(vec2.fit_transform(allq), Y + Yh)
vocab = sorted(vec2.vocabulary_, key=vec2.vocabulary_.get)
json.dump({"ngram": [3, 5], "vocab": vocab, "idf": [round(float(x), 4) for x in vec2.idf_], "classes": list(lexf.classes_),
           "W": [[round(float(x), 3) for x in row] for row in lexf.coef_], "b": [round(float(x), 4) for x in lexf.intercept_]},
          open("router_lex.json", "w"), separators=(",", ":"), ensure_ascii=False)
json.dump({"q": Xh[:20], "p": [[round(float(x), 4) for x in r] for r in lexf.predict_proba(vec2.transform([x.lower() for x in Xh[:20]]))]}, open("router_lex_parity.json", "w"), ensure_ascii=False)
C = 20
final = LogisticRegression(C=C, max_iter=5000).fit(np.vstack([EX, EH]), Y + Yh)   # ship trained on everything
json.dump({"prefix": PRE, "classes": list(final.classes_), "W": [[round(float(x), 4) for x in row] for row in final.coef_],
           "b": [round(float(x), 4) for x in final.intercept_]}, open("router.json", "w"), separators=(",", ":"))
json.dump({"q": Xh[:5], "v": [[round(float(x), 5) for x in r] for r in EH[:5]]}, open("router_parity.json", "w"))   # browser-side parity check
print("saved router.json")
