
/* PARSER: real JavaScript AST (acorn, inlined). Checks run on syntax trees, so comments, strings and names are understood. */

function scriptRegions(t) {
  if(!/<html|<!doctype|<body|<head/i.test(t)) return [{ start: 0,body: t }];
  const R=[];

  t.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,(m,a,b,c,off) => {
    if(b.trim()) R.push({ start: off+a.length,body: b });
    return m  
});
  return R
}

function parseJS(src) {
  if(typeof acorn==="undefined") return null;
  const o={ ecmaVersion: "latest",sourceType: "script",allowHashBang: true,allowReturnOutsideFunction: true,allowAwaitOutsideFunction: true };

  try {
    return acorn.parse(src,o)  
} catch(e) {
    try {
      return acorn.parse(src,{ ...o,sourceType: "module" })    
} catch(e2) {
      return null    
}  
}
}

function walkN(n,fn) {
  if(!n||typeof n.type!=="string") return;
  fn(n);
  for(const k in n) {
    if(k==="loc") continue;
    const v=n[k];
    if(Array.isArray(v)) v.forEach(c => c&&typeof c.type==="string"&&walkN(c,fn)); else if(v&&typeof v.type==="string") walkN(v,fn)  
}
}

function astScan(ast,body,add) {

  const isId=(n,name) => !!n&&n.type==="Identifier"&&(!name||n.name===name);

  const pname=n => n.type==="MemberExpression"? (n.computed? (n.property.type==="Literal"? String(n.property.value):null):n.property.name):null;

  const isM=(n,obj,props) => !!n&&n.type==="MemberExpression"&&(!obj||isId(n.object,obj))&&(!props||props.includes(pname(n)));

  const isLoc=n => isId(n,"location")||(!!n&&n.type==="MemberExpression"&&isId(n.object,"window")&&pname(n)==="location");

  const mentions=(n,pred) => {
    let f=false;
    walkN(n,x => {
      if(!f&&pred(x)) f=true    
});
    return f  
};

  const tainted=new Set();

  const isSrc=x => (x.type==="MemberExpression"&&isLoc(x.object)&&["hash","search","href"].includes(pname(x)))||(x.type==="Identifier"&&tainted.has(x.name));

  for(let pass=0;pass<3;pass++)walkN(ast,x => {

    if(x.type==="VariableDeclarator"&&x.init&&isId(x.id)&&mentions(x.init,isSrc)) tainted.add(x.id.name);

    if(x.type==="AssignmentExpression"&&isId(x.left)&&mentions(x.right,isSrc)) tainted.add(x.left.name);

    if(x.type==="CallExpression"&&isM(x.callee,null,["addEventListener"])&&x.arguments[0]&&x.arguments[0].type==="Literal"&&x.arguments[0].value==="message") {
      const h=x.arguments[1];
      if(h&&/Function/.test(h.type)&&h.params[0]&&isId(h.params[0])) tainted.add(h.params[0].name)    
}  
});

  walkN(ast,x => {

    if(x.type==="AssignmentExpression"&&x.left.type==="MemberExpression"&&["innerHTML","outerHTML"].includes(pname(x.left))) {
      const r=x.right,stat=(r.type==="Literal"&&typeof r.value==="string")||(r.type==="TemplateLiteral"&&r.expressions.length===0);

      if(!stat) {
        const bad=mentions(r,isSrc);
        if(bad) add("High","innerHTML assigned from URL or message input","Attacker-controlled text reaches an HTML sink through a variable. This is a likely XSS path.",x); else add("Medium","innerHTML assigned from a variable","XSS risk if the value can contain untrusted text. Escape it or use textContent.",x)      
}    
}

    if(x.type==="CallExpression"&&isId(x.callee,"eval")) add("High","eval() or new Function()","Runs text as code. Dangerous if any part comes from users or the network.",x);

    if(x.type==="NewExpression"&&isId(x.callee,"Function")) add("High","eval() or new Function()","Runs text as code. Dangerous if any part comes from users or the network.",x);

    if(x.type==="CallExpression"&&isM(x.callee,"document",["write","writeln"])) add("Medium","document.write()","Blocks parsing and is a common injection point.",x);

    if(x.type==="CallExpression"&&isM(x.callee,"console",["log"])) add("Info","console.log left in","Debug output in production code.",x);

    if(x.type==="CallExpression"&&isId(x.callee)&&["alert","confirm","prompt"].includes(x.callee.name)) add("Low","alert / confirm / prompt","Often blocked in embedded or hosted pages.",x);

    if(x.type==="CallExpression"&&(isId(x.callee,"fetch")||isM(x.callee,null,["sendBeacon"]))) add("Info","Network call","Data leaves the page here. Review each endpoint.",x);

    if(x.type==="NewExpression"&&x.callee.type==="Identifier"&&["XMLHttpRequest","WebSocket","EventSource"].includes(x.callee.name)) add("Info","Network call","Data leaves the page here. Review each endpoint.",x);

    if(x.type==="Property"&&x.key&&(x.key.name==="method"||x.key.value==="method")&&x.value.type==="Literal"&&/^DELETE$/i.test(String(x.value.value))) add("Medium","Destructive call (DELETE, clear, removeItem)","Check for a confirmation or undo. This is the kind of action NEXUS would gate.",x);

    if(x.type==="CallExpression"&&(isM(x.callee,null,["removeItem","deleteDatabase"])||(isM(x.callee,null,["clear"])&&x.arguments.length===0))) add("Medium","Destructive call (DELETE, clear, removeItem)","Check for a confirmation or undo. This is the kind of action NEXUS would gate.",x);

    if(x.type==="CallExpression"&&x.callee.type==="MemberExpression"&&(isId(x.callee.object,"localStorage")||isId(x.callee.object,"sessionStorage")||isId(x.callee.object,"indexedDB"))) add("Info","Browser storage","Data is kept on the device.",x);

    if(x.type==="MemberExpression"&&isId(x.object,"document")&&pname(x)==="cookie") add("Info","Browser storage","Data is kept on the device.",x)  
})
}

