import fs from "fs"; import * as S from "/home/claude/bubble/web/scope.js";
const PT="Vande Bharat Express (22961) 15:45 21:15 5h 30m CC: WL 82; CC Tatkal AVL 269 ₹1,385 Book. VRL Travels Volvo AC sleeper 2+1 22:00 Rs 900. IndiGo 6E 201 non-stop 2h 10m ₹4,500. Air India Express IX 1196";
const set=JSON.parse(fs.readFileSync("/home/claude/qa/set.json"));const miss={};let ok=0,err=0;
for(const [q,p,k] of set){let c;try{c=S.classify(q,!!p,p?PT:"").kind}catch(e){err++;console.log("CRASH",q,e.message);continue}
 if(k==="*"||k.split("|").includes(c))ok++;else{const key=`${p?"pool":"none"} want ${k} got ${c}`;(miss[key]=miss[key]||new Set()).add(q)}}
console.log(ok,"/",set.length,"crashes",err);for(const [k,v] of Object.entries(miss))console.log(`\n## ${k} (${v.size})\n  `+[...v].slice(0,25).join("\n  "));
