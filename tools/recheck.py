import json, asyncio, httpx, re, sys, random
urls={}
for l in open('census.jsonl'):
    try: j=json.loads(l)
    except: continue
    u=j.get('url') or ''
    if '{' in u or not u.startswith('http'): continue
    if str(j.get('result'))!='ok': urls[u]=j.get('name')
done=set()
try:
    for l in open('recheck.jsonl'): done.add(json.loads(l)['url'])
except FileNotFoundError: pass
todo=[u for u in urls if u not in done]; random.shuffle(todo)
print(len(urls),'to check',len(todo),flush=True)
INIT={"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"bubble-census","version":"1"}}}
H={"content-type":"application/json","accept":"application/json, text/event-stream"}
out=open('recheck.jsonl','a'); sem=asyncio.Semaphore(250)
async def meta(c,u,www):
    m=re.search(r'resource_metadata="([^"]+)"',www or ''); base=re.match(r'(https?://[^/]+)',u).group(1)
    prm_url=m.group(1) if m else base+'/.well-known/oauth-protected-resource'
    r={}
    try:
        p=(await c.get(prm_url)).json(); r['prm']=True; as_=(p.get('authorization_servers') or [base])[0]
    except Exception: as_=base
    for path in ['/.well-known/oauth-authorization-server','/.well-known/openid-configuration']:
        try:
            a=as_.rstrip('/'); x=await c.get(a+path if '/.well-known' not in a else a)
            if x.status_code==200:
                d=x.json(); r['reg']=d.get('registration_endpoint'); r['auth']=d.get('authorization_endpoint'); r['pkce']='S256' in (d.get('code_challenge_methods_supported') or []); break
        except Exception: pass
    return r
async def one(c,u):
    async with sem:
        rec={'url':u,'name':urls[u]}
        for attempt in range(2):
            try:
                r=await c.post(u,json=INIT,headers=H)
                rec['code']=r.status_code; www=r.headers.get('www-authenticate')
                if r.status_code in (401,403) or (www and 'Bearer' in www): rec.update(await meta(c,u,www)); rec['www']=bool(www)
                elif r.status_code==200: rec['ok']=True
                rec.pop('err',None); break
            except Exception as e:
                rec['err']=type(e).__name__; await asyncio.sleep(2+attempt*3)
        out.write(json.dumps(rec)+'\n'); out.flush()
async def main():
    async with httpx.AsyncClient(timeout=httpx.Timeout(12,connect=8),limits=httpx.Limits(max_connections=250,max_keepalive_connections=50),follow_redirects=True,verify='/root/.ccr/ca-bundle.crt') as c:
        await asyncio.gather(*[one(c,u) for u in todo])
asyncio.run(main())
