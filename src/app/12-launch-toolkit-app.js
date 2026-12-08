

/* LAUNCH TOOLKIT: app profile, applicable checklist, custom items, roadmap PDF */

const RM_WHEN={ l1: P => !!(P.accounts||P.data),l4: P => !!(P.accounts||P.data),l6: P => !!(P.accounts||P.data),l7: P => !!(P.accounts||P.data),l3: P => !!P.storage,l11: P => !!P.payments,l12: P => !!(P.accounts||P.kids) };

const PROF_Q=[["accounts","Users sign up or log in"],["data","Stores personal data (names, emails, IDs, usage history)"],["payments","Takes payments or subscriptions"],["storage","Uses browser storage or cookies"],["kids","Could be used by children"]];

function roadState() {
  const A=DB.assets[CUR]||null,P=DB.road.profile||{},all=RM.concat(DB.road.custom||[]),
    items=all.filter(it => !RM_WHEN[it.id]||RM_WHEN[it.id](P)).map(it => ({ ...it,st2: rmEff(it,A) })),
    req=items.filter(i => i.req),blockers=req.filter(i => i.st2!="done");

  return { A,P,items,req,blockers,overall: req.length? Math.round(100*(req.length-blockers.length)/req.length):0,hidden: all.length-items.length }
}

