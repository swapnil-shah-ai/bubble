import * as S from "../web/scope.js";
const C=["pune","goa","ahmedabad","delhi","bangalore","hyderabad","jaipur","indore","surat","nagpur","lucknow","kochi"];
const cases=[];
for(const [a,b] of [[0,1],[2,3],[4,5],[6,7],[8,9],[10,11]]){const x=C[a],y=C[b];
 for(const t of [`bus from ${x} to ${y} tomorrow`,`${x} to ${y} train`,`flight ${x} to ${y} on 10 jan`,`kal ${x} se ${y} bus`,`${x} se ${y} jaana hai train se`,`cheapest flight ${x} ${y}`,`biryani in ${x}`,`pizza near ${y}`,`2 bhk rent in ${x}`,`pg in ${y} under 10k`]) cases.push([t,1,"new"]);}
for(const t of ["iphone 15 price","white sneakers under 8000","best laptop under 60000","samsung 128 gb phone not too expensive","buy air fryer","noise cancelling headphones","washing machine 7kg","buy good 27 inch monitor within 15000","cake delivery in malad","medicine paracetamol price"]) cases.push([t,1,"new"]);
for(const t of ["only morning","under 5000","non stop","fastest","cheapest one","compare 2 and 3","book 3","tell me about 1","what is WL","which has seats","only AC","3A only","after 6 pm","any sleeper","second one","book the first","is 2 refundable","why is 4 so cheap","which is fastest","sasta wala","jaldi wala","subah wala","details of 5","more options"]) cases.push([t,1,"followup"]);
for(const t of ["you decide","you choose","decide for me","which one should i take","what would you pick","your call","aap decide karo","which one should i book"]) cases.push([t,1,"decide"]);
for(const t of ["most comfortable","best comfort","which is most comfortable","luxury option","premium one"]) cases.push([t,1,"comfort"]);
for(const t of ["tell me a joke","write a poem","weather in pune","traffic in bangalore","latest news","big news today","sensex today","who is the pm of india","what is the capital of france","cricket score","are you human","translate hello to hindi","do my homework"]) {cases.push([t,0,"outside"]);cases.push([t,1,"outside"]);}
for(const t of ["india to pakistan train","bus from delhi to lahore","train to nepal from patna","cab to bangladesh from kolkata"]) cases.push([t,1,"impossible"]);
let bad=0;for(const [q,p,k] of cases){const c=S.classify(q,!!p);if(c.kind!==k){bad++;console.log("MISS",p?"pool":"    ",q,"->",c.kind,"want",k)}}console.log(cases.length-bad,"/",cases.length)
