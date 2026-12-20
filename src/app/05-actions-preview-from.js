

/* ACTIONS: preview from the graph -> approval -> execute -> verify -> findings */

function pv(a) {
  const g=DB.agents.find(x => x.n==a.agent),c=closure(a.target),d=Object.keys(c).filter(k => c[k]==1),i=Object.keys(c).filter(k => c[k]>1),ok=g.on!==0&&(a.verb=="remove"? g.r:g.w),
    sc={ remove: 3,modify: 2,disable: 1 }[a.verb]+d.length+.5*i.length+(DB.nodes[a.target]?.type=="app"&&a.verb=="remove"? 3:0),
    tier=!ok? "block":a.verb=="remove"||sc>=4? "approve":sc>=2? "notify":"silent";

  return {    
dids: d,direct: d.map(lab),indirect: i.map(lab),tier,why: ok? `score ${sc.toFixed(1)}: ${d.length} direct and ${i.length} indirect dependents`:g.on===0? "this agent is turned off":"this agent has no "+(a.verb=="remove"? "remove":"write")+" permission",
    unknown: SRC.filter(s => !s[3]).map(s => s[1]+" is not connected, so dependencies there are invisible").concat(["The graph only knows about uploaded files. The live system may have changed since."]),
    rev: a.verb=="remove"? "Not reversible until the owning app is uploaded again":"Reversible",alts: a.verb=="remove"? ["Disable instead of removing","Update the "+(d.length? "dependent apps":"owners")+" first, then remove"]:["Apply to one app first","Re-scan after the change"]  
}
}

const fp=p => JSON.stringify([p.dids,p.indirect,p.tier]);

function submit(agent,verb,target) {
  if(!DB.nodes[target]||!DB.agents.find(a => a.n==agent)) return null;

  const a={ id: DB.acts.length+1,agent,verb,target,label: lab(target),type: DB.nodes[target].type };
  a.pv=pv(a);
  a.fp=fp(a.pv);
  DB.acts.push(a);

  emit("submitted",agent,"act:"+a.id,verb+" "+a.label+" ("+a.pv.tier+")");

  if(a.pv.tier=="block") {
    a.status="blocked";
    emit("blocked","system","act:"+a.id,a.pv.why)  
} else if(a.pv.tier=="approve") a.status="pending"; else run(a);
  save();
  return a
}

function decide(id,yes) {
  const a=DB.acts.find(x => x.id==id);
  if(!a||a.status!="pending") return;

  if(!yes) {
    a.status="rejected";
    emit("rejected","you","act:"+id,a.verb+" "+a.label);
    return  
}

  if(!DB.nodes[a.target]) {
    a.status="stale";
    emit("stale","system","act:"+id,"target no longer exists");
    return  
}

  const p=pv(a);
  if(fp(p)!=a.fp) {
    a.pv=p;
    a.fp=fp(p);
    a.chg=1;
    emit("preview_changed","system","act:"+id,"graph changed since the preview");
    if(p.tier=="block") a.status="blocked";
    return  
}

  emit("approved","you","act:"+id,a.verb+" "+a.label);
  run(a)
}

function run(a) {
  const rm=a.verb=="remove",dep=a.pv.dids.slice();

  if(rm) {
    delete DB.nodes[a.target];
    DB.edges=DB.edges.filter(e => e.src!=a.target&&e.dst!=a.target)  
} else DB.nodes[a.target][a.verb=="modify"? "mod":"off"]=1;

  a.checks=[{ c: rm? "Target removed from the model":"Target marked "+a.verb,ok: rm? !DB.nodes[a.target]:!!DB.nodes[a.target] },{ c: "Nothing left pointing at the target",ok: !rm||!DB.edges.some(e => e.dst==a.target||e.src==a.target) },{ c: dep.length? "Dependents still work (affected: "+a.pv.direct.join(", ")+")":"No dependents affected",ok: !dep.length }];

  dep.forEach(id => {
    const A=DB.assets[id];
    if(!A) return;
    const t=(rm? "Broken dependency: ":"Dependency changed: ")+a.label;
    if(!A.F.some(f => f.title==t&&f.status=="open")) {
      A.F.push({ title: t,sev: rm? "Medium":"Low",note: `Caused by ${a.agent} (decision #${a.id}). ${rm? "Update the app or restore the dependency":"Re-test the app"}, then upload the new version to confirm.`,count: 1,hits: [],status: "open",src: "action",act: a.id });
      emit("finding_opened","system",id,t)    
}  
});

  a.status=a.checks.every(x => x.ok)? "verified":"needs_followup";
  emit("executed","system","act:"+a.id,a.status)
}