function roadmapV() {
  const S=roadState(),{ A,P,items,blockers,overall }=S,col=overall==100? "#5ce7b3":overall>=50? "#5cecff":"#ffc46b",custom=DB.road.custom||[],isCustom=id => custom.some(c => c.id==id);

  const pct=list => list.length? Math.round(100*list.filter(i => i.st2=="done").length/list.length):0;

  const nodes=RM_STAGES.map(([k,l],i) => {
    const list=items.filter(x => x.st==k),p=pct(list);
    return { k,l,p,n: list.length,d: list.filter(x => x.st2=="done").length,x: 70+i*148,c: p==100? "#5ce7b3":p>0? "#5cecff":"#66708a" }  
});

  const map=`<svg viewBox="0 0 ${70+(RM_STAGES.length-1)*148+70} 196" width="100%" role="img" aria-label="Launch stage map">${nodes.slice(1).map((n,i) => `<line x1="${nodes[i].x+36}" y1="80" x2="${n.x-36}" y2="80" stroke="${nodes[i].p==100? "#5ce7b3":"#2a3248"}" stroke-width="3"/>`).join("")}${nodes.map(n => {
    const C=2*Math.PI*36;
    return `<g><circle cx="${n.x}" cy="80" r="36" fill="#0f1426" stroke="#2a3248" stroke-width="6"/><circle cx="${n.x}" cy="80" r="36" fill="none" stroke="${n.c}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C*n.p/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${n.x} 80)"/><text x="${n.x}" y="85" text-anchor="middle" fill="#f5f3ff" font-size="14" font-weight="800">${n.p}%</text><text x="${n.x}" y="146" text-anchor="middle" fill="#e8e7f8" font-size="12" font-weight="650">${esc(n.l)}</text><text x="${n.x}" y="164" text-anchor="middle" fill="#8f93b0" font-size="10">${n.d} of ${n.n} done</text></g>`  
}).join("")}</svg>`;

  const start=!A||!Object.keys(P).length? `<div class="card"><h2>Start here</h2><div class="c"><b>1.</b> Upload your app on the Pentest page and run the scan.</div><div class="c"><b>2.</b> Answer the questions below so the checklist only asks what applies to you.</div><div class="c"><b>3.</b> Work through each stage and fix what the audit raises.</div><div class="c"><b>4.</b> Export the roadmap as a PDF to share with your team or a reviewer.</div></div>`:"";

  const prof=`<div class="card"><h2>Your app</h2><p class="meta">Answer these so the checklist only asks what applies to you.</p><div class="prof-grid">${PROF_Q.map(([k,l]) => `<button class="prof ${P[k]? "on":""}" aria-pressed="${!!P[k]}" data-prof="${k}">${P[k]? "✓ ":""}${esc(l)}</button>`).join("")}</div></div>`;

  const addForm=`<div class="card"><h2>Add your own item</h2><div class="frm"><div style="flex:2;min-width:200px"><label for="cit">What still needs doing</label><input id="cit" type="text" maxlength="140" placeholder="e.g. Sign a data processing agreement with my email provider"></div><div><label for="cst">Stage</label><select id="cst">${RM_STAGES.map(([k,l]) => `<option value="${k}">${esc(l)}</option>`).join("")}</select></div><label style="display:flex;gap:6px;align-items:center"><input id="creq" type="checkbox"> Required</label><button class="pri" data-radd>Add item</button></div></div>`;

  const stages=RM_STAGES.map(([k,l]) => {
    const list=items.filter(x => x.st==k);
    if(!list.length) return "";
    return `<section class="rv-sec"><h2>${esc(l)} <span class="meta">${pct(list)}% · ${list.filter(x => x.st2=="done").length} of ${list.length}</span></h2>${list.map(it => `<div class="rm-item"><div class="rm-main"><b>${esc(it.t)}</b> ${it.req? tg("High","Required"):tg("","Recommended")}${it.legal? tg("unk","Legal"):""}${it.auto? tg("fact","From audit"):""}${isCustom(it.id)? tg("","Yours"):""}<div class="meta">${esc(it.note||"")}</div></div><div class="row" style="margin:0">${it.auto? `<span class="rm-state ${it.st2}">${it.st2=="done"? "Done":"Open"}</span>`:`<button class="rm-state ${it.st2}" data-rm="${esc(it.id)}">${it.st2=="done"? "Done":it.st2=="doing"? "In progress":"To do"}</button>`}${isCustom(it.id)? `<button data-rdel="${esc(it.id)}" aria-label="Delete item">✕</button>`:""}</div></div>`).join("")}</section>`  
}).join("");

  return `<div class="graph-head"><div><h1>Launch roadmap</h1><p class="lead">Track an app from production build to release. Items marked "From audit" follow your latest scan. Everything else is yours to tick off.</p></div></div>
 ${PDF_MSG? `<div class="integration-note">${esc(PDF_MSG)}</div>`:""}${start}
 <div class="card rm-top">${svgRing(overall,col,60,10,overall+"%",150)}<div style="flex:1;min-width:220px"><h2>${overall==100? "Ready to launch":"Not ready yet"}</h2><p class="lead" style="margin:0 0 8px">${overall==100? "Every required item is done.":`${blockers.length} required item${blockers.length==1? " is":"s are"} still open.`}</p><div class="meta">${A? `Linked to ${esc(A.name)} v${A.ver} (score ${A.score}/100)`:"No app linked yet. Scan an app on the Pentest page to track audit items automatically."}${S.hidden>0? ` · ${S.hidden} item(s) hidden for this profile`:""}</div><div class="row">${A? `<button data-review="${esc(A.id)}">Open audit review</button>`:""}<button class="pri" data-rpdf>Export roadmap PDF</button></div><div class="row"><input id="juris" type="text" value="${esc(DB.road.juris||"")}" placeholder="Launch markets, e.g. South Africa, EU, United States" aria-label="Launch markets"><button data-rjuris>Save markets</button></div></div></div>
 ${prof}<div class="card"><h2>Stage map</h2><div class="wrap">${map}</div></div>
 <div class="card"><h2>Still needed to launch (${blockers.length})</h2>${blockers.length? blockers.slice(0,10).map(b => `<div class="c"><b>${esc(b.t)}</b> <span class="meta">${esc(RM_STAGES.find(s => s[0]==b.st)[1])}</span><div class="meta">${esc(b.note||"")}</div></div>`).join("")+(blockers.length>10? `<div class="meta">and ${blockers.length-10} more below</div>`:""):'<div class="c ok">Nothing blocking launch.</div>'}</div>
 ${addForm}${stages}
 <p class="meta">Legal items are a planning checklist, not legal advice. Confirm each requirement with a lawyer in every market where you launch.</p>`}

function buildRoadmapPDF() {
  const S=roadState(),A=S.A,M=42,CW=511,pages=[];
  let pg,y;
  const np=() => {
    pg=pdfPage();
    pages.push(pg);
    y=M+6  
};
  const need=h => {
    if(y+h>770) np()  
};

  const sec=t => {
    need(40);
    pg.rect(M,y,3,14,"#2bd7f0");
    pg.text(M+10,y+11,t.toUpperCase(),9,"#1d2433",true);
    y+=30  
};

  np();
  pg.rect(0,0,595,200,"#0c1222");
  pg.rect(0,200,595,3,"#2bd7f0");

  pg.text(M,52,"NEXUS  |  LAUNCH ROADMAP",8.5,"#70eaff",true);
  pg.wrap(M,84,A? A.name:"Your app",330,22,"#ffffff",true,26);

  pg.text(M,176,`Launch markets: ${clip(DB.road.juris||"not set",70)}`,9,"#a7b2ca");

  pdfDonut(pg,480,118,52,38,[[S.overall,S.overall==100? "#1fa77a":"#d9961f"],[100-S.overall,"#2a3248"]]);

  pg.text(480-String(S.overall).length*5.5-6,124,S.overall+"%",14,"#ffffff",true);

  y=226;
  sec("Status");

  y=pg.wrap(M,y,S.overall==100? "Ready to launch: every required item is done.":`Not ready yet: ${S.blockers.length} required item(s) still open.`,CW,10,"#1d2433",true,14)+8;

  y=pg.wrap(M,y,A? `Linked audit: ${A.name} v${A.ver}, score ${A.score}/100.`:"No audit linked yet. Scan an app in NEXUS to track audit items automatically.",CW,8.5,"#67728a",false,12)+12;

  sec("Stage progress");

  RM_STAGES.forEach(([k,l]) => {
    const list=S.items.filter(i => i.st==k),d=list.filter(i => i.st2=="done").length,p=list.length? d/list.length:0;
    need(20);
    pg.text(M,y+9,l,8.5,"#1d2433",true);
    pg.rect(M+150,y+2,CW-200,9,"#e3e7f0");
    pg.rect(M+150,y+2,(CW-200)*p,9,p==1? "#1fa77a":"#5cb8e6");
    pg.text(M+CW-40,y+9,`${d}/${list.length}`,8,"#1d2433",true);
    y+=20  
});

  y+=8;
  need(60);
  sec("Still needed to launch");

  if(!S.blockers.length) y=pg.wrap(M,y,"Nothing blocking launch.",CW,9,"#1fa77a",true,13)+8;

  S.blockers.forEach((b,i) => {
    need(26);
    y=pg.wrap(M,y,`${i+1}. ${b.t}`,CW,8.5,"#1d2433",true,12);
    y=pg.wrap(M+14,y,`${RM_STAGES.find(s => s[0]==b.st)[1]}. ${b.note||""}`,CW-14,7.5,"#67728a",false,10)+5  
});

  RM_STAGES.forEach(([k,l]) => {
    const list=S.items.filter(i => i.st==k);
    if(!list.length) return;
    sec(l);
    list.forEach(it => {
      need(18);
      const box=it.st2=="done"? "[x]":it.st2=="doing"? "[~]":"[ ]";
      pg.text(M,y+8,box,8.5,it.st2=="done"? "#1fa77a":"#1d2433",true);
      y=pg.wrap(M+26,y,`${it.t}${it.req? " (required)":""}${it.auto? " (from audit)":""}`,CW-26,8.5,it.st2=="done"? "#67728a":"#1d2433",false,12)+4    
})  
});

  if(S.hidden>0) {
    need(20);
    y=pg.wrap(M,y+6,`${S.hidden} item(s) were hidden because they do not apply to this app's profile.`,CW,7.5,"#67728a",false,10)  
}

  need(60);
  sec("Disclaimer");
  pg.wrap(M,y,"This roadmap is a planning aid, not legal advice. Requirements differ by country and change over time. Confirm every legal item with a qualified lawyer in each launch market.",CW,8,"#67728a",false,12);

  pages.forEach((p,i) => {
    p.rect(M,806,CW,.6,"#d9deea");
    p.text(M,818,"NEXUS launch roadmap  |  Generated locally in your browser",7,"#79839b");
    p.text(595-M-60,818,`Page ${i+1} of ${pages.length}`,7,"#79839b")  
});

  return PDF.build(pages.map(p => p.ops))
}

async function exportRoadmapPDF() {
  const A=DB.assets[CUR];
  await saveFile(buildRoadmapPDF(),"nexus-launch-roadmap"+(A? "-"+fileSlug(A.name):"")+".pdf");
  route(1)
}