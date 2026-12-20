

/* INGEST: file -> findings -> graph. The only way data enters the system. */

function ingest(name,t,size,scope) {

  const py=isPy(name),doc=!py&&/<html|<!doctype|<body|<head/i.test(t)? new DOMParser().parseFromString(t,"text/html"):null,{ F,score }=py? analysePy(t):analyse(t,doc),id="app:"+name,old=DB.assets[id],q=s => doc? [...doc.querySelectorAll(s)]:[];

  const hosts=[...new Set(q("script[src]").filter(s => /^(https?:)?\/\//i.test(s.getAttribute("src"))).map(s => hostOf(s.getAttribute("src"))).filter(Boolean))].slice(0,10);

  const eps=[...new Set([...t.matchAll(py? /(?:(?:requests|httpx)\.(?:get|post|put|patch|delete)|urlopen)\(\s*["']([^"']+)/g:/fetch\(\s*["'`]([^"'`]+)/g)].map(m => /^https?:\/\//i.test(m[1])? (hostOf(m[1])||"?"):"same-origin"))].slice(0,8);

  const surf={ src: py? 0:(t.match(/location\.(?:hash|search|href)|document\.referrer|window\.name|addEventListener\(\s*["']message/g)||[]).length,eps,fields: q("input,textarea,select").length,hosts,inl: !py&&q("script:not([src])").length>0||!py&&/\son\w+\s*=\s*["']/.test(t) };

  DB.edges=DB.edges.filter(e => e.src!=id);
  DB.nodes[id]={ id,type: "app",label: name };

  const dep=(nid,type,label,rel,sev) => {
    DB.nodes[nid]=Object.assign(DB.nodes[nid]||{},{ id: nid,type,label,sev });
    DB.edges.push({ src: id,dst: nid,rel })  
},has=s => F.some(f => f.title.startsWith(s));

  hosts.forEach(h => dep("host:"+h,"script host",h,"loads script from",has("External scripts without")? "Low":"Info"));

  eps.forEach(h => dep("api:"+h,"api",h,"calls","Info"));

  if(has("Possible hard-coded")) dep("secret:"+name,"secret","Exposed key in "+name,"embeds","High");

  if(has("Destructive")) dep("op:"+name,"operation","Destructive calls in "+name,"performs","Medium");

  if(has("Browser storage")) dep("store:browser","storage","Browser storage","persists to","Info");

  q("form[action]").forEach(f => {
    const a=f.getAttribute("action");
    dep("form:"+a,"form",a.slice(0,40),"posts to",/^http:/i.test(a)? "Medium":"Info")  
});

  for(const k in DB.nodes) if(DB.nodes[k].type!="app"&&!DB.edges.some(e => e.dst==k)) delete DB.nodes[k];

  const prev=old? old.F:[],nowT=F.map(f => f.title);
  let nw=0,rs=0;

  const merged=F.map(f => {
    const p=prev.find(x => x.title==f.title&&x.src!="action");
    let status="open";
    if(p) {
      status=p.status=="accepted"? "accepted":"open";
      if(p.status=="resolved"&&f.sev!="Info") {
        nw++;
        emit("finding_reopened","system",id,f.title)      
}    
} else if(f.sev!="Info") {
      nw++;
      emit("finding_opened","system",id,f.title)    
}
    return Object.assign(f,{ status })  
});

  prev.forEach(p => {
    if(nowT.includes(p.title)&&p.src!="action") return;
    if(p.status!="resolved") {
      rs++;
      emit("finding_resolved","system",id,p.title)    
}
    merged.push(Object.assign({},p,{ status: "resolved" }))  
});

  const ver=old? old.ver+1:1,hist=(old? old.hist:[]).concat([{ v: ver,score,ts: Date.now(),nw,rs }]);

  DB.assets[id]={ id,name,ver,scope: scope||(old? old.scope:""),score,F: merged,surf,hist,size,deep: { checks: py? []:deepScan(t) } };

  SOURCES.set(id,t);
  delete AI_OUT[id+"|red"];
  delete AI_OUT[id+"|blue"];
  emit("asset_ingested","you",id,"v"+ver+" score "+score+", "+nw+" new, "+rs+" resolved");
  return id
}