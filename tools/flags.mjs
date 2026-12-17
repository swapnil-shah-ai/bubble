// Marks in web/finder.json which open agents offer an action Bubble may run after the user confirms (books, orders, requests).
// Rerun with the census: node tools/flags.mjs full.json web/finder.json. Data refresh, no code change.
import fs from "fs"; import * as FD from "../web/finder.js";
const [full, list] = process.argv.slice(2), F = JSON.parse(fs.readFileSync(full)), L = JSON.parse(fs.readFileSync(list));
const A = new Map(F.map(x => [x.u, (x.tools || []).some(t => FD.kind(t) === "act")])); let n = 0;
for (const x of L) { if (A.get(x.u)) { x.a = 1; n++; } else delete x.a; }
fs.writeFileSync(list, JSON.stringify(L)); console.log(n, "agents can act");