function astAll(regions,lineOf) {
  const M=new Map();

  regions.forEach(r => {
    if(!r.ast) return;
    const add=(sev,title,note,node) => {
      if(!M.has(title)) M.set(title,{ sev,title,note,count: 0,hits: [] });
      const e=M.get(title);
      e.count++;
      if(e.hits.length<3) e.hits.push({ line: lineOf(r.start+node.start),snip: r.body.slice(node.start,node.end).replace(/\s+/g," ").slice(0,90) })    
};

    astScan(r.ast,r.body,add)  
});
  return M
}

function maskFallback(code,regions) {
  const o=code.split("");
  regions.forEach(r => {
    if(!r.ast) return;
    for(let k=0;k<r.body.length;k++)if(o[r.start+k]!=="\n") o[r.start+k]=" "  
});
  return o.join("")
}

function analyse(t,doc) {
  const F=[],lineOf=i => t.slice(0,i).split("\n").length,regions=scriptRegions(t).map(r => ({ ...r,ast: parseJS(r.body) })),codeFb=maskFallback(maskScripts(t),regions),astHits=astAll(regions,lineOf);

  for(const [sev,title,re,note] of RULES) {
    const hits=[];
    let m,c=0;
    re.lastIndex=0;

    const src=RAW_RULES.has(title)? t:codeFb;
    while((m=re.exec(src))) {
      c++;
      if(hits.length<3) hits.push({ line: lineOf(m.index),snip: t.slice(m.index,m.index+m[0].length).trim().slice(0,90) });
      if(!m[0].length) re.lastIndex++    
}

    if(c) F.push({ sev,title,note,count: c,hits })  
}

  for(const a of astHits.values()) {
    const ex=F.find(f => f.title==a.title);
    if(ex) {
      ex.count+=a.count;
      ex.hits=ex.hits.concat(a.hits).slice(0,3)    
} else F.push(a)  
}

  const bad=regions.filter(r => r.body.trim()&&!r.ast);
  if(bad.length) F.push({ sev: "Info",title: "Script could not be parsed",note: "Pattern checks ran instead for this script. Fix any syntax errors to get the full analysis.",count: bad.length,hits: [] });

  if(doc) {
    const add=(sev,title,note,count,hits=[]) => count&&F.push({ sev,title,note,count,hits }),q=s => [...doc.querySelectorAll(s)];

    add("Low","Missing <title>","Needed for tabs, bookmarks and search.",doc.title? 0:1);

    add("Low","Missing lang attribute","Screen readers need the page language.",doc.documentElement.getAttribute("lang")? 0:1);

    add("Low","No viewport meta tag","The page will not scale properly on phones.",doc.querySelector("meta[name=viewport]")? 0:1);

    add("Low","No charset declared","Accented or non-Latin text may display wrongly.",doc.querySelector("meta[charset]")? 0:1);

    add("Low","Images without alt text","Not accessible to screen readers.",q("img:not([alt])").length);

    add("Medium","iframe without sandbox","Embedded content gets full page privileges.",q("iframe:not([sandbox])").length);

    add("Low","target=_blank without rel=noopener","The opened page can reach back to this one.",q("a[target=_blank]:not([rel*=noopener])").length);

    add("Medium","Form submits to an insecure or external address","Check where entered data goes.",q("form[action]").filter(f => /^http:/i.test(f.getAttribute("action"))).length);

    add("Low","Inputs without a label","Hard to use with assistive tech.",q("input:not([type=hidden]):not([type=submit]):not([type=button]):not([type=file])").filter(i => !i.getAttribute("aria-label")&&!i.closest("label")&&!(i.id&&doc.querySelector('label[for="'+i.id+'"]'))).length);

    const ext=q("script[src]").filter(s => /^(https?:)?\/\//i.test(s.getAttribute("src")));

    add("Info","External scripts","Third-party code runs with full page access.",ext.length,[...new Set(ext.map(s => {
      try {
        return new URL(s.getAttribute("src"),"https://x").host      
} catch(e) {
        return "?"      
}    
}))].map(h => ({ line: "",snip: h })));

    add("Low","External scripts without integrity hash","A compromised CDN could change the code.",ext.filter(s => !s.integrity).length);

    add("Info","Password field present","Make sure it is only sent over HTTPS.",q("input[type=password]").length);

    add("Info","No Content-Security-Policy in the page","It may be sent as a server header instead. Check both.",doc.querySelector('meta[http-equiv="Content-Security-Policy" i]')? 0:1)  
}

  const ord={ High: 0,Medium: 1,Low: 2,Info: 3 };
  F.sort((a,b) => ord[a.sev]-ord[b.sev]);

  return { F,score: Math.max(0,100-F.reduce((s,f) => s+SEVW[f.sev],0)) }
}