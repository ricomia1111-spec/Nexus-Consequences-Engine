

/* VIEWS: every screen is a pure function of DB */

const empty=(t,m) => `<h1 style="font-size:24px">${t}</h1><div class="card"><p class="lead">${m}</p><button class="btn pri" data-go="upload">Upload an app</button> <button class="btn" data-sample>Load two sample apps</button></div>`;

let CUR=null,TAB="ov",SEL=null,PRE=null,LAST=null,PENDING=null,RST=0,AG=null,VB="remove";
window.NEXUS_GRAPH_ZOOM=1;

const assets=() => Object.values(DB.assets),acard=a => {
  const [c,l]=ST[a.pv.tier];
  return `<div class="card"><h2>Decision #${a.id}</h2><b>${esc(a.agent)} wants to ${a.verb} ${esc(a.label)}</b> ${tg(c,l)} ${tg(a.status=="verified"? "fact":a.status=="needs_followup"? "unk":"",a.status.replace("_"," "))}<div class="meta">${esc(a.pv.why)}</div>${a.chg? '<div class="c bad">The graph changed since you last looked. Review this updated preview before approving.</div>':""}
${a.pv.direct.map(n => `<div class="c">${esc(n)} depends on it ${tg("fact","Evidence")}</div>`).join("")}${a.pv.indirect.map(n => `<div class="c">${esc(n)} depends on those ${tg("fact","Evidence")}</div>`).join("")}${a.pv.unknown.map(u => `<div class="c">${esc(u)} ${tg("unk","Unknown")}</div>`).join("")}
<div class="meta"><b>Reversibility:</b> ${a.pv.rev}<br><b>Safer alternatives:</b> ${a.pv.alts.join(" · ")}</div>
${a.status=="pending"? `<div class="row"><button class="pri" data-ap="${a.id}">Approve</button><button class="dng" data-rj="${a.id}">Reject</button></div>`:""}
${a.checks? `<h2 style="margin-top:12px">Verification</h2>${a.checks.map(c => `<div class="c"><b class="${c.ok? "ok":"bad"}">${c.ok? "✓":"✗"}</b> ${esc(c.c)}</div>`).join("")}<div class="meta">Execution changes NEXUS's model only. A real connector would change the real system, then read it back.</div>`:""}</div>`
};

