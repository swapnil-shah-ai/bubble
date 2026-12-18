// Scores the no-download follow-up router on the frozen fresh set (never trained on). Run from tests/: node router_eval.mjs
import fs from "fs"; process.chdir("../web"); globalThis.fetch = async u => ({json: async () => JSON.parse(fs.readFileSync(u))});
const RT = await import("../web/router.js"); await RT.load(false);
const set = JSON.parse(fs.readFileSync("../tests/router_fresh.json")); let r = 0, a = 0, w = [];
for (const [k, qs] of Object.entries(set)) for (const q of qs) { const x = RT.route(q); if (!x.sure) a++; else if (x.kind === k) r++; else w.push(`${q} [${k}->${x.kind}]`); }
console.log(`router (no download), fresh set: right ${r}, clarify ${a}, wrong ${w.length} of ${r + a + w.length}`); if (w.length) console.log(w.join("\n"));
