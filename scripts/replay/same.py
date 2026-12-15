"""The replay's second compare (13 Dec): of the pages `replay.mjs --compare` finds different,
which still differ with what is not his data taken out.

    python3 scripts/replay/same.py <dir a> <dir b> <list of differing pages>

Taken out: <script> blocks (as --compare), every element whose class starts with `k-wx` (the
weather: a live forecast fetched at the run's real time, not his data and not the frozen clock;
13 Dec, main vs the head: 6 pages changed «Coperto» to «Poco nuvoloso», 2 lost the tile to a failed
fetch), and the server actions' ids (Next hashes the file and the name: a moved or renamed file
changes them, never what the page shows). Not covered, so: the weather tile itself.
Since 15 Dec `replay.mjs --weather <file>` freezes the forecast: two runs on one file need no filter.
"""
import re,sys,difflib
from html.parser import HTMLParser
VOID={"input","br","img","meta","link","hr","area","base","col","embed","source","track","wbr"}
class P(HTMLParser):
    def __init__(s): super().__init__(convert_charrefs=False); s.out=[]; s.skip=0
    def handle_starttag(s,t,a):
        cls=dict(a).get("class") or ""
        if s.skip: 
            if t not in VOID: s.skip+=1
            return
        if any(c.startswith("k-wx") for c in cls.split()):
            if t not in VOID: s.skip=1
            s.out.append("<WX/>"); return
        txt=s.get_starttag_text()
        txt=re.sub(r'(\$ACTION_[^"]*" value="\{&quot;id&quot;:&quot;)[0-9a-f]+','\\1ID',txt)
        s.out.append(txt)
    def handle_startendtag(s,t,a): s.handle_starttag(t,a)
    def handle_endtag(s,t):
        if s.skip: s.skip-=1; return
        s.out.append(f"</{t}>")
    def handle_data(s,d):
        if not s.skip: s.out.append(d)
    def handle_entityref(s,n):
        if not s.skip: s.out.append(f"&{n};")
    def handle_charref(s,n):
        if not s.skip: s.out.append(f"&#{n};")
def norm(p):
    t=open(p).read(); t=re.sub(r"<script\b[^>]*>[\s\S]*?</script>","",t)
    x=P(); x.feed(t); return "".join(x.out)
a,b,lst=sys.argv[1],sys.argv[2],sys.argv[3]
left=[]
for f in open(lst).read().split():
    if not f.endswith(".html"): continue
    if norm(a+"/"+f)!=norm(b+"/"+f): left.append(f)
print(len(left),"still differ"); 
for f in left[:10]: print(" ",f)
if left:
    x=norm(a+"/"+left[0]).replace("><",">\n<").split("\n"); y=norm(b+"/"+left[0]).replace("><",">\n<").split("\n")
    for l in list(difflib.unified_diff(x,y,n=1,lineterm=""))[:30]: print(l[:200])