const V={
  overview: () => {
    const A=assets();
    if(!A.length) return empty("Overview","Nothing here yet. Upload an app and NEXUS builds its dependency graph, scans it, and tracks everything that happens to it.");

    const pend=DB.acts.filter(a => a.status=="pending"),fu=DB.acts.filter(a => a.status=="needs_followup"),hi=A.flatMap(x => open(x).filter(f => f.sev=="High").map(f => [x,f]));

    return `<h1 style="font-size:28px">Overview</h1><p class="lead">Everything below is calculated from the same store: uploads, the graph, decisions and the audit log.</p>
<div class="g4"><div class="card stat"><b>${A.length}</b><small>apps tracked</small></div><div class="card stat"><b>${A.reduce((s,x) => s+cnt(x,"High")+cnt(x,"Medium"),0)}</b><small>open high or medium findings</small></div><div class="card stat"><b>${pend.length}</b><small>awaiting approval</small></div><div class="card stat"><b>${fu.length}</b><small>actions needing follow-up</small></div></div>
<div class="g2"><div class="card"><h2>Needs your attention</h2>${pend.map(a => `<div class="c">${esc(a.agent)} wants to <b>${a.verb} ${esc(a.label)}</b> ${a.pv.direct.length? "· affects "+a.pv.direct.map(esc).join(", "):""}<div class="row"><button class="pri" data-ap="${a.id}">Approve</button><button class="dng" data-rj="${a.id}">Reject</button><button data-go="ask">Review</button></div></div>`).join("")}${fu.map(a => `<div class="c">Follow-up: <b>${a.verb} ${esc(a.label)}</b> left ${a.pv.direct.map(esc).join(", ")} affected <button data-go="upload" data-as="${esc(a.pv.dids[0]||"")}">Open app</button></div>`).join("")}${hi.slice(0,5).map(([x,f]) => `<div class="c">${tg("High","High")} ${esc(f.title)} in <b>${esc(x.name)}</b> <button data-go="upload" data-as="${esc(x.id)}">Open</button></div>`).join("")||""}${pend.length+fu.length+hi.length? "":'<div class="c ok">Nothing needs attention.</div>'}</div>
<div class="card"><h2>Recent activity</h2>${DB.ev.slice(-7).reverse().map(e => `<div class="c"><span class="meta">${new Date(e.ts).toLocaleTimeString()}</span> ${esc(e.type.replace("_"," "))}: ${esc(e.msg)}</div>`).join("")}<div class="meta">Audit chain: ${chainOK()? '<span class="ok">intact</span>':'<span class="bad">BROKEN</span>'}</div></div></div>`  
},
  upload: () => {
    const A=DB.assets[CUR],L=assets();
    return `<h1 style="font-size:24px">Pentest</h1><p class="lead">Upload an app and NEXUS scans it, adds it to the graph, and tracks every finding until it is fixed. Upload a new version to re-test: fixed findings close automatically. The scan runs in your browser.</p>
${L.length? `<div class="card"><h2>Apps</h2><div class="row" style="margin-top:0">${L.map(x => `<button class="${x.id==CUR? "pri":""}" data-as="${esc(x.id)}">${esc(x.name)} · v${x.ver}</button>`).join("")}</div></div>`:""}
<div class="card"><label><input type="checkbox" id="auth"> I own this app or have written permission to test it.</label><div style="margin-top:10px"><input type="text" id="scope" placeholder="Scope or engagement name (optional, goes in the report)" aria-label="Scope"></div></div>
<div class="card drop" id="drop" tabindex="0">Drop a .html or .js file here, or click to choose. Re-upload the same file name to add a new version.</div><input type="file" id="file" accept=".html,.htm,.js,.txt" hidden><div id="msg"></div>
${A? `<div class="row" style="margin:4px 0 0"><button class="pri" data-review="${esc(A.id)}">Open full audit review</button><button data-pdf>Export PDF report</button></div><div id="tabs">${[["ov","Scan results"],["red","Red team"],["blue","Blue team"],["rep","Report"]].map(([k,l]) => `<button data-t="${k}" class="${TAB==k? "on":""}">${l}</button>`).join("")}</div>`+(TAB=="red"? redV(A):TAB=="blue"? blueV(A):TAB=="rep"? repV(A):scanV(A)):""}`  
},
  graph: () => {
    const ns=Object.values(DB.nodes);
    if(!ns.length) return `<div class="graph-head"><div><h1>Context graph</h1><p class="lead">Explore relationships by depth, follow a path, and inspect evidence for each connection.</p></div></div><div class="graph-empty"><h2>Your context is ready to connect</h2><p>Upload an app to map its APIs, script hosts, forms, operations, and findings. NEXUS will arrange the graph into depth layers and show how shared dependencies connect.</p><button class="btn pri" data-go="upload">Add your first source</button> <button class="btn" data-sample>Explore with sample data</button></div>`;

    const nodeById=DB.nodes,apps=ns.filter(n => n.type=="app").sort((a,b) => a.label.localeCompare(b.label)),edges=DB.edges.filter(e => nodeById[e.src]&&nodeById[e.dst]),depth={},children={},parents={},indeg=Object.fromEntries(ns.map(n => [n.id,0]));

    ns.forEach(n => {
      children[n.id]=[];
      parents[n.id]=[]    
});
    edges.forEach(e => {
      children[e.src].push(e.dst);
      parents[e.dst].push(e.src);
      indeg[e.dst]++    
});
    apps.forEach(n => depth[n.id]=0);

    const queue=ns.filter(n => indeg[n.id]==0).map(n => n.id).sort((a,b) => nodeById[a].label.localeCompare(nodeById[b].label)),topo=[];

    while(queue.length) {
      const id=queue.shift();
      topo.push(id);
      if(depth[id]===undefined) depth[id]=nodeById[id].type=="app"? 0:1;
      children[id].forEach(dst => {
        depth[dst]=Math.max(depth[dst]??0,depth[id]+1);
        if(--indeg[dst]==0) queue.push(dst)      
})    
}

    const cycleNodes=ns.filter(n => !topo.includes(n.id));
    if(cycleNodes.length) {
      let d=Math.max(0,...Object.values(depth))+1;
      cycleNodes.sort((a,b) => a.label.localeCompare(b.label)).forEach(n => depth[n.id]=d++)    
}

    const maxDepth=Math.max(0,...Object.values(depth)),levels=Array.from({ length: maxDepth+1 },() => []);

    ns.forEach(n => levels[Math.min(maxDepth,depth[n.id])].push(n.id));
    levels.forEach(a => a.sort((x,y) => nodeById[x].label.localeCompare(nodeById[y].label)));

    const order={};
    levels.forEach(a => a.forEach((id,i) => order[id]=i));

    const bary=(id,neighbors) => {
      const xs=neighbors[id]||[];
      return xs.length? xs.reduce((t,n) => t+(order[n]??0),0)/xs.length:order[id]    
};

    const crossingScore=() => {
      let score=0;
      for(const e of edges) if(depth[e.dst]==depth[e.src]+1) for(const f of edges) if(depth[f.src]==depth[e.src]&&depth[f.dst]==depth[e.dst]&&order[e.src]<order[f.src]&&order[e.dst]>order[f.dst]) score++;
      return score    
};
    let bestLevels=levels.map(a => a.slice()),bestScore=Infinity;

    for(let pass=0;pass<12;pass++) {
      for(let d=1;d<levels.length;d++) {
        levels[d].sort((a,b) => bary(a,parents)-bary(b,parents)||nodeById[a].label.localeCompare(nodeById[b].label));
        levels[d].forEach((id,i) => order[id]=i)      
}
      for(let d=levels.length-2;d>=0;d--) {
        levels[d].sort((a,b) => bary(a,children)-bary(b,children)||nodeById[a].label.localeCompare(nodeById[b].label));
        levels[d].forEach((id,i) => order[id]=i)      
}
      let score=crossingScore();
      for(let d=0;d<levels.length;d++)for(let i=0;i<levels[d].length-1;i++) {
        [levels[d][i],levels[d][i+1]]=[levels[d][i+1],levels[d][i]];
        levels[d].forEach((id,j) => order[id]=j);
        const next=crossingScore();
        if(next<=score) score=next; else {
          [levels[d][i],levels[d][i+1]]=[levels[d][i+1],levels[d][i]];
          levels[d].forEach((id,j) => order[id]=j)        
}      
}
      score=crossingScore();
      if(score<bestScore) {
        bestScore=score;
        bestLevels=levels.map(a => a.slice())      
}    
}
    levels.splice(0,levels.length,...bestLevels);
    levels.forEach(a => a.forEach((id,i) => order[id]=i));

    const nodeW=212,nodeH=76,colGap=320,top=78,bottom=70,maxCount=Math.max(1,...levels.map(a => a.length)),h=Math.max(590,top+bottom+maxCount*122),w=Math.max(880,110+levels.length*colGap),pos={},zofs={},lineH=h-top-bottom;

    levels.forEach((list,d) => list.forEach((id,i) => {
      const gap=lineH/list.length;
      pos[id]=[72+d*colGap,top+gap*(i+.5)-d*13];
      zofs[id]=d    
}));

    const selected=SEL&&nodeById[SEL],links=selected? edges.filter(e => e.src==SEL||e.dst==SEL):[],onSel=e => selected&&(e.src==SEL||e.dst==SEL),zoom=Number(window.NEXUS_GRAPH_ZOOM||1),cx=w/2,cy=h/2;

    const out=Object.fromEntries(ns.map(n => [n.id,[]])),inc=Object.fromEntries(ns.map(n => [n.id,[]]));
    edges.forEach((e,i) => {
      out[e.src].push({ e,i });
      inc[e.dst].push({ e,i })    
});
    const ports={};

    Object.values(out).forEach(list => {
      list.sort((a,b) => (pos[a.e.dst]?.[1]||0)-(pos[b.e.dst]?.[1]||0));
      list.forEach((x,i) => ports["o"+x.i]=((i+1)/(list.length+1)-.5)*nodeH*.68)    
});

    Object.values(inc).forEach(list => {
      list.sort((a,b) => (pos[a.e.src]?.[1]||0)-(pos[b.e.src]?.[1]||0));
      list.forEach((x,i) => ports["i"+x.i]=((i+1)/(list.length+1)-.5)*nodeH*.68)    
});

    const path=(e,i) => {
      const a=pos[e.src],b=pos[e.dst];
      if(!a||!b) return "";
      const x1=a[0]+nodeW,y1=a[1]+ports["o"+i],x2=b[0],y2=b[1]+ports["i"+i];
      if(x2<=x1) return `M ${x1} ${y1} C ${x1+58} ${y1-24}, ${x2-58} ${y2+24}, ${x2} ${y2}`;
      const bend=(x1+x2)/2;
      return `M ${x1} ${y1} C ${bend} ${y1}, ${bend} ${y2}, ${x2} ${y2}`    
};

    const twoLines=label => {
      const words=String(label).split(/\s+/),a=[],b=[];
      let current=a;
      for(const word of words) {
        const n=current.length? current.join(" ").length+1+word.length:word.length;
        if(current===a&&n>22) current=b;
        if(current.length) current.push(word); else current.push(word)      
}
      let l1=a.join(" "),l2=b.join(" ");
      if(l2.length>22) l2=l2.slice(0,20)+"…";
      if(l1.length>22) l1=l1.slice(0,20)+"…";
      return [l1,l2]    
};

    // Everything reachable from the selection, following edges one way.
    const reach=(from,to) => {
      const seen=new Set(selected? [SEL]:[]);
      for(const id of seen) for(const e of edges) if(e[from]==id) seen.add(e[to]);
      return seen;
    };
    const uses=reach("src","dst"),usedBy=reach("dst","src");
    const edgeState=e => !selected? "":uses.has(e.src)&&uses.has(e.dst)? "uses":usedBy.has(e.src)&&usedBy.has(e.dst)? "used-by":"dim";

    const node=n => {
      const [x,y]=pos[n.id],[l1,l2]=twoLines(n.label),sev=n.sev||"",d=zofs[n.id];
      return `<g class="node ${sev} ${n.id==SEL? "sel":""} ${selected&&!uses.has(n.id)&&!usedBy.has(n.id)? "dim":""}" data-nd="${esc(n.id)}" tabindex="0" role="button" aria-label="Inspect ${esc(n.label)}, ${esc(n.type)}, depth ${d}"><title>${esc(n.label)} · ${esc(n.type)} · depth ${d}</title><rect class="node-card" x="${x}" y="${y-nodeH/2}" width="${nodeW}" height="${nodeH}" rx="12"/><circle class="node-dot" cx="${x+17}" cy="${y-17}" r="4.5"/><text class="node-title" x="${x+29}" y="${y-12}">${esc(l1)}</text>${l2? `<text class="node-title" x="${x+29}" y="${y+3}">${esc(l2)}</text>`:""}<text class="node-kind" x="${x+14}" y="${y+25}">${esc(n.type)} · ${d} HOP${d==1? "":"S"}${sev? " · "+esc(sev):""}</text></g>`    
};

    const connections=links.length? links.map(e => {
      const other=e.src==SEL? e.dst:e.src,dir=e.src==SEL? "depends on":"used by";
      return `<div class="c"><b>${esc(lab(other))}</b><div class="meta" style="margin:3px 0 0">${esc(dir)} · ${esc(e.rel)} · ${depth[other]??0} hop${(depth[other]??0)==1? "":"s"}</div></div>`    
}).join(""):'<p class="meta">Select a node to inspect its incoming and outgoing relationships.</p>';

    const asset=selected&&DB.assets[selected.id],openFindings=asset? open(asset).length:0,layerBands=levels.map((list,d) => {
      const x=42+d*colGap,y=37,ww=nodeW+60,hh=h-72;
      return `<text class="graph-depth-label" x="${x+20}" y="${y+22}">${d==0? "APPLICATIONS":d==1? "DIRECT DEPENDENCIES":"DEPTH "+d}</text><text class="graph-depth-meta" x="${x+20}" y="${y+39}">${list.length} node${list.length==1? "":"s"} · ${d} hop${d==1? "":"s"}</text>`    
}).join("");

    const high=ns.filter(n => n.sev=="High").length,selectedDepth=selected? depth[selected.id]:null;

    return `<div class="graph-head"><div><h1>Context graph</h1><p class="lead">Trace connected apps, shared services, and downstream dependencies across depth layers. Nodes are ordered to reduce crossing paths; select one to inspect its evidence and relationships.</p><span class="graph-mode">Select a node: cyan = what it depends on · amber = what depends on it · Esc clears</span></div></div>
 <div class="graph-kpis"><div class="graph-kpi"><b>${apps.length}</b><span>APPLICATIONS</span></div><div class="graph-kpi"><b>${ns.length-apps.length}</b><span>DEPENDENCIES</span></div><div class="graph-kpi"><b>${edges.length}</b><span>RELATIONSHIPS</span></div><div class="graph-kpi"><b>${maxDepth}</b><span>MAX HOPS</span></div></div>
 <div class="graph-shell"><section><div class="graph-stage"><div class="graph-tools"><button data-gz="-0.12" aria-label="Zoom out">−</button><button data-gz="0.12" aria-label="Zoom in">+</button><button data-greset aria-label="Fit graph">Fit</button></div><svg class="graph-svg" style="width:max(100%,${w}px);height:${h}px" viewBox="0 0 ${w} ${h}" aria-label="Layered interactive dependency graph"><defs><linearGradient id="depthPlane" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#19283e" stop-opacity=".67"/><stop offset="1" stop-color="#171729" stop-opacity=".2"/></linearGradient><linearGradient id="nodeFace" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#18334a"/><stop offset="1" stop-color="#111b31"/></linearGradient><linearGradient id="nodeFaceHot" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1f5268"/><stop offset="1" stop-color="#242747"/></linearGradient><pattern id="gridPattern" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M 36 0 L 0 0 0 36" fill="none" stroke="rgba(94,164,201,.09)" stroke-width=".7"/></pattern><marker id="arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0L8 4L0 8z" fill="context-stroke"/></marker></defs><rect width="100%" height="100%" fill="url(#gridPattern)"/>${layerBands}<g transform="translate(${cx} ${cy}) scale(${zoom}) translate(${-cx} ${-cy})">${edges.map((e,i) => `<path class="graph-edge ${edgeState(e)}" d="${path(e,i)}"/>`).join("")}${ns.map(node).join("")}</g></svg><div class="graph-caption">${selected? `${links.length} direct relationship${links.length==1? "":"s"} · depth ${selectedDepth}`:`${ns.length} nodes arranged across ${maxDepth+1} depth layer${maxDepth==0? "":"s"}`}</div></div><div class="graph-legend"><span><i></i>Connected item</span><span><i class="lg-high"></i>High severity</span><span><i class="lg-medium"></i>Medium severity</span><span><i class="lg-low"></i>Low severity</span><span>Left to right = dependency depth</span></div></section>
 <aside class="graph-inspector">${selected? `<h2>NODE INSPECTOR</h2><h3>${esc(selected.label)}</h3><div class="meta">${esc(selected.type)}${selected.sev? ` · ${esc(selected.sev)} severity`:""} · depth ${selectedDepth}</div>${asset? `<div class="c">Version <b>v${asset.ver}</b><br><span class="meta">${openFindings} open findings</span></div>`:""}<h2 style="margin-top:18px">RELATIONSHIPS <span style="color:#9bc6dd">${links.length}</span></h2>${connections}${selected.type=="app"&&asset? `<div class="row"><button data-go="upload" data-as="${esc(selected.id)}">Open source report</button></div>`:""}<div class="row"><button class="pri" data-pre="${esc(selected.id)}">Preview an action</button><button data-greset>Clear focus</button></div>`:`<h2>GRAPH INSPECTOR</h2><h3>Follow a dependency path</h3><p class="meta">The graph is layered by hops from an application. Type and severity appear on every node; connecting lines attach at separate ports to keep labels clear.</p><div class="c">Use the zoom controls for large graphs. Select any node to highlight only its direct links and inspect relationship direction.</div><div class="meta" style="margin-top:18px">${high} high-severity node${high==1? "":"s"} · ${edges.length} traced relationships.</div>`}</aside></div>`  
},

  ask: () => {
    const ns=Object.values(DB.nodes);
    if(!ns.length) return empty("Check an action","Actions are checked against the graph, so upload an app first.");
    const L=LAST&&DB.acts.find(a => a.id==LAST);

    return `<h1 style="font-size:24px">Check an action</h1><p class="lead">Pick what an agent wants to do. NEXUS reads the graph to find everything that depends on the target, then asks for approval if it is risky. Approved changes update the model and raise findings on affected apps.</p>
<div class="card"><div class="frm"><div><label>Agent</label><select id="ag">${DB.agents.map(a => `<option${a.n==AG? " selected":""}>${esc(a.n)}</option>`).join("")}</select></div><div><label>Action</label><select id="vb">${["remove","modify","disable"].map(v => `<option value="${v}"${v==VB? " selected":""}>${v[0].toUpperCase()+v.slice(1)}</option>`).join("")}</select></div><div style="flex:1;min-width:200px"><label>Target</label><select id="tg" style="width:100%">${ns.map(x => `<option value="${esc(x.id)}"${x.id==PRE? " selected":""}>${esc(x.label)} (${x.type})</option>`).join("")}</select></div><button class="btn pri" data-sub>Preview</button></div></div>${L? acard(L):""}
${DB.acts.length? `<div class="card wrap"><h2>All decisions</h2><table><tr><th>#</th><th>Agent</th><th>Action</th><th>Status</th></tr>${DB.acts.slice().reverse().map(a => `<tr><td>${a.id}</td><td>${esc(a.agent)}</td><td>${a.verb} ${esc(a.label)}</td><td>${a.status.replace("_"," ")}</td></tr>`).join("")}</table></div>`:""}`  
},
  agents: () => `<h1>Agents &amp; runtimes</h1><p class="lead">Manage each agent separately. The Red Team Agent analyzes authorized attack paths; the Blue Team Agent builds a defensive response. Both are isolated, read-only specialists.</p>
<section class="agent-connect"><h2>Connect your own agent</h2><p class="meta">Prepare a local connection manifest for an agent you control. NEXUS is designed to connect directly from your browser; a compatible endpoint must allow browser requests (CORS) and provide its own authentication.</p>
<div class="frm"><div><label for="ownName">Agent name</label><input id="ownName" type="text" placeholder="e.g. Atlas Research Agent"></div><div><label for="ownProtocol">Protocol</label><select id="ownProtocol"><option value="openai-compatible">OpenAI-compatible API</option><option value="nexus-sdk">NEXUS Agent SDK</option><option value="webhook">Webhook adapter</option><option value="a2a">Agent-to-Agent protocol</option></select></div><div style="flex:1.5"><label for="ownEndpoint">Agent endpoint</label><input id="ownEndpoint" type="url" placeholder="https://agent.example.com/v1"></div><button class="pri" data-own>Prepare manifest</button></div>
<div class="integration-note" style="margin-top:15px"><b>Local-first:</b> NEXUS has no hosted service or central key vault. A future direct connection can keep a supplied key in tab memory and discard it when the tab closes. Never paste a production secret into an untrusted page; providers may block browser requests or expose keys to browser extensions and developer tools.</div>
${OWN_MANIFEST? `<div style="margin-top:15px"><h2>Connection manifest</h2><pre class="snip">${esc(OWN_MANIFEST)}</pre><span class="meta">Manifest prepared locally. It contains no key and does not attempt a remote connection.</span></div>`:""}</section>
<div class="specialist-grid">${["Red Team Agent","Blue Team Agent"].map((n,i) => {
    const a=agentProfile(n);
    return `<article class="specialist-card ${i? "blue":"red"}"><div class="level">${i? "Defensive engineering":"Offensive security"} · Principal-level playbook</div><h2>${esc(n)}</h2><p>${esc(a.desc)}</p><div class="skill-list">${skillChips(n)}</div><div class="skill-scope">${i? "Mandate: turn evidence into prioritized fixes, layered controls, detection signals, and regression plans.":"Mandate: assess only authorized scope, explain attack paths with evidence, and use safe, non-destructive validation."}</div></article>`  
}).join("")}</div><p class="agent-limit">These are distinct specialist profiles with separate read-only permissions. The current browser prototype runs static checks and templated guidance; full senior-level analysis requires a connected, evaluated security model and backend.</p>${runPanel()}<div class="card" style="margin-top:17px"><h2>Agent permissions</h2><p class="meta">These controls govern the prototype’s action previews. Destructive actions remain approval-gated.</p><div class="wrap"><table><tr><th>Agent</th><th>On</th><th>Specialty</th><th>Write</th><th>Remove</th><th>Requests</th><th>Blocked</th></tr>${DB.agents.map((a,i) => `<tr><td><b>${esc(a.n)}</b></td><td><button class="sw ${a.on!==0? "on":""}" data-ag="${i}:on" aria-label="${esc(a.n)} on or off"></button></td><td><span class="agent-role">${esc(agentProfile(a.n).role)}</span><div class="meta">${esc(agentProfile(a.n).desc)}</div></td><td><button class="sw ${a.w? "on":""}" data-ag="${i}:w" aria-label="write" ${["Red Team Agent","Blue Team Agent"].includes(a.n)? "disabled":""}></button></td><td><button class="sw ${a.r? "on":""}" data-ag="${i}:r" aria-label="remove" ${["Red Team Agent","Blue Team Agent"].includes(a.n)? "disabled":""}></button></td><td>${DB.acts.filter(x => x.agent==a.n).length}</td><td>${DB.acts.filter(x => x.agent==a.n&&x.status=="blocked").length}</td></tr>`).join("")}</table></div></div>`,
  apps: () => `<h1>Integrations</h1><p class="lead">NEXUS is free and local-first: audits, graph data, and reports stay in this browser. Connect only services you choose, using their supported browser authorization or a compatible agent endpoint.</p>
${CONNECT_NOTICE? `<div class="integration-note" style="margin-bottom:16px"><b>Setup details:</b> ${esc(CONNECT_NOTICE)}</div>`:""}
<div class="card"><h2>Work sources</h2><p class="meta">Start with local files and reports. Direct service sync is optional and will be added only where browser-based authorization and scoped access are supported.</p><div class="connector-grid">${SRC.map(s => `<article class="connector-card"><div class="connector-top"><span class="connector-icon">${s[0]=="upload"? "UP":s[0]=="github"? "GH":s[0]=="drive"? "DR":s[0]=="slack"? "SL":s[0]=="cal"? "CA":"JR"}</span><span class="connector-status ${s[3]? "ready":"setup"}">${s[3]? "Available locally":"Planned · optional"}</span></div><h3>${esc(s[1])}</h3><p>${esc(s[2])}</p><button ${s[0]=="upload"? 'data-go="upload"':'data-connect="'+esc(s[0])+'"'}>${s[0]=="upload"? "Open upload":"View local-first plan"}</button></article>`).join("")}</div></div>
<div class="card"><h2>Agent runtimes</h2><p class="meta">Optional BYO model connections are intended to run directly in your browser or against a local endpoint. Keys should be memory-only and never saved in NEXUS data.</p><div class="connector-grid">${RUNTIMES.map(r => `<article class="connector-card"><div class="connector-top"><span class="connector-icon">${esc(r[3])}</span><span class="connector-status setup">Planned · BYO key</span></div><h3>${esc(r[1])}</h3><p>${esc(r[2])}</p><button data-connect="runtime:${esc(r[0])}">View local-first plan</button></article>`).join("")}</div></div>
<div class="integration-note"><b>Current state:</b> these provider and service cards are a roadmap, not live connections. NEXUS does not send audit data anywhere today. Browser access depends on provider CORS and auth support; local audits, graphing, and report exports work without an account, key, subscription, or NEXUS server.</div>`,
  roadmap: () => roadmapV(),
  audit: () => `<h1 style="font-size:24px">Audit log</h1><p class="lead">Every upload, finding, decision and permission change, in order. Entries are chained by hash (demo-grade, for illustration).</p><div class="card"><b>Chain:</b> ${chainOK()? '<span class="ok">intact</span>':'<span class="bad">BROKEN</span>'} · ${DB.ev.length} events · head <code>${DB.ev.length? DB.ev[DB.ev.length-1].h:"-"}</code><div class="row"><button class="pri" data-export-audit="csv">Export audit CSV</button><button data-export-audit="json">Export audit JSON</button></div></div><div class="card wrap"><table><tr><th>#</th><th>Time</th><th>Event</th><th>Actor</th><th>Detail</th></tr>${DB.ev.slice().reverse().map(e => `<tr><td>${e.q}</td><td>${new Date(e.ts).toLocaleTimeString()}</td><td>${esc(e.type)}</td><td>${esc(e.actor)}</td><td>${esc(e.msg)}</td></tr>`).join("")}</table></div>
<div class="card">${RST? '<b class="bad">This deletes all apps, the graph, decisions and the log.</b> <button class="dng" data-reset2>Yes, delete everything</button>':'<button data-reset>Reset all data</button>'}</div>`
};


