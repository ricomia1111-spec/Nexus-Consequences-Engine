
/* FULL AUDIT REVIEW: a window with every section of the audit, exportable to PDF */

let REVIEW=null,PDF_MSG="";

function auditData(A) {
  const fs=allFindings(A),open=fs.filter(f => f.status=="open"&&f.sev!="Info"),cats={};

  open.forEach(f => {
    const k=(f.owasp||"-").split(" ")[0].replace("-","Other");
    cats[k]=(cats[k]||0)+1  
});

  const ev={};
  DB.ev.forEach(e => ev[e.type]=(ev[e.type]||0)+1);

  return { fs,open,cats,ev,plan: remediationPlan(A),chains: chainsFor(A,fs),counts: { High: open.filter(f => f.sev=="High").length,Medium: open.filter(f => f.sev=="Medium").length,Low: open.filter(f => f.sev=="Low").length,resolved: fs.filter(f => f.status=="resolved").length,accepted: fs.filter(f => f.status=="accepted").length } }
}

function svgDonut(segs,size,label) {
  const tot=segs.reduce((s,x) => s+x[0],0),R=size/2-6,r=R*.66,c=size/2,live=segs.filter(s => s[0]);

  const txt=`<text x="${c}" y="${c+size/10}" text-anchor="middle" fill="#f5f3ff" font-size="${Math.round(size/4.2)}" font-weight="800">${esc(label)}</text>`;

  if(!tot||live.length==1) return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}"><circle cx="${c}" cy="${c}" r="${(R+r)/2}" fill="none" stroke="${live[0]? live[0][1]:"#2a3248"}" stroke-width="${R-r}"/>${txt}</svg>`;

  let a=-Math.PI/2;
  const P=(t,rad) => [c+rad*Math.cos(t),c+rad*Math.sin(t)];

  const paths=live.map(([v,col]) => {
    const b=a+2*Math.PI*v/tot,lg=b-a>Math.PI? 1:0,[x1,y1]=P(a,R),[x2,y2]=P(b,R),[x3,y3]=P(b,r),[x4,y4]=P(a,r);
    a=b;

    return `<path d="M${x1} ${y1} A${R} ${R} 0 ${lg} 1 ${x2} ${y2} L${x3} ${y3} A${r} ${r} 0 ${lg} 0 ${x4} ${y4}Z" fill="${col}"/>`  
}).join("");

  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}">${paths}${txt}</svg>`
}

function svgLine(vals,w=520,h=170) {
  const yy=v => 10+(h-44)*(1-v/100),P=vals.map((v,i) => [34+(vals.length==1? (w-68)/2:i*(w-68)/(vals.length-1)),yy(v)]);

  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Score history">${[0,50,100].map(v => `<line x1="34" x2="${w-20}" y1="${yy(v)}" y2="${yy(v)}" stroke="#2a3248"/><text x="0" y="${yy(v)+4}" fill="#8f93b0" font-size="10">${v}</text>`).join("")}${P.length>1? `<polyline fill="none" stroke="#5cecff" stroke-width="2.5" points="${P.map(p => p.join(",")).join(" ")}"/>`:""}${P.map((p,i) => `<circle cx="${p[0]}" cy="${p[1]}" r="4.5" fill="#5cecff"/><text x="${p[0]}" y="${h-4}" text-anchor="middle" fill="#8f93b0" font-size="10">v${i+1}: ${vals[i]}</text>`).join("")}</svg>`
}

