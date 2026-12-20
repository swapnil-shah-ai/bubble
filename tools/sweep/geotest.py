import json,re,sys,concurrent.futures as cf
sys.path.insert(0,'.'); from probe import req,jparse
L=json.load(open("sweep_all_results.json"))
V=r"flight|airline|hotel|bus |buses|train|rail|cab|taxi|ride|travel|trip|tour|restaurant|food|menu|dining|grocer|meal|shop|store|product|catalog|checkout|cart|commerce|deal|plumb|carpent|repair|cleaning|salon|home service|doctor|clinic|hospital|appointment|pharmac|medicine|dentist|rent|property|apartment|real estate|homestay|event|ticket|concert|movie"
C=[o for o in L if o["status"]=="open" and re.search(V,o["name"]+" "+o["desc"],re.I)]
print("candidates",len(C),flush=True)
INDIA=re.compile(r"india|mumbai|delhi|bengaluru|bangalore|₹|\bINR\b|rupee|maharashtra|karnataka|chennai|hyderabad|pune|kolkata",re.I)
QV=["restaurants in Mumbai","Mumbai","hotels in Mumbai India","flights Mumbai to Delhi","shoes India","Mumbai, India"]
def go(o):
    u=o["url"]; h={"MCP-Protocol-Version":"2025-06-18"}
    try:
        st,hd,tx=req(u,body={"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"bubble","version":"2"}}},t=12)
        sid=hd.get("mcp-session-id") or hd.get("Mcp-Session-Id")
        if sid:h["Mcp-Session-Id"]=sid
        st,hd,tx=req(u,body={"jsonrpc":"2.0","id":2,"method":"tools/list"},headers=h,t=12)
        tools=jparse(tx).get("result",{}).get("tools",[])
        ro=[t for t in tools if (t.get("annotations") or {}).get("readOnlyHint") is not False and re.search(r"search|find|list|lookup|discover|browse",t["name"],re.I)]
        for t in ro[:2]:
            props=(t.get("inputSchema") or {}).get("properties",{}); reqd=(t.get("inputSchema") or {}).get("required",[])
            args={}
            for k,v in props.items():
                if v.get("type")=="string" and (k in reqd or re.search(r"query|q$|city|location|search|keyword|text|place|destination|near",k,re.I)):
                    args[k]="Mumbai" if re.search(r"city|location|place|near|destination",k,re.I) else "Mumbai India"
            if any(k not in args for k in reqd): continue
            st,hd,tx=req(u,body={"jsonrpc":"2.0","id":3,"method":"tools/call","params":{"name":t["name"],"arguments":args}},headers=h,t=25)
            d=jparse(tx); txt=json.dumps(d.get("result",{}))[:60000]
            if "error" not in d and INDIA.search(txt) and len(txt)>400:
                return dict(name=o["name"],url=u,tool=t["name"],args=args,cors=o.get("cors"),sample=txt[:300],tools=[x["name"] for x in tools])
    except Exception as e: return None
    return None
hits=[]
with cf.ThreadPoolExecutor(96) as ex:
    for i,r in enumerate(ex.map(go,C)):
        if r: hits.append(r)
        if i%500==0: print(i,len(hits),flush=True)
json.dump(hits,open("geo_india_hits.json","w"),indent=1); print("india-serving",len(hits))
