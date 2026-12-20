
/* PYTHON: pattern checks for .py files. Comments and string contents are blanked first, so code rules only match real code. */
const PY_RULES=[
["High","Python eval() or exec()",/(?<![\w.])(?:eval|exec)\s*\(/g,"Runs text as code. Dangerous if any part comes from users, files or the network."],
["High","Python shell command",/\bos\.(?:system|popen)\s*\(|\bshell\s*=\s*True\b/g,"Runs through a shell, so untrusted input can add commands."],
["High","Python unsafe deserialization",/\b(?:c?[pP]ickle|marshal|dill)\.loads?\s*\(|\byaml\.(?:unsafe_load|load)\s*\((?![^\n]*Safe)/g,"Loading untrusted data this way can run code."],
["High","Python SQL built from strings",/\.execute(?:many)?\s*\(\s*(?:[rR]?[fF][rR]?["']|["']+[^"'\n]*["']+\s*(?:%|\+|\.format))/g,"SQL injection risk. Pass values as parameters."],
["High","Possible hard-coded secret",/sk-ant-[\w-]{10,}|AKIA[0-9A-Z]{12,}|(?:api[_-]?key|secret|password|token)\w*["']?\s*(?::\s*str\s*)?[:=]\s*["'][^"'\s]{8,}["']/gi,"Anyone who can read this file can read the secret. Load it from the environment.",1],
["Medium","Python TLS check disabled",/\bverify\s*=\s*False\b|_create_unverified_context\b|\bCERT_NONE\b/g,"Connections can be intercepted."],
["Medium","Python debug mode on",/\bdebug\s*=\s*True\b/gi,"A web debugger can expose code and data in production."],
["Medium","Python weak hash",/\bhashlib\.(?:md5|sha1)\s*\(/g,"Not safe for passwords or signatures."],
["Medium","Destructive call (file or folder delete)",/\bshutil\.rmtree\s*\(|\bos\.(?:remove|unlink|rmdir|removedirs)\s*\(|\.unlink\s*\(/g,"Check the path cannot be influenced by input, and that there is a confirmation or backup."],
["Low","Python bare except",/^[ \t]*except\s*:/gm,"Hides every error, including ones you need to see."],
["Info","Network call",/\b(?:requests|httpx)\.(?:get|post|put|patch|delete|request)\s*\(|\burlopen\s*\(|\bsocket\.socket\s*\(/g,"Data leaves the program here. Review each endpoint."],
["Info","TODO / FIXME",/\b(?:TODO|FIXME)\b/g,"Unfinished work.",1]];
const isPy=n=>/\.pyw?$/i.test(n);
function maskPy(src){const out=src.split(""),n=src.length;let i=0;const blank=(a,b)=>{for(let k=a;k<b&&k<n;k++)if(out[k]!=="\n")out[k]=" "};
 while(i<n){const c=src[i];
  if(c==="#"){let j=src.indexOf("\n",i);if(j<0)j=n;blank(i,j);i=j;continue}
  if(c==='"'||c==="'"){const tri=src.startsWith(c+c+c,i),w=tri?3:1;let j=i+w;
   while(j<n){if(src[j]==="\\"){j+=2;continue}if(tri?src.startsWith(c+c+c,j):src[j]===c||src[j]==="\n")break;j++}
   blank(i+w,j);i=j+w;continue}
  i++}
 return out.join("")}
function analysePy(t){const F=[],code=maskPy(t),lineOf=i=>t.slice(0,i).split("\n").length;
 for(const[sev,title,re,note,raw]of PY_RULES){const hits=[];let c=0;for(const m of(raw?t:code).matchAll(re)){c++;if(hits.length<3)hits.push({line:lineOf(m.index),snip:t.slice(m.index,m.index+m[0].length).trim().slice(0,90)})}
  if(c)F.push({sev,title,note,count:c,hits})}
 const ord={High:0,Medium:1,Low:2,Info:3};F.sort((a,b)=>ord[a.sev]-ord[b.sev]);
 return{F,score:Math.max(0,100-F.reduce((s,f)=>s+SEVW[f.sev],0))}}