function reviewOverlay(A) {
  const d=auditData(A),SCc={ High: "#ff5d7d",Medium: "#ffc46b",Low: "#87bfff" },
    scC=A.score>=90? "#5ce7b3":A.score>=70? "#ffc46b":"#ff5d7d",S=A.surf,sec=(t,b) => `<section class="rv-sec"><h2>${t}</h2>${b}</section>`,
    kv=(k,v) => `<div class="c"><span class="meta">${k}</span><br><b>${v}</b></div>`,
    fIt=f => `<div class="c"><b>${esc(f.title)}</b> ${tg(f.sev,f.sev)} <span class="meta">${esc(f.owasp)} · ${esc(f.cwe)}</span><div class="meta">${esc(f.note)}</div>${f.hits[0]? `<div class="snip">${f.hits[0].line? "line "+f.hits[0].line+": ":""}${esc(f.hits[0].snip)}</div>`:""}<div class="meta"><b>Fix:</b> ${esc(f.fix||"Review and remediate.")}</div><div class="meta"><b>Verify:</b> ${esc(f.confirm||"Re-scan after the fix and confirm the pattern is gone.")}</div></div>`,
    road=(t,sv) => {
      const items=d.plan.filter(f => f.sev==sv);
      return `<div class="c"><b>${t}</b><span class="meta"> · ${items.length} item${items.length==1? "":"s"}</span>${items.map((f,i) => `<div class="meta">${i+1}. ${esc(f.title)}: ${esc(f.fix||"Review and remediate.")}</div>`).join("")||'<div class="meta">None open.</div>'}</div>`    
},
    notice=PDF_MSG? `<div class="integration-note">${esc(PDF_MSG)}</div>`:"";

  const nodeTypes={};
  Object.values(DB.nodes).forEach(n => nodeTypes[n.type]=(nodeTypes[n.type]||0)+1);

  const dec=["verified","pending","blocked","rejected","needs_followup"].map(s => [s.replace("_"," "),DB.acts.filter(a => a.status==s).length]);

  return `<div class="rv-ov" role="dialog" aria-modal="true" aria-label="Full audit review"><div class="rv-bar"><div><b>${esc(A.name)}</b> <span class="meta">Full audit review · v${A.ver}</span></div><div class="row" style="margin:0"><button class="pri" data-pdf>Export PDF</button><button data-review-close>Close</button></div></div>
<div class="rv-body">${notice}
<header class="rv-hero"><div><span class="meta">NEXUS SECURITY AUDIT</span><h1>${esc(A.name)}</h1><p class="lead">${esc(A.scope? "Scope: "+A.scope:"Scope not stated")} · ${new Date().toLocaleDateString()}</p></div><div>${svgDonut([[A.score,scC],[100-A.score,"#2a3248"]],150,String(A.score))}<div class="meta" style="text-align:center">Score / 100</div></div></header>
${sec("Summary",`<div class="g4"><div class="card stat"><b>${d.counts.High}</b><small>high open</small></div><div class="card stat"><b>${d.counts.Medium}</b><small>medium open</small></div><div class="card stat"><b>${d.counts.Low}</b><small>low open</small></div><div class="card stat"><b>${d.counts.resolved}</b><small>resolved</small></div></div><p class="lead" style="margin-top:14px">This review covers ${d.open.length} open finding(s) across ${d.fs.length} checks. Static checks cannot see runtime or server behaviour, so every finding needs human confirmation before it counts as a vulnerability.</p>`)}
${sec("Charts",`<div class="rv-grid3"><div class="c"><b>Severity mix</b><div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:8px">${svgDonut(["High","Medium","Low"].map(s => [d.counts[s],SCc[s]]),130,String(d.open.length))}<div class="meta">${["High","Medium","Low"].map(s => `<div><span style="color:${SCc[s]}">●</span> ${s}: ${d.counts[s]}</div>`).join("")}</div></div></div><div class="c"><b>Open findings by OWASP category</b><div style="margin-top:8px">${Object.keys(d.cats).length? barSVG(Object.entries(d.cats).sort((a,b) => b[1]-a[1]).slice(0,7).map(([k,v]) => [k,v,"#ff5d7d"])):'<div class="meta">No open categories.</div>'}</div></div><div class="c"><b>Score history</b><div style="margin-top:8px">${svgLine(A.hist.map(h => h.score))}</div></div></div>`)}
${sec("Attack surface",`<div class="g4">${kv("Input sources",S.src)}${kv("Form fields",S.fields)}${kv("Endpoints",S.eps.length)}${kv("Script hosts",S.hosts.length)}</div><div class="meta" style="margin-top:10px">Endpoints: ${esc(S.eps.join(", ")||"none found")}. Script hosts: ${esc(S.hosts.join(", ")||"none")}. Inline scripts: ${S.inl? "yes":"no"}.</div>`)}
${sec("Findings",d.open.length? d.open.slice().sort((a,b) => SEVN[b.sev]-SEVN[a.sev]).map(fIt).join(""):'<div class="c ok">No open findings.</div>')}
${sec("Red team: attack chains",d.chains.length? d.chains.map(c => `<div class="c"><b>${esc(c.name)}</b> ${tg(c.sev,c.sev)}<div class="meta">Precondition: ${esc(c.pre)}</div><ol class="steps-list">${c.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol><div class="meta"><b>Safe check:</b> ${esc(c.check)}</div></div>`).join(""):'<div class="c ok">No attack chain found from the open findings.</div>')}
${sec("Recommendations roadmap",`<div class="rv-grid3">${road("Immediate","High")}${road("Next","Medium")}${road("Hygiene","Low")}</div>`)}
${sec("Dependencies and agent activity",`<div class="rv-grid2"><div class="c"><b>Context graph</b><div class="meta">${Object.entries(nodeTypes).map(([t,n]) => `${esc(t)}: ${n}`).join(" · ")||"empty"}</div><div class="meta">${DB.edges.length} relationships</div></div><div class="c"><b>Decisions</b>${dec.map(([l,n]) => `<div class="meta">${esc(l)}: ${n}</div>`).join("")}</div><div class="c"><b>Audit trail</b><div class="meta">Chain: ${chainOK()? "intact":"BROKEN"} · ${DB.ev.length} events</div>${barSVG(Object.entries(d.ev).sort((a,b) => b[1]-a[1]).slice(0,6).map(([k,v]) => [k,v,"#5cecff"]))}</div><div class="c"><b>Blue team CSP</b><div class="meta">Available in the Blue team tab on the Pentest page.</div></div></div>`)}
${sec("Method and limitations",`<p class="meta">NEXUS ran a static pattern review of the uploaded HTML and JavaScript inside the browser. It did not execute the application or test server-side controls. Findings need human review and safe validation within authorised scope. This review does not replace a full penetration test.</p>`)}
</div></div>`}

async function saveFile(blob,name) {
  let dl=null;
  try {
    if(window.claude) dl=await Promise.race([window.claude.use("downloads"),new Promise(r => setTimeout(() => r(null),3000))])  
} catch(e) {
    dl=null  
}

  if(dl) {
    try {
      await dl.save({ filename: name,data: blob });
      PDF_MSG="Saved "+name;
      return    
} catch(e) {
      if(e&&e.code=="declined") {
        PDF_MSG="Save cancelled.";
        return      
}    
}  
}

  dlFile(name,blob,"application/pdf");
  PDF_MSG="If no download started, open this page in a browser tab and export again. Your PDF is "+name+"."
}

async function exportPDF() {
  const A=DB.assets[CUR];
  if(!A) return;
  emit("assessment_exported","you",A.id,"PDF report v"+A.ver);

  await saveFile(buildReportPDF(A),fileSlug(A.name)+"-nexus-audit-v"+A.ver+".pdf");
  route(1)
}