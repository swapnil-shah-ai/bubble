import json, urllib.request, urllib.parse, time
base="https://registry.modelcontextprotocol.io/v0.1/servers"
out=[]; cursor=None; pages=0
while True:
    q={"limit":"100"}
    if cursor: q["cursor"]=cursor
    with urllib.request.urlopen(base+"?"+urllib.parse.urlencode(q),timeout=60) as r: d=json.load(r)
    out+=d.get("servers",[]); pages+=1
    cursor=d.get("metadata",{}).get("nextCursor")
    if not cursor: break
json.dump(out,open("registry_all.json","w"))
print(pages,len(out))
