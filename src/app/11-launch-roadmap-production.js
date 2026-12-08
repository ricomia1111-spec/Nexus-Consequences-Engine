

/* LAUNCH ROADMAP: production-to-release tracker linked to the audit. Legal items are a starting checklist, not legal advice. */

const RM_STAGES=[["build","Build"],["sec","Security"],["legal","Legal and privacy"],["qual","Quality and access"],["ops","Operations"],["launch","Launch"]];

const noOpen=(A,sev) => !A.F.some(f => f.status=="open"&&f.sev==sev);

const RM=[
  { id: "b1",st: "build",t: "Core features work in a production build",req: 1,note: "Run the release build and walk through every screen." },
  { id: "b2",st: "build",t: "Version number and changelog set",req: 0,note: "Start at 1.0.0 and record what changed." },
  { id: "s1",st: "sec",t: "No open High-severity findings",req: 1,auto: A => noOpen(A,"High"),note: "Follows the latest audit scan." },
  { id: "s2",st: "sec",t: "No open Medium-severity findings",req: 0,auto: A => noOpen(A,"Medium"),note: "Follows the latest audit scan." },
  { id: "s3",st: "sec",t: "No hard-coded secrets",req: 1,auto: A => !hz(A,"Possible hard-coded"),note: "Keys and passwords must live on a server." },
  { id: "s4",st: "sec",t: "No eval or new Function in the code",req: 1,auto: A => !hz(A,"eval"),note: "Runs text as code." },
  { id: "s5",st: "sec",t: "No insecure http resources",req: 1,auto: A => !hz(A,"Insecure http"),note: "Everything loads over HTTPS." },
  { id: "s6",st: "sec",t: "Third-party scripts pinned with integrity hashes",req: 0,auto: A => !hz(A,"External scripts without"),note: "A compromised CDN must not change your code." },
  { id: "s7",st: "sec",t: "Security audit run on the release build",req: 1,auto: A => A.ver>=1,note: "Upload the release file to NEXUS." },
  { id: "s8",st: "sec",t: "Red team and blue team reviews completed",req: 0,note: "Run both agents on the release build and act on the fix plan." },
  { id: "s9",st: "sec",t: "Accepted risks written down with reasons",req: 0,note: "Anything left open should be accepted on purpose." },
  { id: "q1",st: "qual",t: "Page title, language and viewport set",req: 1,auto: A => !hz(A,"Missing <title>")&&!hz(A,"Missing lang")&&!hz(A,"No viewport"),note: "Needed for search, screen readers and phones." },
  { id: "q2",st: "qual",t: "Images have alt text",req: 0,auto: A => !hz(A,"Images without alt"),note: "Describes each image for screen readers." },
  { id: "q3",st: "qual",t: "Form inputs have labels",req: 0,auto: A => !hz(A,"Inputs without a label"),note: "Lets assistive technology name each field." },
  { id: "q4",st: "qual",t: "Keyboard and screen reader test (WCAG 2.1 AA target)",req: 1,legal: 1,note: "Tab through every control and test with a screen reader." },
  { id: "q5",st: "qual",t: "Layout checked on real phones and tablets",req: 1,note: "Test the smallest and largest devices you expect users to have." },
  { id: "o1",st: "ops",t: "Hosted on HTTPS with security headers",req: 1,note: "Deploy the CSP from the Blue team tab in report-only mode first." },
  { id: "o2",st: "ops",t: "Backups made and a restore tested",req: 1,note: "A backup you have never restored is not a backup." },
  { id: "o3",st: "ops",t: "Monitoring and uptime alerts",req: 0,note: "Know when the site is down before users tell you." },
  { id: "o4",st: "ops",t: "Incident response runbook written",req: 1,legal: 1,note: "Who is contacted, within what time, and how users are told." },
  { id: "o5",st: "ops",t: "Support contact published",req: 0,note: "Give users one place to report problems." },
  { id: "l1",st: "legal",t: "Privacy policy published",req: 1,legal: 1,note: "Say what data you collect, why, how long you keep it and how to request deletion." },
  { id: "l2",st: "legal",t: "Terms of service and acceptable use published",req: 1,legal: 1,note: "Set the rules for using the product and who is responsible for what." },
  { id: "l3",st: "legal",t: "Cookie or storage consent where your laws require it",req: 1,legal: 1,note: "The app uses browser storage. Check consent rules for each market." },
  { id: "l4",st: "legal",t: "Personal data inventory and lawful basis recorded",req: 1,legal: 1,note: "List every field that holds personal data and why you hold it." },
  { id: "l5",st: "legal",t: "Agreements with hosts and other service providers",req: 1,legal: 1,note: "Data processing terms with each vendor that touches user data." },
  { id: "l6",st: "legal",t: "Process for access, correction and deletion requests",req: 1,legal: 1,note: "Decide who handles requests and how fast you will answer." },
  { id: "l7",st: "legal",t: "Breach notification plan with regulator deadlines",req: 1,legal: 1,note: "Some laws require notice within 72 hours. Confirm the deadline for each market." },
  { id: "l8",st: "legal",t: "Licences of all third-party code and fonts checked",req: 1,legal: 1,note: "Open-source licences can restrict commercial use." },
  { id: "l9",st: "legal",t: "Product name and trademark checked",req: 0,legal: 1,note: "Search the trademark registers for each launch market." },
  { id: "l10",st: "legal",t: "Business registration and tax set up for the launch market",req: 1,legal: 1,note: "Depends on where you operate and whether you charge money." },
  { id: "l11",st: "legal",t: "Pricing, refunds and cancellation terms shown",req: 0,legal: 1,note: "Required before taking payments in most markets." },
  { id: "l12",st: "legal",t: "Minimum age set and children's data handled",req: 1,legal: 1,note: "Decide who may use the product and how you check age." },
  { id: "l13",st: "legal",t: "Accessibility statement published",req: 0,legal: 1,note: "Say which standard you target and how to report barriers." },
  { id: "x1",st: "launch",t: "Lawyer reviewed the checklist for each launch market",req: 1,legal: 1,note: "This checklist is a starting point, not legal advice." },
  { id: "x2",st: "launch",t: "Regression tests pass on the production build",req: 1,note: "Rerun the critical flows after the final build." },
  { id: "x3",st: "launch",t: "Rollback plan tested",req: 1,note: "Know how to return to the previous version in minutes." },
  { id: "x4",st: "launch",t: "Owner sign-off recorded",req: 1,note: "The person accountable confirms the launch." }];

