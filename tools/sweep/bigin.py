import json,re,sys,urllib.request,concurrent.futures as cf
sys.path.insert(0,'.'); from probe import probe,req
B={"food":["swiggy.com","zomato.com","eatsure.com","dominos.co.in","magicpin.in","eazydiner.com","dineout.co.in"],
"quick commerce & grocery":["zepto.com","blinkit.com","bigbasket.com","jiomart.com","dmart.in","swiggy.com"],
"shopping":["flipkart.com","amazon.in","myntra.com","meesho.com","ajio.com","nykaa.com","tatacliq.com","croma.com","reliancedigital.in","snapdeal.com","firstcry.com","lenskart.com","pepperfry.com","urbanladder.com"],
"travel":["makemytrip.com","goibibo.com","cleartrip.com","ixigo.com","easemytrip.com","yatra.com","irctc.co.in","confirmtkt.com","redbus.in","abhibus.com","tour.paytm.com","airindia.com","goindigo.in","oyorooms.com","treebo.com","zostel.com","booking.com","agoda.com"],
"rides & mobility":["olacabs.com","uber.com","rapido.bike","blusmart.com","namma yatri","nammayatri.in","zoomcar.com","revv.co.in","parkplus.io","fastag"],
"movies & events":["bookmyshow.com","district.in","paytm.com","insider.in","skillboxes.com"],
"health":["practo.com","1mg.com","pharmeasy.in","apollo247.com","netmeds.com","tata1mg.com","medibuddy.in","healthifyme.com","cult.fit"],
"home services":["urbancompany.com","housejoy.in","nobroker.in","sulekha.com","justdial.com"],
"property":["99acres.com","magicbricks.com","housing.com","nobroker.in","squareyards.com","commonfloor.com"],
"insurance & money":["policybazaar.com","acko.com","digit.com","coverfox.com","paytm.com","phonepe.com","cred.club","groww.in","zerodha.com","bankbazaar.com","paisabazaar.com"],
"cars":["cars24.com","spinny.com","cardekho.com","carwale.com","bikedekho.com","droom.in"],
"jobs & education":["naukri.com","indeed.co.in","apna.co","internshala.com","byjus.com","unacademy.com","physicswallah.com"],
"logistics":["delhivery.com","shiprocket.in","porter.in","borzo.com","dunzo.com","indiapost.gov.in"],
"government":["digilocker.gov.in","umang.gov.in","esankhyiki.mospi.gov.in","nseindia.com","bseindia.com","ondc.org","data.gov.in","incometax.gov.in","parivahan.gov.in","passportindia.gov.in"]}
def cands(d):
    d=d.replace(" ","");root=d.split("/")[0]; base=re.sub(r"^www\.","",root)
    return [f"https://mcp.{base}",f"https://mcp.{base}/mcp",f"https://{base}/mcp",f"https://www.{base}/mcp",f"https://api.{base}/mcp"]
def card(d):
    for p in ["/.well-known/agent-card.json","/.well-known/agent.json","/.well-known/mcp.json","/.well-known/mcp/server-card.json"]:
        for h in [d,"www."+d]:
            try:
                st,hd,tx=req("https://"+h+p,"GET",t=8)
                if st==200 and tx.strip().startswith("{") and ('"skills"' in tx or '"tools"' in tx or 'mcp' in tx.lower() or '"url"' in tx): return "https://"+h+p, tx[:300]
            except Exception: pass
    return None
def one(d):
    r={"domain":d,"mcp":[],"card":None}
    for u in cands(d):
        o=probe({"name":d,"remotes":[{"url":u}]})
        s=o.get("status","")
        if s=="open" or s.startswith("http401") or s.startswith("http403") or s.startswith("no-tools"):
            r["mcp"].append((u,s,len(o.get("tools",[])),o.get("cors")))
    r["card"]=card(d.replace(" ",""))
    return r
doms=sorted({d for v in B.values() for d in v})
with cf.ThreadPoolExecutor(32) as ex: R={r["domain"]:r for r in ex.map(one,doms)}
# registry name/desc matches
S=json.load(open("registry.json"))
for d,r in R.items():
    key=d.split(".")[0].replace(" ","")
    r["registry"]=[s["name"] for s in S if re.search(r"\b"+re.escape(key)+r"\b",s["name"]+" "+(s.get("description") or ""),re.I)][:6]
json.dump({"verticals":B,"results":R},open("big_india.json","w"),indent=1)
for v,ds in B.items():
    print("##",v)
    for d in ds:
        r=R[d]; m=[f"{u.split('//')[1]} {s[:7]} tools={n} cors={c}" for u,s,n,c in r["mcp"]]
        print(f"  {d:22}", "MCP: "+"; ".join(m) if m else "MCP: none", "| card:" + (r["card"][0].split('//')[1] if r["card"] else "none"), "| registry:", ",".join(r["registry"][:3]) or "-")
