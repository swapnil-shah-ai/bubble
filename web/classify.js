// Need classifier: a small sentence-matching model (IBM Granite embedding, 107M, Apache-2.0) turns the message into a
// meaning-vector; we compare it with example messages for each need (vectors precomputed from needs_examples.json).
export const PREFIX = 'task: classification | query: ';   // must match how need_vectors.json was made
let V = null;
export function loadVectors(json) { V = Object.entries(json).flatMap(([need, vs]) => vs.map(v => ({need, v: Float32Array.from(v)}))); }
export const ready = () => !!V;
export function classify(vec) {
  let n = 0; for (const x of vec) n += x * x; n = Math.sqrt(n) || 1;
  const best = {};
  for (const {need, v} of V) { let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * vec[i]; s /= n; if (!(need in best) || s > best[need]) best[need] = s; }
  const r = Object.entries(best).sort((a, b) => b[1] - a[1]);
  return {need: r[0][0], score: r[0][1], margin: r[0][1] - r[1][1], second: r[1][0]};
}
