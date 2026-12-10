// Scores the form (need/item/from/to/place) and the outcome kind. MODEL=none | http://localhost:8088
import fs from 'fs'; import * as C from './core.js'; import * as CL from './classify.js'; import * as B from './bubble.js'; import {Memory} from './memory.js';
B.loadIndex(JSON.parse(fs.readFileSync('index.json')));
const M = process.env.MODEL || 'none';
const model = M === 'none' ? null : {async json(system, user, schema) {
  const r = await fetch(M + '/v1/chat/completions', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({messages: [{role: 'system', content: system + ' /no_think'}, {role: 'user', content: user}], temperature: 0, max_tokens: 160, response_format: {type: 'json_object', schema}})});
  const j = await r.json(); try { return JSON.parse(j.choices[0].message.content); } catch { return {}; } }};
const EMB = process.env.EMB; if (EMB) CL.loadVectors(JSON.parse(fs.readFileSync('need_vectors.json')));
const embed = EMB ? async t => (await (await fetch(EMB + '/v1/embeddings', {method: 'POST', headers: {'content-type': 'application/json'}, body: JSON.stringify({input: CL.PREFIX + t})})).json()).data[0].embedding : null;
const cases = JSON.parse(fs.readFileSync(process.argv[2] || 'india300.json')); const lim = +(process.env.LIMIT || 9999), from = +(process.env.FROM || 0);
const norm = s => (s || '').toLowerCase().replace(/bengaluru/g, 'bangalore').replace(/gurugram/g, 'gurgaon');
let pass = 0, n = 0; const byNeed = {}, fails = [];
for (const c of cases.slice(from, from + lim)) {
  const store = {d: {}, getItem(k) { return this.d[k]; }, setItem(k, v) { this.d[k] = v; }}; const mem = new Memory(store);
  const seq = c.seq || [c.q]; let r;
  for (const q of seq) r = await C.handle(q, {model, embed, memory: mem, relay: null, agents: false});
  const e = c.exp, f = r.form || {}, why = [];
  if (e.kind) { if (!new RegExp(`^(${e.kind})$`).test(r.kind)) why.push(`kind ${r.kind}`); }
  else {
    if (!new RegExp(`^(${e.need})$`).test(f.need)) why.push(`need ${f.need}`);
    if (e.item && !norm(f.item).includes(norm(e.item).split(' ')[0])) why.push(`item "${f.item}"`);
    for (const k of ['from', 'to', 'place']) if (e[k] && !norm(f[k]).includes(norm(e[k]).split(' ')[0])) why.push(`${k} "${f[k]}"`);
    if (!r.links?.length) why.push('no links');
  }
  n++; const ok = !why.length; pass += ok; const key = e.need || e.kind; byNeed[key] = byNeed[key] || [0, 0]; byNeed[key][1]++; byNeed[key][0] += ok;
  if (!ok) fails.push(`${(c.seq || [c.q]).join(' >> ').slice(0, 70).padEnd(70)} | ${why.join('; ')}`);
}
console.log(fails.slice(0, +(process.env.SHOW || 40)).join('\n'));
console.log('\nby need:', Object.entries(byNeed).map(([k, [a, b]]) => `${k} ${a}/${b}`).join(', '));
console.log(`${pass}/${n} passed (model: ${M})`);
