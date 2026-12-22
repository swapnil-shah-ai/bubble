import { webkit } from "/opt/npm-tools/node_modules/playwright/index.mjs";
const U=(process.env.U||"http://localhost:8770/")+"?t=1&llm=test";
const llm=async p=>{const m=[...p.messages,{role:"assistant",content:p.assistantPrefix||""}];const r=await fetch("http://localhost:8091/v1/chat/completions",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify({messages:m,max_tokens:p.maxTokens||160,temperature:0,chat_template_kwargs:{enable_thinking:false}})});return (await r.json()).choices?.[0]?.message?.content||""};
const b=await webkit.launch(), p=await b.newPage({viewport:{width:390,height:844}}); const errs=[]; p.on("pageerror",e=>errs.push(e.message));
const calls=[]; await p.exposeFunction("__llm",llm); await p.exposeFunction("__log",s=>calls.push(s));
await p.goto(U); await p.waitForFunction(()=>window.__bubble?.L);
await p.evaluate(()=>window.__bubble.L._useEngine({generate:async(pr,cb)=>cb({token:await window.__llm(pr)})}));
// log every agent tool call
await p.evaluate(()=>{const F=window.fetch;window.fetch=async(u,o)=>{try{const b=o?.body&&JSON.parse(o.body); if(b?.method==="tools/call")window.__log(JSON.stringify(b.params).slice(0,900));}catch{} return F(u,o)}});
const idle=async()=>{for(let i=0;i<200;i++){await p.waitForTimeout(1000);const t=await p.evaluate(()=>document.querySelector("#out").innerText.slice(-200));if(!(await p.evaluate(()=>window.__busy||0))&&i>2&&!/Understanding…|Asking|Checking|Sending|one moment/.test(t))return}};
const tail=async n=>(await p.evaluate(()=>document.querySelector("#out").innerText)).slice(-n);
const steps=JSON.parse(process.argv[2]);
for(const s of steps){
 if(s.q){await p.fill("#in",s.q);await p.keyboard.press("Enter");await idle();}
 if(s.click){const ok=await p.evaluate(([re,i])=>{const bs=[...document.querySelectorAll("#out button")].filter(x=>new RegExp(re).test(x.innerText)&&x.offsetParent);const x=bs[i??bs.length-1];if(!x)return [...document.querySelectorAll("#out button")].map(z=>z.innerText).slice(-12).join("|");x.click();return "clicked "+x.innerText},[s.click,s.i]);console.log(ok);await idle();}
 if(s.card){const ok=await p.evaluate(re=>{const c=[...document.querySelectorAll("#out .card, #out .item, #out div")].find(d=>new RegExp(re).test(d.innerText)&&d.querySelector("button")&&d.innerText.length<400);if(!c)return "nocard";c.querySelector("button").click();return "clicked card "+c.innerText.slice(0,80)},s.card);console.log(ok);await idle();}
 if(s.form){const v=await p.evaluate(()=>[...([...document.querySelectorAll(".fform")].pop()||document).querySelectorAll("input,select")].map(i=>`${i.dataset.k}=${i.type==="hidden"?"(hidden)":""}${i.value}${i.tagName==="SELECT"?" ["+[...i.options].map(o=>o.value).slice(0,6).join("/")+"]":""}`).join("\n"));console.log("FORM\n"+v);}
 if(s.set){console.log("SET",await p.evaluate(kv=>{const r=[];const fs=[...document.querySelectorAll(".fform")].pop();for(const [k,v] of Object.entries(kv)){const i=fs.querySelector(`[data-k="${k}"]`);if(!i){r.push(k+":missing");continue;}if(i.multiple){for(const o of i.options)o.selected=o.value===v;}else if(i.tagName==="SELECT"){const o=[...i.options].find(o=>o.value===v||o.text.includes(v));i.value=o?o.value:v;}else i.value=v;r.push(k+"="+(i.multiple?[...i.selectedOptions].map(o=>o.value):i.value));}return r.join(" ")},s.set));}
 if(s.shot){await p.screenshot({path:"/home/claude/qa/"+s.shot+".png"});}
 if(s.tail)console.log("---\n"+await tail(s.tail));
}
console.log("CALLS\n"+calls.join("\n")); console.log("ERRS",errs.join("|"));
await p.screenshot({path:"/home/claude/qa/bk.png",fullPage:false}); await b.close();
