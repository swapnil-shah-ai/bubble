import json,urllib.request,urllib.parse,sys
out=[];cur=None;n=0
while True:
    u="https://registry.modelcontextprotocol.io/v0/servers?limit=100"+("&cursor="+urllib.parse.quote(cur) if cur else "")
    d=json.load(urllib.request.urlopen(u,timeout=60))
    for s in d.get("servers",[]):
        sv=s["server"];m=s.get("_meta",{}).get("io.modelcontextprotocol.registry/official",{})
        if m.get("isLatest",True): out.append(sv)
    cur=d.get("metadata",{}).get("nextCursor");n+=1
    if not cur or n>3000: break
json.dump(out,open("registry.json","w"))
rem=[s for s in out if s.get("remotes")]
print("servers",len(out),"with remote url",len(rem),"pages",n)