function scanV(A) {
  const rows=A.F.map((f,i) => [f,i]).sort((a,b) => (a[0].status=="resolved")-(b[0].status=="resolved")||SEVW_O[a[0].sev]-SEVW_O[b[0].sev]);

  return `<div class="card" style="margin-top:0"><div style="display:flex;gap:18px;align-items:center;flex-wrap:wrap"><div><div class="score">${A.score}</div><small class="meta">/ 100 · ${A.score>=90? "Good":A.score>=70? "Needs work":"Risky"}</small></div><div><b>${esc(A.name)}</b> ${tg("","v"+A.ver)}<div class="meta">${cnt(A,"High")} high · ${cnt(A,"Medium")} medium · ${cnt(A,"Low")} low open · ${A.F.filter(f => f.status=="accepted").length} accepted · ${A.F.filter(f => f.status=="resolved").length} resolved</div><div class="meta">Score history: ${A.hist.map(h => h.score).join(" → ")}</div></div></div></div>`+
    rows.map(([f,i]) => `<div class="card"><b>${esc(f.title)}</b>${tg(f.sev,f.sev)}${tg(f.status=="open"? "unk":f.status=="resolved"? "fact":"",f.status)}${f.count>1? tg("",f.count+"×"):""}<div class="meta">${esc(f.note)}</div>${f.hits.map(h => `<div class="snip">${h.line? "line "+h.line+": ":""}${esc(h.snip)}</div>`).join("")}${f.act? `<div class="meta">Raised by decision #${f.act}</div>`:""}${f.status=="open"&&f.sev!="Info"? `<div class="row"><button data-acc="${esc(A.id)}|${i}">Accept risk</button></div>`:""}</div>`).join("")+'<p class="meta">Static pattern scan. It cannot see runtime or server behaviour, can flag text inside strings or comments, and is not a substitute for a full security review.</p>'
}

const SEVW_O={ High: 0,Medium: 1,Low: 2,Info: 3 };

function redV_legacy(A) {
  const s=A.surf,ch=[];

  if(s.src&&(hz(A,"innerHTML")||hz(A,"eval")||hz(A,"document.write"))) ch.push("Untrusted input can reach a code-executing sink. The page reads values from the URL or messages and also uses innerHTML, eval or document.write. Tracing this path is the first thing a tester would do.");

  if(hz(A,"Possible hard-coded")&&A.surf.eps.length) ch.push("An exposed credential plus visible network calls means anyone can reuse the key against the same API.");

  if(hz(A,"External scripts without")) ch.push("Third-party scripts have full page access and no integrity check. If one host is compromised, so is every visitor.");

  if(hz(A,"Destructive")) ch.push("Destructive actions exist in the client. The real question is whether the server checks who is calling.");

  const sh=DB.edges.filter(e => e.src==A.id).map(e => [DB.nodes[e.dst],DB.edges.filter(x => x.dst==e.dst&&x.src!=A.id).map(x => lab(x.src))]).filter(x => x[0]&&x[1].length);

  if(sh.length) ch.push("Shared dependencies widen the blast radius: "+sh.map(([n,o]) => esc(n.label)+" is also used by "+o.map(esc).join(", ")).join("; ")+". A compromise there reaches all of them.");

  const it=A.F.filter(f => f.status=="open"&&mp(f));

  return `<div class="card"><h2>Red Team Agent</h2><p class="meta">Senior application-security review by the dedicated Red Team Agent. It maps entry points, builds evidence-backed attack paths, triages severity, and recommends safe validation strictly within authorized scope.</p><div class="skill-list">${skillChips("Red Team Agent")}</div><b>Attack surface</b><div class="meta">${s.src} input source(s) from the URL or messages · ${s.fields} form field(s) · endpoints: ${s.eps.length? s.eps.map(esc).join(", "):"none found"}</div></div>`+(ch.length? `<div class="card"><h2>Likely attack paths</h2>${ch.map(c => `<div class="c">${c}</div>`).join("")}</div>`:"")+(it.map(f => {
    const m=mp(f);
    return `<div class="card"><b>${esc(f.title)}</b>${tg(f.sev,f.sev)}<div class="meta">${m[0]} · ${m[1]} · ${atk(m)}</div><div class="c"><b>Attacker's goal:</b> ${m[3]}</div><div class="c"><b>Safe way to confirm:</b> ${m[4]}</div></div>`  
}).join("")||'<div class="card ok">No open attacker-relevant findings.</div>')
}

function blueV_legacy(A) {
  const s=A.surf,fix=A.F.filter(f => f.status=="open"&&mp(f)&&f.sev!="Info"),det=[...new Set(A.F.filter(f => f.status=="open"&&mp(f)).map(f => mp(f)[6]))],
    csp="default-src 'self'; script-src 'self'"+s.hosts.map(h => " https://"+h).join("")+(s.inl? " 'unsafe-inline'":"")+"; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'"+s.eps.filter(h => h!="same-origin"&&h!="?").map(h => " https://"+h).join("")+"; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'",
    hdr="Content-Security-Policy: "+csp+"\nX-Content-Type-Options: nosniff\nReferrer-Policy: strict-origin-when-cross-origin\nPermissions-Policy: camera=(), microphone=(), geolocation=()\nStrict-Transport-Security: max-age=31536000; includeSubDomains";

  return `<div class="card"><h2>Blue Team Agent</h2><p class="meta">Senior defensive-engineering review by the separate Blue Team Agent. It traces root causes, prioritizes remediation, strengthens layered controls, and proposes detection and regression coverage.</p><div class="skill-list">${skillChips("Blue Team Agent")}</div>${hz(A,"Possible hard-coded")? `<div class="c bad"><b>Treat the exposed key as compromised.</b> Revoke it, issue a new one, check the provider's logs for use since the page was published, and remove the old key from version history.</div>`:""}<h2 style="margin-top:12px">Fix plan</h2>${fix.map((f,i) => `<div class="c"><b>${i+1}. ${esc(f.title)}</b>${tg(f.sev,f.sev)}<div class="meta">${mp(f)[5]}</div></div>`).join("")||'<div class="c ok">Nothing to fix from these checks.</div>'}</div>
<div class="card"><h2>Recommended security headers</h2><p class="meta">A starting point built from what this app loads. Try it as Content-Security-Policy-Report-Only first.${s.inl? " It includes 'unsafe-inline' because the app has inline scripts or handlers, which weakens the policy. Move scripts into files or use nonces to remove it.":""}</p><pre class="snip">${esc(hdr)}</pre></div><div class="card"><h2>What to monitor</h2>${det.map(d => `<div class="c">${d}</div>`).join("")||'<div class="c meta">Nothing specific.</div>'}</div>`
}

function repV(A) {
  const F=A.F.filter(f => f.sev!="Info"||mp(f)),rel=DB.acts.filter(a => a.target==A.id||(a.pv.dids||[]).includes(A.id)),evs=DB.ev.filter(e => e.ref==A.id).slice(-8);

  let md="# Security assessment: "+A.name+" (v"+A.ver+")\n\nDate: "+new Date().toISOString().slice(0,10)+"\nScope: "+(A.scope||"not stated")+"\nAuthorisation: the tester confirmed they own this app or have written permission to test it.\nMethod: static pattern scan in the browser (no runtime testing).\nScore: "+A.score+"/100\n\n## History\n\n| Version | Score | New | Resolved |\n|---|---|---|---|\n"+A.hist.map(h => "| v"+h.v+" | "+h.score+" | "+h.nw+" | "+h.rs+" |").join("\n")+"\n\n## Findings\n\n| # | Severity | Status | Finding | OWASP | CWE |\n|---|---|---|---|---|---|\n";

  F.forEach((f,i) => {
    const m=mp(f)||["-","-"];
    md+="| "+(i+1)+" | "+f.sev+" | "+f.status+" | "+f.title.replace(/\|/g,"/")+" | "+m[0]+" | "+m[1]+" |\n"  
});

  md+="\n## Details\n";
  F.forEach((f,i) => {
    const m=mp(f);
    md+="\n### "+(i+1)+". "+f.title+" ("+f.sev+", "+f.status+")\n"+f.note+"\n"+f.hits.map(h => "- "+(h.line? "line "+h.line+": ":"")+"`"+h.snip.replace(/`/g,"'")+"`").join("\n")+(m? "\n- Attacker goal: "+m[3]+"\n- How to confirm safely: "+m[4]+"\n- Fix: "+m[5]+"\n- Detect: "+m[6]:"")+"\n"  
});

  md+="\n## Related agent actions\n"+(rel.length? rel.map(a => "- #"+a.id+" "+a.agent+" "+a.verb+" "+a.label+": "+a.status).join("\n"):"None.")+"\n\n## Recent activity\n"+(evs.map(e => "- "+new Date(e.ts).toISOString().slice(0,19)+" "+e.type+": "+e.msg).join("\n")||"None.")+"\n\n## Limitations\nStatic pattern checks only. No runtime or server-side testing. Findings need human confirmation. This is not a substitute for a full penetration test.\n";

  return `<div class="card"><h2>Report</h2><p class="meta">Markdown with history, findings, related agent actions and activity. Paste it into a document or ticket.</p><textarea id="md" style="width:100%;height:340px;font:12px ui-monospace,Menlo,monospace;background:var(--bg);color:var(--text);border:1px solid var(--line);border-radius:8px;padding:10px">${esc(md)}</textarea><div class="row"><button class="pri" data-pdf>Export PDF report</button><button data-export-report>Export HTML report</button><button data-cp>Copy Markdown</button></div><p class="report-note">The PDF has a cover with score, severity and category charts, score history, a findings register, detailed guidance, and a red and blue team summary.</p><div class="row" style="margin-top:0"></div></div>`
}