const rmEff=(it,A) => it.auto? (A&&it.auto(A)? "done":"todo"):(DB.road[it.id]||"todo");

function toggleRM(id) {
  const cur=DB.road[id]||"todo";
  DB.road[id]={ todo: "doing",doing: "done",done: "todo" }[cur];
  save()
}

function svgRing(p,color,R,sw,label,size) {
  const C=2*Math.PI*R;
  return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}" role="img" aria-label="${esc(label)}"><circle cx="${size/2}" cy="${size/2}" r="${R}" fill="none" stroke="#2a3248" stroke-width="${sw}"/><circle cx="${size/2}" cy="${size/2}" r="${R}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-dasharray="${(C*p/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${size/2} ${size/2})"/><text x="${size/2}" y="${size/2+6}" text-anchor="middle" fill="#f5f3ff" font-size="${Math.round(size/4.5)}" font-weight="800">${esc(label)}</text></svg>`
}

function roadmapV_old() {
  const A=DB.assets[CUR]||null,items=RM.map(it => ({ ...it,st2: rmEff(it,A) })),
    pct=list => list.length? Math.round(100*list.filter(i => i.st2=="done").length/list.length):0,
    req=items.filter(i => i.req),blockers=req.filter(i => i.st2!="done"),overall=Math.round(100*(req.length-blockers.length)/req.length),
    col=overall==100? "#5ce7b3":overall>=50? "#5cecff":"#ffc46b";

  const nodes=RM_STAGES.map(([k,l],i) => {
    const list=items.filter(x => x.st==k),p=pct(list);
    return { k,l,p,n: list.length,d: list.filter(x => x.st2=="done").length,x: 70+i*148,c: p==100? "#5ce7b3":p>0? "#5cecff":"#66708a" }  
});

  const map=`<svg viewBox="0 0 ${70+(RM_STAGES.length-1)*148+70} 196" width="100%" role="img" aria-label="Launch stage map">${nodes.slice(1).map((n,i) => `<line x1="${nodes[i].x+36}" y1="80" x2="${n.x-36}" y2="80" stroke="${nodes[i].p==100? "#5ce7b3":"#2a3248"}" stroke-width="3"/>`).join("")}${nodes.map(n => {
    const C=2*Math.PI*36;
    return `<g><circle cx="${n.x}" cy="80" r="36" fill="#0f1426" stroke="#2a3248" stroke-width="6"/><circle cx="${n.x}" cy="80" r="36" fill="none" stroke="${n.c}" stroke-width="6" stroke-linecap="round" stroke-dasharray="${(C*n.p/100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${n.x} 80)"/><text x="${n.x}" y="85" text-anchor="middle" fill="#f5f3ff" font-size="14" font-weight="800">${n.p}%</text><text x="${n.x}" y="146" text-anchor="middle" fill="#e8e7f8" font-size="12" font-weight="650">${esc(n.l)}</text><text x="${n.x}" y="164" text-anchor="middle" fill="#8f93b0" font-size="10">${n.d} of ${n.n} done</text></g>`  
}).join("")}</svg>`;

  const stages=RM_STAGES.map(([k,l]) => {
    const list=items.filter(x => x.st==k);
    return `<section class="rv-sec"><h2>${esc(l)} <span class="meta">${pct(list)}% · ${list.filter(x => x.st2=="done").length} of ${list.length}</span></h2>${list.map(it => `<div class="rm-item"><div class="rm-main"><b>${esc(it.t)}</b> ${it.req? tg("High","Required"):tg("","Recommended")}${it.legal? tg("unk","Legal"):""}${it.auto? tg("fact","From audit"):""}<div class="meta">${esc(it.note||"")}</div></div>${it.auto? `<span class="rm-state ${it.st2}">${it.st2=="done"? "Done":"Open"}</span>`:`<button class="rm-state ${it.st2}" data-rm="${esc(it.id)}">${it.st2=="done"? "Done":it.st2=="doing"? "In progress":"To do"}</button>`}</div>`).join("")}</section>`  
}).join("");

  return `<div class="graph-head"><div><h1>Launch roadmap</h1><p class="lead">Track an app from production build to release. Items marked "From audit" follow your latest scan. Everything else is yours to tick off as you complete it.</p></div></div>
 <div class="card rm-top">${svgRing(overall,col,60,10,overall+"%",150)}<div style="flex:1;min-width:220px"><h2>${overall==100? "Ready to launch":"Not ready yet"}</h2><p class="lead" style="margin:0 0 8px">${overall==100? "Every required item is done.":`${blockers.length} required item${blockers.length==1? " is":"s are"} still open.`}</p><div class="meta">${A? `Linked to ${esc(A.name)} v${A.ver} (score ${A.score}/100)`:"No app linked yet. Upload and scan an app on the Pentest page to track the audit items automatically."}</div><div class="row">${A? `<button data-review="${esc(A.id)}">Open audit review</button>`:""}</div><div class="row"><input id="juris" type="text" value="${esc(DB.road.juris||"")}" placeholder="Launch markets, e.g. South Africa, EU, United States" aria-label="Launch markets"><button data-rjuris>Save markets</button></div></div></div>
 <div class="card"><h2>Stage map</h2><div class="wrap">${map}</div></div>
 <div class="card"><h2>Still needed to launch (${blockers.length})</h2>${blockers.length? blockers.slice(0,10).map(b => `<div class="c"><b>${esc(b.t)}</b> <span class="meta">${esc(RM_STAGES.find(s => s[0]==b.st)[1])}</span><div class="meta">${esc(b.note||"")}</div></div>`).join("")+(blockers.length>10? `<div class="meta">and ${blockers.length-10} more below</div>`:""):'<div class="c ok">Nothing blocking launch.</div>'}</div>
 ${stages}
 <p class="meta">Legal items are a starting checklist for launch planning. They are not legal advice. Confirm each requirement with a lawyer in every market where you launch.</p>`}