function dlFile(name,content,type) {
  const blob=new Blob([content],{ type }),url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;
  a.download=name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url),1500)
}

function fileSlug(s) {
  return String(s||"nexus-audit").normalize("NFKD").replace(/[^a-z0-9]+/gi,"-").replace(/^-|-$/g,"").toLowerCase()||"nexus-audit"
}

function exportAuditLog(fmt) {
  emit("audit_log_exported","you","audit-log",fmt.toUpperCase()+" export");
  const rows=DB.ev.map(e => ({ sequence: e.q,timestamp: new Date(e.ts).toISOString(),type: e.type,actor: e.actor,reference: e.ref,detail: e.msg,hash: e.h })),date=new Date().toISOString().slice(0,10);
  if(fmt=="json") {
    const out={ product: "NEXUS",exportedAt: new Date().toISOString(),chainValid: chainOK(),chainHead: rows.length? rows[rows.length-1].hash:null,events: rows };
    dlFile("nexus-audit-log-"+date+".json",JSON.stringify(out,null,2),"application/json;charset=utf-8");
    return  
}
  const cols=["sequence","timestamp","type","actor","reference","detail","hash"],q=v => '"'+String(v??"").replace(/"/g,'""')+'"',csv=[cols.join(","),...rows.map(r => cols.map(k => q(r[k])).join(","))].join("\r\n");
  dlFile("nexus-audit-log-"+date+".csv",csv,"text/csv;charset=utf-8")
}

function exportAssessment() {
  const A=DB.assets[CUR];
  if(!A) return;
  emit("assessment_exported","you",A.id,"professional HTML report v"+A.ver);
  const date=new Date().toLocaleString(),high=A.F.filter(f => f.sev=="High"&&f.status=="open").length,medium=A.F.filter(f => f.sev=="Medium"&&f.status=="open").length,low=A.F.filter(f => f.sev=="Low"&&f.status=="open").length,openN=high+medium+low;

  const findings=A.F.slice().sort((a,b) => ({ High: 0,Medium: 1,Low: 2,Info: 3 }[a.sev]??4)-({ High: 0,Medium: 1,Low: 2,Info: 3 }[b.sev]??4)).map((f,i) => {
    const m=mp(f);
    return `<article class="finding"><div class="finding-top"><span class="num">${String(i+1).padStart(2,"0")}</span><h2>${esc(f.title)}</h2><span class="pill ${fileSlug(f.sev)}">${esc(f.sev)}</span><span class="pill state">${esc(f.status.replace("_"," "))}</span></div><p>${esc(f.note)}</p>${f.hits?.length? `<div class="evidence"><b>Evidence</b>${f.hits.map(h => `<code>${h.line? "Line "+h.line+": ":""}${esc(h.snip)}</code>`).join("")}</div>`:""}${m? `<p class="disclaimer">OWASP ${esc(m[0])} · CWE ${esc(m[1])} · ATT&amp;CK ${esc(m[2])}</p><div class="recommend"><div><b>Recommended fix</b><p>${esc(m[5])}</p></div><div><b>Monitor</b><p>${esc(m[6])}</p></div></div>`:""}</article>`  
}).join("")||'<p>No findings were recorded for this version.</p>';

  const history=A.hist.map(h => `<tr><td>v${h.v}</td><td>${h.score}/100</td><td>${h.nw}</td><td>${h.rs}</td><td>${new Date(h.ts).toLocaleDateString()}</td></tr>`).join("");

  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>NEXUS Security Assessment — ${esc(A.name)}</title><style>*{box-sizing:border-box}body{margin:0;background:#f3f5fb;color:#182137;font:14px/1.65 Inter,Segoe UI,Arial,sans-serif}.page{max-width:980px;margin:38px auto;padding:0 24px}.cover{position:relative;overflow:hidden;padding:42px 46px;border-radius:22px;background:radial-gradient(ellipse at 92% 0,rgba(114,90,231,.4),transparent 38%),radial-gradient(ellipse at 0 100%,rgba(44,206,221,.24),transparent 40%),linear-gradient(135deg,#101626,#161b31 60%,#24213d);color:#f6f8ff;box-shadow:0 24px 60px rgba(23,31,57,.22)}.brand{display:flex;align-items:center;gap:12px;color:#77eaff;font-size:12px;font-weight:800;letter-spacing:.2em}.mark{width:34px;height:34px;border:1px solid rgba(109,232,255,.55);border-radius:11px;display:grid;place-items:center;background:linear-gradient(145deg,rgba(73,220,240,.2),rgba(156,130,255,.19))}.mark svg{width:29px;height:29px;filter:drop-shadow(0 0 6px rgba(92,236,255,.4))}.eyebrow{margin:37px 0 8px;color:#7ceaff;font-size:10px;font-weight:800;letter-spacing:.19em;text-transform:uppercase}.cover h1{max-width:690px;margin:0;font-size:35px;line-height:1.13;letter-spacing:-.04em}.subtitle{max-width:650px;margin:13px 0 0;color:#c0c8dd}.meta-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-top:30px}.meta-box{padding:12px 14px;border:1px solid rgba(198,207,241,.16);border-radius:12px;background:rgba(255,255,255,.055)}.meta-box small{display:block;color:#a7b2ca;font-size:9px;font-weight:800;letter-spacing:.13em;text-transform:uppercase}.meta-box b{display:block;margin-top:5px;font-size:12px;overflow-wrap:anywhere}.section{margin:26px 0;padding:25px 28px;border:1px solid #e2e6f0;border-radius:17px;background:#fff;box-shadow:0 9px 27px rgba(30,42,71,.045)}.section h2{margin:0 0 13px;font-size:16px;letter-spacing:-.02em}.summary{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}.metric{padding:15px;border-radius:13px;background:#f5f7fc;border:1px solid #e7eaf3}.metric b{display:block;font-size:26px;line-height:1.1;letter-spacing:-.04em;color:#28314b}.metric span{display:block;margin-top:7px;color:#66708a;font-size:9px;font-weight:800;letter-spacing:.11em;text-transform:uppercase}.metric.high b{color:#d84564}.metric.medium b{color:#b57719}.metric.good b{color:#167b65}.finding{margin:13px 0;padding:19px 20px;border:1px solid #e5e8f1;border-radius:14px;background:linear-gradient(135deg,#fff,#fafbfe);break-inside:avoid}.finding-top{display:flex;align-items:center;gap:9px;flex-wrap:wrap}.finding-top h2{flex:1;min-width:180px;margin:0;font-size:14px}.num{color:#8490a9;font:700 10px ui-monospace,monospace}.pill{padding:3px 9px;border-radius:99px;background:#fbe9ed;color:#b83955;font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.07em}.pill.medium{background:#fff3da;color:#98600b}.pill.low{background:#e7f1ff;color:#35679d}.pill.info{background:#edf0f7;color:#66708a}.pill.state{background:#eef1f7;color:#65708b}.finding>p{margin:12px 0;color:#4c566f}.evidence{margin-top:14px;padding:12px 14px;border-radius:10px;background:#f4f6fa}.evidence b,.recommend b{display:block;margin-bottom:7px;color:#67728a;font-size:9px;letter-spacing:.12em;text-transform:uppercase}.evidence code{display:block;margin:5px 0;color:#303b56;font:11px/1.5 ui-monospace,Consolas,monospace;overflow-wrap:anywhere}.recommend{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:13px;padding-top:13px;border-top:1px solid #e9ebf2}.recommend p{margin:0;color:#4d5871;font-size:12px}.table{width:100%;border-collapse:collapse;font-size:11px}.table th,.table td{padding:9px 10px;border-bottom:1px solid #e8ebf2;text-align:left}.table th{color:#79839b;font-size:9px;text-transform:uppercase;letter-spacing:.1em}.disclaimer{color:#778099;font-size:11px}.footer{padding:20px 4px 30px;color:#79839b;font-size:10px;text-align:center}.actions{position:fixed;right:20px;top:18px}.actions button{padding:10px 14px;border:0;border-radius:10px;background:linear-gradient(110deg,#42cee7,#8b7ce8);color:#071426;font-weight:800;cursor:pointer;box-shadow:0 7px 20px rgba(72,174,211,.28)}@media(max-width:650px){.page{margin:12px auto;padding:0 12px}.cover{padding:28px 22px}.cover h1{font-size:28px}.meta-grid,.summary{grid-template-columns:1fr 1fr}.section{padding:19px 16px}.recommend{grid-template-columns:1fr}.actions{position:static;text-align:right;margin:10px 12px 0}}@media print{body{background:#fff}.page{max-width:none;margin:0;padding:0 12mm}.cover,.section{box-shadow:none}.cover{border-radius:0}.actions{display:none}.section{break-inside:avoid}.finding{break-inside:avoid}@page{size:A4;margin:14mm}}</style></head><body><div class="actions"><button onclick="window.print()">Print / Save as PDF</button></div><main class="page"><header class="cover"><div class="brand"><span class="mark"><svg viewBox="0 0 48 48" aria-hidden="true"><defs><linearGradient id="reportMark" x1="5" y1="7" x2="42" y2="42"><stop stop-color="#62F2FF"/><stop offset=".52" stop-color="#76B8FF"/><stop offset="1" stop-color="#B498FF"/></linearGradient></defs><circle cx="24" cy="24" r="17" fill="none" stroke="url(#reportMark)" stroke-opacity=".6"/><path d="M10 17.5 24 10l14 7.5v13L24 38l-14-7.5zM10 17.5l14 8 14-8M24 25.5V38" fill="none" stroke="url(#reportMark)" stroke-width="1.4"/><path d="m24 17 7 7-7 7-7-7z" fill="url(#reportMark)"/></svg></span>NEXUS <span style="color:#aeb7d0;font-weight:600;letter-spacing:.12em">SECURITY INTELLIGENCE</span></div><div class="eyebrow">Application security assessment</div><h1>${esc(A.name)}</h1><p class="subtitle">A structured review of detected security patterns, evidence, and remediation guidance.</p><div class="meta-grid"><div class="meta-box"><small>Assessment date</small><b>${esc(date)}</b></div><div class="meta-box"><small>Scope</small><b>${esc(A.scope||"Not specified")}</b></div><div class="meta-box"><small>Application version</small><b>v${A.ver}</b></div></div></header><section class="section"><h2>Executive summary</h2><p>This report summarizes a browser-based static pattern review. It is intended to guide remediation and follow-up validation. Static checks can miss runtime behavior and may require human confirmation.</p><div class="summary"><div class="metric high"><b>${high}</b><span>High severity open</span></div><div class="metric medium"><b>${medium}</b><span>Medium severity open</span></div><div class="metric"><b>${low}</b><span>Low severity open</span></div><div class="metric good"><b>${A.score}</b><span>Current score / 100</span></div></div><p class="disclaimer">${openN} open actionable finding${openN==1? "":"s"}. Informational observations and resolved or accepted items are listed with their status below.</p></section><section class="section"><h2>Findings &amp; guidance</h2>${findings}</section><section class="section"><h2>Assessment history</h2><table class="table"><thead><tr><th>Version</th><th>Score</th><th>New</th><th>Resolved</th><th>Date</th></tr></thead><tbody>${history}</tbody></table></section><section class="section"><h2>Method &amp; limitations</h2><p class="disclaimer">NEXUS scanned uploaded HTML, JavaScript or Python using static patterns in the browser. It did not execute the application or test server-side controls. Findings need human review and safe validation in an authorized environment. This report is not a substitute for a full security assessment.</p></section><footer class="footer">Generated by NEXUS · The Intelligent Consequence Engine · ${esc(new Date().toISOString())}</footer></main></body></html>`;

  dlFile(fileSlug(A.name)+"-nexus-security-assessment-v"+A.ver+".html",html,"text/html;charset=utf-8")
}