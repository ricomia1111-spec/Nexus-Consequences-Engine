

/* ROUTER + EVENTS */

const R=[["overview","Overview"],["upload","Pentest"],["graph","Context graph"],["ask","Check an action"],["agents","Agents"],["apps","Integrations"],["roadmap","Roadmap"],["audit","Audit log"]];

function route(keep) {
  let r=location.hash.slice(1);
  if(!V[r]) r="overview";
  const y=scrollY;
  if(!CUR||!DB.assets[CUR]) CUR=Object.keys(DB.assets)[0]||null;

  $("#nav").innerHTML=R.map(([k,l]) => `<a href="#${k}" class="${k==r? "on":""}">${l}</a>`).join("");
  $("#m").innerHTML=V[r]();
  $("#ov").innerHTML=REVIEW&&DB.assets[REVIEW]? reviewOverlay(DB.assets[REVIEW]):"";
  keep===1? scrollTo(0,y):scrollTo(0,0);
  if(r=="upload") bindUp()
}

function bindUp() {
  const d=$("#drop"),f=$("#file");
  d.onclick=() => f.click();
  d.onkeydown=e => {
    if(e.key=="Enter") f.click()  
};
  f.onchange=() => {
    const x=f.files[0];
    f.value="";
    x&&scan(x)  
};
  $("#auth").onchange=() => {
    if($("#auth").checked&&PENDING) {
      const x=PENDING;
      PENDING=null;
      scan(x)    
}  
};

  d.ondragover=e => {
    e.preventDefault();
    d.classList.add("hot")  
};
  d.ondragleave=() => d.classList.remove("hot");
  d.ondrop=e => {
    e.preventDefault();
    d.classList.remove("hot");
    e.dataTransfer.files[0]&&scan(e.dataTransfer.files[0])  
}
}

function scan(file) {
  const m=$("#msg"),sc=$("#scope").value;
  if(!$("#auth").checked) {
    PENDING=file;
    m.innerHTML='<div class="card bad">Tick the box above to confirm you are authorised. The scan will then start.</div>';
    return  
}
  PENDING=null;

  if(file.size>5e6) {
    m.innerHTML='<div class="card bad">File is over 5 MB. Please upload a smaller file.</div>';
    return  
}

  file.text().then(t => {
    CUR=ingest(file.name,t,file.size,sc);
    TAB="ov";
    route()  
}).catch(() => {
    m.innerHTML='<div class="card bad">Could not read that file.</div>'  
})
}

