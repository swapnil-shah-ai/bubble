import json,asyncio,httpx,re,sys
L=json.load(open('/home/claude/bubble/web/finder.json'))
ACT=re.compile(r'(book|reserv|order|checkout|cart|pay|purchas|buy|request|enquir|inquir|lead|callback|schedule|appointment|submit|create|register|apply|subscribe|send|contact|quote|cancel)',re.I)
H={'Content-Type':'application/json','Accept':'application/json, text/event-stream'}
def parse(r):
    t=r.text
    if 'data:' in t and not t.lstrip().startswith('{'):
        for line in t.splitlines():
            if line.startswith('data:'):
                try: return json.loads(line[5:])
                except: pass
    return r.json()
async def one(c,a):
    u=a['u']
    try:
        r=await c.post(u,headers=H,json={"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-03-26","capabilities":{},"clientInfo":{"name":"bubble","version":"1"}}})
        h=dict(H); sid=r.headers.get('mcp-session-id')
        if sid: h['mcp-session-id']=sid
        await c.post(u,headers=h,json={"jsonrpc":"2.0","method":"notifications/initialized"})
        r=await c.post(u,headers=h,json={"jsonrpc":"2.0","id":2,"method":"tools/list"})
        tools=parse(r).get('result',{}).get('tools',[])
        full=tools;acts=[(t['name'],(t.get('description') or '')[:140]) for t in tools if ACT.search(t['name'])]
        return {'n':a['n'],'u':u,'tools':tools}
    except Exception as e:
        return {'n':a['n'],'u':u,'err':type(e).__name__}
async def main():
    async with httpx.AsyncClient(timeout=20,verify='/root/.ccr/ca-bundle.crt') as c:
        sem=asyncio.Semaphore(20)
        async def g(a):
            async with sem:
                try: return await asyncio.wait_for(one(c,a),30)
                except asyncio.TimeoutError: return {'n':a['n'],'u':a['u'],'err':'timeout'}
        res=await asyncio.gather(*[g(a) for a in L])
    json.dump(res,open('/home/claude/scan/full.json','w'),indent=1)
asyncio.run(main())
