

/* AGENTS: each agent runs real checks over the live model. Read-only agents never change state. */

let RUN_OUT=null;

const note=m => `<div class="c meta">${m}</div>`,plural=(n,w) => n+" "+w+(n==1? "":"s");

const ageOf=id => {
  const e=DB.ev.find(x => x.ref=="act:"+id&&x.type=="submitted");
  return e? Math.round((Date.now()-e.ts)/60000):null
};

const AGENT_RUNS={
  "Research Agent": () => {
    const A=assets();
    if(!A.length) return note("Upload an app so the Research Agent has evidence to collect.");

    return A.map(a => {
      const o=open(a).slice().sort((x,y) => SEVW_O[x.sev]-SEVW_O[y.sev]);
      return `<div class="c"><b>${esc(a.name)}</b> <span class="meta">v${a.ver} · ${plural(o.length,"open finding")}</span>${o.slice(0,4).map(f => `<div class="meta">${tg(f.sev,f.sev)} ${esc(f.title)}${f.hits[0]? `<div class="snip">${esc(f.hits[0].snip)}</div>`:""}</div>`).join("")}</div>`    
}).join("")  
},
  "Context Curator": () => {
    if(!Object.keys(DB.nodes).length) return note("The graph is empty. Upload an app to start mapping it.");
    const out=[];

    Object.values(DB.nodes).filter(n => n.type=="script host"||n.type=="api").forEach(n => {
      const users=[...new Set(DB.edges.filter(e => e.dst==n.id).map(e => lab(e.src)))];
      if(users.length>1) out.push(`Shared ${esc(n.type)} <b>${esc(n.label)}</b> is used by ${users.map(esc).join(", ")}. A change there reaches all of them.`)    
});

    Object.values(DB.nodes).filter(n => n.type=="app"&&!DB.edges.some(e => e.src==n.id)).forEach(n => out.push(`<b>${esc(n.label)}</b> has no recorded dependencies. Check that the scan captured its scripts and calls.`));

    DB.edges.filter(e => e.dst.startsWith("form:http")).forEach(e => out.push(`Form posts to an insecure address: <b>${esc(lab(e.dst))}</b>.`));

    return out.length? out.map(x => `<div class="c">${x}</div>`).join(""):note("The graph is tidy: no shared hosts, isolated apps or insecure forms.")  
},
  "Consequence Analyst": () => {
    const rows=Object.values(DB.nodes).map(n => {
      const c=closure(n.id);
      return { n,d: Object.keys(c).filter(k => c[k]==1),i: Object.keys(c).filter(k => c[k]>1) }    
}).filter(r => r.d.length||r.i.length).sort((a,b) => (b.d.length+b.i.length)-(a.d.length+a.i.length));

    if(!rows.length) return note("No item has dependents, so removing anything today would break nothing in the graph.");

    return rows.slice(0,8).map(r => `<div class="c"><b>If ${esc(r.n.label)} changes</b> <span class="meta">${plural(r.d.length,"direct dependent")}, ${r.i.length} indirect</span><div class="meta">${r.d.map(k => esc(lab(k))).join(", ")||"None directly"}</div></div>`).join("")  
},
  "Policy Guardian": () => {
    if(!DB.acts.length) return note("No decisions yet. Submit one on Check an action and the Policy Guardian will evaluate it.");

    const pend=DB.acts.filter(a => a.status=="pending");

    return DB.acts.slice(-6).reverse().map(a => {
      const q=pv(a),[c,l]=ST[q.tier];
      return `<div class="c">#${a.id} ${esc(a.agent)} · ${a.verb} ${esc(a.label)} ${tg(c,l)}<div class="meta">${esc(q.why)}</div></div>`    
}).join("")+note(plural(pend.length,"decision")+" awaiting approval.")  
},
  "Red Team Agent": () => {
    const A=DB.assets[CUR];
    return A? redV(A):note("Select an app on the Pentest page, then run the Red Team Agent on it.")  
},
  "Blue Team Agent": () => {
    const A=DB.assets[CUR];
    return A? blueV(A):note("Select an app on the Pentest page, then run the Blue Team Agent on it.")  
},
  "Audit Witness": () => {
    const gaps=DB.ev.filter((e,i) => e.q!==i+1).length,ran=DB.acts.filter(a => a.status=="verified"||a.status=="needs_followup"),unapproved=ran.filter(a => a.pv.tier=="approve"&&!DB.ev.some(e => e.ref=="act:"+a.id&&e.type=="approved")).length;

    const lines=[`Hash chain: ${chainOK()? '<span class="ok">intact</span>':'<span class="bad">broken</span>'} across ${plural(DB.ev.length,"event")}.`,gaps? `${plural(gaps,"sequence gap")} found.`:"Sequence numbers are continuous.",`${plural(ran.length,"action")} executed. ${unapproved? unapproved+" needed approval but has no approval record.":"Every approval-gated action has an approval record."}`];

    return lines.map(l => `<div class="c">${l}</div>`).join("")  
},
  "Doc Agent": () => {
    const A=assets();
    if(!A.length) return note("No documents yet. Upload HTML, JavaScript or Python files on the Pentest page.");

    return A.map(a => `<div class="c"><b>${esc(a.name)}</b> <span class="meta">v${a.ver} · ${((a.size||0)/1024).toFixed(1)} KB · ${a.surf.fields} form field(s) · ${a.surf.hosts.length} script host(s)${a.scope? " · scope: "+esc(a.scope):""}</span></div>`).join("")  
},
  "Calendar Agent": () => {
    const pend=DB.acts.filter(a => a.status=="pending");

    return note("No calendar is connected, so this agent cannot see real meetings or deadlines. It tracks timing inside NEXUS instead.")+(pend.length? pend.map(a => {
      const m=ageOf(a.id);
      return `<div class="c">#${a.id} ${esc(a.agent)} · ${a.verb} ${esc(a.label)}<div class="meta">${m==null? "":"Waiting "+(m<60? m+" min":Math.round(m/60)+" h")}</div></div>`    
}).join(""):note("No decisions are waiting, so nothing is due."))  
},
  "Execution Coordinator": () => {
    const done=DB.acts.filter(a => a.status=="verified"||a.status=="needs_followup");

    if(!done.length) return note("Nothing has run yet. Low-risk actions run once they pass policy; others wait for approval.");

    return done.slice(-8).reverse().map(a => {
      const bad=(a.checks||[]).filter(c => !c.ok);
      return `<div class="c">#${a.id} ${a.verb} ${esc(a.label)} ${tg(a.status=="verified"? "fact":"unk",a.status.replace("_"," "))}<div class="meta">${bad.length? bad.map(c => "✗ "+esc(c.c)).join("<br>"):"All checks passed"}</div></div>`    
}).join("")+note("Each check is read back from the model after the change. Execution changes NEXUS's model only.")  
}
};

function runPanel() {
  const out=RUN_OUT? `<div class="card agent-out"><h2>${esc(RUN_OUT.n)} · output</h2>${RUN_OUT.html}<div class="meta">Read-only result from the live model. Writes still go through Check an action and approval.</div></div>`:"";

  return `<div class="card"><h2>Run an agent</h2><p class="meta">Each agent runs real checks over the graph, decisions and audit log. Results reflect the current state.</p><div class="run-grid">${AGENT_PROFILES.map(a => `<button data-run="${esc(a.n)}">${esc(a.n)}<small>${esc(a.role)}</small></button>`).join("")}</div></div>${out}`
}