const SA=`<!doctype html><html><head><title>Shop</title></head><body><button onclick="del()">Delete order</button><script src="https://cdn.example.com/lib.js"><\/script><script>const apiKey="sk-demo-0000000000000000";const q=location.hash.slice(1);document.getElementById("o").innerHTML="<b>"+q+"</b>";function del(){fetch("https://api.example.org/orders/1",{method:"DELETE"})}localStorage.setItem("cart","1");<\/script></body></html>`,
  SB=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Blog</title></head><body><form action="http://comments.example.net/post"><input name="c" aria-label="comment"></form><script src="https://cdn.example.com/lib.js"><\/script><script>fetch("https://api.example.org/posts").then(r=>r.json());<\/script></body></html>`;

document.addEventListener("keydown",e => {
  const n=e.target.closest("[data-nd]");
  if(n&&(e.key==="Enter"||e.key===" ")) {
    e.preventDefault();
    SEL=n.dataset.nd;
    route(1)  
}
});

document.addEventListener("click",e => {
  const t=e.target.closest("[data-go],[data-t],[data-as],[data-acc],[data-nd],[data-ap],[data-rj],[data-pre],[data-sub],[data-sample],[data-reset],[data-reset2],[data-ag],[data-cp],[data-gz],[data-greset],[data-connect],[data-own],[data-export-report],[data-export-audit],[data-run],[data-pdf],[data-review],[data-review-close],[data-rm],[data-rjuris],[data-prof],[data-radd],[data-rdel],[data-rpdf]");
  if(!t) return;
  const d=t.dataset;

  if(d.exportReport!==undefined) {
    exportAssessment();
    return  
}

  if(d.exportAudit!==undefined) {
    exportAuditLog(d.exportAudit);
    route(1);
    return  
}

  if(d.rm!==undefined) {
    toggleRM(d.rm);
    route(1);
    return  
}

  if(d.prof!==undefined) {
    DB.road.profile=DB.road.profile||{};
    DB.road.profile[d.prof]=!DB.road.profile[d.prof];
    save();
    route(1);
    return  
}

  if(d.radd!==undefined) {
    const t=($("#cit").value||"").trim();
    if(t) {
      DB.road.custom=DB.road.custom||[];
      DB.road.custom.push({ id: "c"+Date.now().toString(36),st: $("#cst").value,t: t.slice(0,140),req: $("#creq").checked? 1:0,note: "Added by you." });
      save()    
}
    route(1);
    return  
}

  if(d.rdel!==undefined) {
    DB.road.custom=(DB.road.custom||[]).filter(c => c.id!=d.rdel);
    delete DB.road[d.rdel];
    save();
    route(1);
    return  
}

  if(d.rpdf!==undefined) {
    exportRoadmapPDF();
    return  
}

  if(d.rjuris!==undefined) {
    DB.road.juris=($("#juris").value||"").trim();
    save();
    route(1);
    return  
}

  if(d.review!==undefined) {
    REVIEW=d.review;
    PDF_MSG="";
    route(1);
    return  
}

  if(d.reviewClose!==undefined) {
    REVIEW=null;
    route(1);
    return  
}

  if(d.pdf!==undefined) {
    exportPDF();
    return  
}

  if(d.run!==undefined) {
    const ag=DB.agents.find(a => a.n==d.run),f=AGENT_RUNS[d.run];
    RUN_OUT={ n: d.run,html: ag&&ag.on===0? note("This agent is turned off. Turn it on in the table below to run it."):f? f():"" };
    route(1);
    return  
}

  if(d.connect!==undefined) {
    const id=d.connect,work=SRC.find(s => s[0]==id),runtime=id.startsWith("runtime:")&&RUNTIMES.find(r => r[0]==id.slice(8));
    CONNECT_NOTICE=runtime? runtime[1]+" is planned as an optional direct browser connection using your own key, held in memory only. It is not connected yet; browser CORS and provider policy must allow direct calls.":work? work[1]+" is optional and not connected yet. NEXUS will prioritize local file import; direct sync can be added if the service supports secure browser OAuth and limited scopes.":"This optional connector is planned for local-first use and is not connected yet.";
    route(1);
    return  
}

  if(d.own!==undefined) {
    const name=$("#ownName").value.trim(),protocol=$("#ownProtocol").value,endpoint=$("#ownEndpoint").value.trim();
    if(!name||!endpoint) {
      OWN_MANIFEST="Add an agent name and endpoint to prepare a manifest."    
} else {
      try {
        const u=new URL(endpoint);
        if(!["https:","http:"].includes(u.protocol)) throw new Error();
        OWN_MANIFEST=JSON.stringify({ name,protocol,endpoint: u.href,connectionStatus: "manifest-only-not-connected",auth: { mode: "configured-by-user",credentialsIncluded: false,storage: "memory-only-when-connected" },requirements: ["endpoint permits browser CORS requests","user supplies credentials directly to the endpoint"],capabilities: ["propose-action","receive-context","report-outcome"] },null,2)      
} catch(e) {
        OWN_MANIFEST="Enter a valid http or https agent endpoint."      
}    
}
    route(1);
    return  
}

  if(d.gz!==undefined) {
    window.NEXUS_GRAPH_ZOOM=Math.max(.65,Math.min(1.6,window.NEXUS_GRAPH_ZOOM+Number(d.gz)));
    route(1);
    return  
}

  if(d.greset!==undefined) {
    SEL=null;
    window.NEXUS_GRAPH_ZOOM=1;
    route(1);
    return  
}

  if(d.as!==undefined&&DB.assets[d.as]) {
    CUR=d.as;
    TAB="ov"  
}

  if(d.go) {
    location.hash=d.go;
    if(location.hash.slice(1)==d.go&&d.as===undefined) route(); else if(d.as!==undefined) route()  
}
  else if(d.t) {
    TAB=d.t;
    route(1)  
} else if(d.as!==undefined) route(1)
  else if(d.acc) {
    const j=d.acc.lastIndexOf("|"),A=DB.assets[d.acc.slice(0,j)],f=A.F[+d.acc.slice(j+1)];
    f.status="accepted";
    emit("risk_accepted","you",A.id,f.title);
    route(1)  
}
  else if(d.nd!==undefined) {
    SEL=d.nd;
    route(1)  
}
  else if(d.ap) {
    decide(+d.ap,1);
    route(1)  
} else if(d.rj) {
    decide(+d.rj,0);
    route(1)  
}
  else if(d.pre!==undefined) {
    PRE=d.pre;
    location.hash="ask"  
}
  else if(d.sub!==undefined) {
    AG=$("#ag").value;
    VB=$("#vb").value;
    PRE=$("#tg").value;
    const a=submit(AG,VB,PRE);
    if(a) LAST=a.id;
    route(1)  
}
  else if(d.sample!==undefined) {
    ingest("shop.html",SA,SA.length,"Sample");
    ingest("blog.html",SB,SB.length,"Sample");
    CUR="app:shop.html";
    location.hash="overview";
    route()  
}
  else if(d.reset!==undefined) {
    RST=1;
    route(1)  
} else if(d.reset2!==undefined) {
    DB=fresh();
    save();
    CUR=LAST=SEL=PRE=null;
    RST=0;
    route()  
}
  else if(d.ag) {
    const [i,k]=d.ag.split(":");
    const ag=DB.agents[+i];
    if(k=="on") {
      ag.on=ag.on===0? 1:0;
      emit("agent_toggled","you","agent:"+ag.n,ag.on? "turned on":"turned off");
      route(1);
      return    
}
    if(["Red Team Agent","Blue Team Agent"].includes(ag.n)) return;
    ag[k]^=1;
    emit("permission_changed","you","agent:"+ag.n,(k=="w"? "write":"remove")+" "+(ag[k]? "granted":"revoked"));
    route(1)  
}
  else if(d.cp!==undefined) {
    const x=$("#md");
    x.select();
    try {
      navigator.clipboard.writeText(x.value)    
} catch(er) {
      document.execCommand("copy")    
}  
}
});

document.addEventListener("keydown",e => {
  if(e.key==="Escape"&&REVIEW) {
    REVIEW=null;
    route(1)  
}
});

window.addEventListener("hashchange",() => route());
route();


document.addEventListener("keydown",e => {
  if(e.key==="Escape"&&SEL&&location.hash==="#graph") {
    SEL=null;
    route(1);
  }
});
