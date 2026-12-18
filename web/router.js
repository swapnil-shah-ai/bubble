// Follow-up router: decides what a message about the last results asks (cheapest, compare, availability...). It only picks a kind;
// code then works out the answer, so it can never invent a fact. Two parts, both trained by tools/router_train.py:
//  - router_lex.json: character patterns, no model, so it works on every phone and browser;
//  - router.json: a small layer on the on-device understanding model, used too when that model is on this phone.
let L = null, E = null;
export const LABEL = {cheapest: "Cheapest", fastest: "Fastest", earliest: "Earliest", best: "Best pick", avail: "Seats available", compare: "Compare two",
  flag: "Why so cheap", term: "What a term means", detail: "Details of one", new: "A new search"};
export async function load(withModel) {
  if (!L) { L = await (await fetch("./router_lex.json")).json(); L.ix = new Map(L.vocab.map((g, i) => [g, i])); }
  if (withModel && !E) E = await (await fetch("./router.json")).json();
}
export const prefix = () => E ? E.prefix : "task: classification | query: ";
const softmax = z => { const m = Math.max(...z), e = z.map(x => Math.exp(x - m)), s = e.reduce((a, b) => a + b, 0); return e.map(x => x / s); };
// same features as scikit-learn's TfidfVectorizer(analyzer="char_wb", ngram_range=(3,5), sublinear_tf=True)
export function lexProb(q) {
  const tf = new Map(), [lo, hi] = L.ngram;
  for (const w0 of String(q).toLowerCase().split(/\s+/).filter(Boolean)) {
    const w = " " + w0 + " ", chars = [...w];
    for (let n = lo; n <= hi; n++) { let off = 0; const add = () => { const g = chars.slice(off, off + n).join(""), i = L.ix.get(g); if (i !== undefined) tf.set(i, (tf.get(i) || 0) + 1); };
      add(); while (off + n < chars.length) { off++; add(); } if (off === 0) break; }
  }
  const v = [...tf].map(([i, c]) => [i, (1 + Math.log(c)) * L.idf[i]]), nrm = Math.hypot(...v.map(x => x[1])) || 1;
  return softmax(L.W.map((w, k) => v.reduce((s, [i, x]) => s + w[i] * x / nrm, L.b[k])));
}
function embProb(vec) { const n = Math.hypot(...vec) || 1; return softmax(E.W.map((w, k) => w.reduce((s, x, j) => s + x * vec[j] / n, E.b[k]))); }
// words that decide a kind on their own; they nudge the probabilities, they don't override them
const ANCHOR = [["avail", /\b(seats?|availab\w*|avl|berths?|confirm\w*|waitlist\w*|khali|milegi)\b/], ["flag", /\b(why|kyun|kyu|how come|catch|scam|fraud|fake|legit|genuine|too good)\b/],
  ["fastest", /\b(fast\w*|quick\w*|jaldi|shortest|duration)\b/], ["cheapest", /\b(cheap\w*|sasta|economical|affordable|lowest|budget)\b/],
  ["earliest", /\b(earliest|early|subah|morning)\b/], ["compare", /\b(compare|vs|versus|difference|farak|fark)\b/]];
const nudge = (q, p) => { const t = String(q).toLowerCase(), hit = ANCHOR.filter(([, re]) => re.test(t)).map(([k]) => k);
  if (hit.includes("flag") && !hit.includes("cheapest") && !/\b(low|kam|price|rent|fare)\b/.test(t)) hit.splice(hit.indexOf("flag"), 1);
  if (hit.includes("flag")) hit.splice(0, hit.length, "flag");
  return hit.length ? p.map((x, i) => x + (hit.includes(L.classes[i]) ? 0.35 / hit.length : 0)).map((x, _, a) => x / a.reduce((s, y) => s + y, 0)) : p; };
// route(q, vec?) -> {kind, p, second}
export function route(q, vec) {
  if (!L) return null;
  let p = nudge(q, lexProb(q)), th = 0.3;
  if (vec && E) { const pe = embProb(vec); p = p.map((x, i) => (x + pe[i]) / 2); th = 0.4; }
  const o = p.map((x, i) => [L.classes[i], x]).sort((a, b) => b[1] - a[1]);
  return {kind: o[0][0], p: o[0][1], second: o[1][0], sure: o[0][1] >= th};
}
