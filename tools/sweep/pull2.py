import json,urllib.request,urllib.parse
S=json.load(open("registry.json"));names={s["name"] for s in S}
last=S[-1]; cur=last["name"]+":"+last.get("version","")
n=0
while cur:
    d=json.load(urllib.request.urlopen("https://registry.modelcontextprotocol.io/v0/servers?limit=100&cursor="+urllib.parse.quote(cur),timeout=60))
    for s in d.get("servers",[]):
        sv=s["server"];m=s.get("_meta",{}).get("io.modelcontextprotocol.registry/official",{})
        if m.get("isLatest",True) and sv["name"] not in names: S.append(sv);names.add(sv["name"])
    cur=d.get("metadata",{}).get("nextCursor");n+=1
    if n%200==0: json.dump(S,open("registry.json","w")); print(n,len(S),cur,flush=True)
json.dump(S,open("registry.json","w"));print("done",len(S),"pages",n)
