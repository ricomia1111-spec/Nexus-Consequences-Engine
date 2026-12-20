
/*AUDIT-END*/

const MAP={
"Python eval":["A03 Injection","CWE-95","T1059.006","Run attacker-chosen Python on the host.","Trace whether user, file or network input reaches the call.","Use ast.literal_eval, json.loads or a lookup table.","Add a lint rule such as Bandit B307 in CI."],
"Python shell":["A03 Injection","CWE-78","T1059","Run extra commands on the host.","Trace whether input reaches the command string.","Use subprocess.run with a list of arguments and no shell.","Alert on unexpected child processes."],
"Python unsafe":["A08 Software and Data Integrity Failures","CWE-502","T1059.006","Run code through a crafted data file.","Find where the loaded data comes from and who can write it.","Use JSON or yaml.safe_load.","Alert on unexpected child processes."],
"Python SQL":["A03 Injection","CWE-89","T1190","Read or change database rows.","Check whether any value in the query comes from input.","Use parameterised queries.","Alert on database syntax errors."],
"Python TLS":["A02 Cryptographic Failures","CWE-295","T1557","Intercept traffic on an untrusted network.","Check which hosts this connects to.","Remove the override, or trust a specific CA file.","Scan for the override in CI."],
"Python debug":["A05 Security Misconfiguration","CWE-489","T1190","Use the debugger or error pages to learn about the host.","Check whether this setting reaches production.","Read the flag from the environment and default to off.","Check production responses for debug pages."],
"Python weak":["A02 Cryptographic Failures","CWE-328","T1110.002","Crack or collide weak hashes.","Check what the hash protects. Cache keys are usually fine.","Use SHA-256, or argon2 or bcrypt for passwords.","Scan for weak hashes in CI."],
  "eval()": ["A03 Injection","CWE-95","T1059.007","Run attacker-chosen script in a victim's session.","Trace whether any URL, storage or network value reaches the call. In a test copy, try a harmless marker string and see whether it is evaluated.","Remove eval and new Function. Parse data with JSON.parse and use lookup tables or named functions.","Alert on CSP violation reports and add a lint rule that bans eval."],
  "Possible hard-coded": ["A07 Identification and Authentication Failures","CWE-798","T1552.001","Copy the credential from the page source and use the service as you.","Check in the provider's dashboard whether the key is live. Do not use it yourself.","Revoke and rotate the key now. Call the service from a server so the key never reaches the browser.","Turn on secret scanning in CI and watch provider usage logs for unfamiliar IPs or spikes."],
  "Insecure http": ["A02 Cryptographic Failures","CWE-319","T1557","Read or alter the resource in transit on an untrusted network.","Open the network tab and confirm the resource loads over http. Look for mixed-content warnings.","Switch to https and send a Strict-Transport-Security header.","Watch for mixed-content reports and non-TLS requests at the proxy."],
  "innerHTML": ["A03 Injection (XSS)","CWE-79","T1185","Run script in a victim's browser to steal data or act as them.","Find where the value comes from. If it can hold user text, test a staging copy with plain text containing angle brackets and see whether it renders as markup.","Use textContent, or escape values before inserting them. Add a Content-Security-Policy as a second layer.","Collect CSP violation reports and log unexpected markup in stored user input."],
  "document.write": ["A03 Injection (XSS)","CWE-79","T1185","Inject markup while the page is still being parsed.","Trace the argument back to where it comes from.","Build elements with createElement and textContent instead.","Collect CSP violation reports."],
  "Destructive": ["A01 Broken Access Control","CWE-862","T1485","Delete or wipe data without being entitled to.","Confirm the server checks who is calling and whether they own the item, and that the UI asks for confirmation or offers undo.","Enforce authorisation on the server, add confirmation or undo, and use soft-delete with a retention window.","Log every delete with user and item. Alert on bursts."],
  "iframe without": ["A05 Security Misconfiguration","CWE-1021","T1189","Use embedded content to attack the host page or its users.","Check what the framed origin can do: navigate the top page, open popups, submit forms.","Add a sandbox attribute with only the permissions needed.","Use a CSP frame-src allow-list and collect violation reports."],
  "Form submits": ["A02 Cryptographic Failures","CWE-319","T1557","Read form data in transit.","Check the form's action in the network tab.","Post to https only.","Alert on non-TLS form posts at the proxy."],
  "target=_blank": ["A05 Security Misconfiguration","CWE-1022","T1189","Redirect the original tab from the page that was opened.","Open the link and check whether window.opener is reachable from it.","Add rel=noopener noreferrer.","Add a lint rule in CI."],
  "External scripts without": ["A08 Software and Data Integrity Failures","CWE-353","T1195.002","Compromise a third-party host and run code in your page.","List each external script and its owner, and check whether versions are pinned.","Pin versions and add integrity and crossorigin attributes, or host the files yourself.","Monitor script hashes for unexpected changes and use a CSP script-src allow-list."],
  "External scripts": ["A06 Vulnerable and Outdated Components","CWE-1104","T1195.002","Abuse any third-party host that serves code to the page.","Inventory the hosts and check each one for known issues.","Keep an approved list and remove what you do not need.","Run dependency scanning."],
  "Inline event": ["A05 Security Misconfiguration","CWE-79","none","Makes a strict CSP impossible, so injected script runs more easily.","Search the page for on* attributes.","Attach handlers with addEventListener, then drop unsafe-inline from the CSP.","Collect CSP violation reports."],
  "Network call": ["A01 Broken Access Control","CWE-639","T1190","Call each endpoint directly and skip the interface.","List every endpoint and check each one enforces authentication and per-user authorisation.","Enforce access control on the server for every endpoint. Never rely on the UI hiding things.","Log and rate-limit per endpoint and alert on enumeration patterns."],
  "Browser storage": ["A04 Insecure Design","CWE-922","T1539","Read tokens or personal data from storage after a script injection.","List what is stored and whether it includes tokens or personal data.","Keep session tokens in HttpOnly cookies, store the minimum and expire it.","Review stored data in periodic audits."],
  "Password field": ["A07 Identification and Authentication Failures","CWE-521","T1110","Guess or reuse passwords.","Check for rate limiting, lockout and multi-factor sign-in.","Rate-limit attempts, support MFA and check passwords against breach lists.","Alert on spikes of failed sign-ins."],
  "No Content-Security": ["A05 Security Misconfiguration","CWE-693","none","Makes injected script easier to run.","Check the response headers in the network tab for Content-Security-Policy.","Send a strict CSP header. The Blue team tab has a recommended starting policy.","Collect CSP violation reports."]
};

const mp=f => {
  const k=Object.keys(MAP).find(k => f.title.startsWith(k));
  return k? MAP[k]:null
},atk=m => m[2]=="none"? "no direct ATT&amp;CK technique":"ATT&amp;CK "+m[2];

const hostOf=u => {
  try {
    return new URL(u,"https://x.invalid").host  
} catch(e) {
    return null  
}
};

const RUNTIMES=[["openai","OpenAI","OpenAI API and tool-calling agents","OA"],["anthropic","Anthropic","Claude models and tool-use agents","A"],["gemini","Google Gemini","Gemini models and Google AI tooling","G"],["azure-openai","Azure OpenAI","Organization-managed OpenAI deployments","AZ"],["bedrock","AWS Bedrock","Managed foundation models in AWS","AWS"],["openrouter","OpenRouter","One gateway for multiple model providers","OR"],["ollama","Ollama","Self-hosted and local model runtimes","OL"],["mistral","Mistral","Mistral models and hosted API","M"]];

let CONNECT_NOTICE="",OWN_MANIFEST="";

const KEY="nexus.db.v2",SRC=[["upload","Uploaded files","Available locally. Audits and reports stay on this device unless you run a Claude review.",1],["github","GitHub","Planned. Local import first; optional browser OAuth where supported.",0],["drive","Google Drive","Planned. Local import first; optional browser OAuth where supported.",0],["slack","Slack","Planned. Local import first; optional browser OAuth where supported.",0],["cal","Google Calendar","Planned. Local import first; optional browser OAuth where supported.",0],["jira","Jira","Planned. Local import first; optional browser OAuth where supported.",0]];

const tg=(c,l) => `<span class="tag ${c}">${l}</span>`,ST={ block: ["High","Blocked"],approve: ["Medium","Needs approval"],notify: ["Low","Notify"],silent: ["Low","Auto"] };

const AGENT_PROFILES=[
  { n: "Calendar Agent",role: "Schedule & commitment coordination",desc: "Tracks events, owners, and timing dependencies.",w: 1,r: 0 },
  { n: "Doc Agent",role: "Document research & drafting",desc: "Finds and prepares relevant documents for review.",w: 1,r: 0 },
  { n: "Research Agent",role: "Research & synthesis",desc: "Collects evidence and summarizes connected context.",w: 0,r: 0 },
  { n: "Context Curator",role: "Context graph stewardship",desc: "Keeps people, projects, documents, and relationships organized.",w: 0,r: 0 },
  { n: "Consequence Analyst",role: "Impact simulation",desc: "Traces dependencies and explains likely downstream effects.",w: 0,r: 0 },
  { n: "Policy Guardian",role: "Policy & approval checks",desc: "Checks proposed actions against permissions and approval rules.",w: 0,r: 0 },
  { n: "Red Team Agent",role: "Authorized attack-path analysis",desc: "Claude reviews one uploaded file for ways it could be attacked. Needs your API key.",skills: ["Threat modeling & attack trees","Attack-surface mapping","Authentication & session review","Authorization & access-control analysis","Injection and browser-side risk triage","API and business-logic abuse analysis","Dependency, supply-chain & secret review","OWASP / CWE classification","Evidence-led severity triage","Safe, scoped validation plans"],w: 0,r: 0 },
  { n: "Blue Team Agent",role: "Defensive remediation & monitoring",desc: "Claude writes fixes and tests for one uploaded file. Needs your API key.",skills: ["Root-cause remediation","Secure design & defense in depth","Identity, least privilege & policy","Input handling and output encoding","API security controls","Secrets and key management","CSP and security-header hardening","Dependency and build-pipeline security","Detection engineering & telemetry","Incident response and recovery","Regression-test planning"],w: 0,r: 0 },
  { n: "Audit Witness",role: "Evidence & audit integrity",desc: "Reviews evidence provenance, decisions, and audit-chain consistency.",w: 0,r: 0 },
  { n: "Execution Coordinator",role: "Approved change coordination",desc: "Coordinates low-risk writes after policy and dependency checks.",w: 1,r: 0 }
];

const agentProfile=n => AGENT_PROFILES.find(a => a.n==n)||{ role: "Custom agent",desc: "User-configured agent.",skills: [] };

const skillChips=n => agentProfile(n).skills.map(x => `<span class="skill-chip">${esc(x)}</span>`).join("");


const fresh=() => ({ seq: 0,road: {},assets: {},nodes: {},edges: [],acts: [],ev: [],agents: AGENT_PROFILES.map(a => ({ n: a.n,w: a.w,r: a.r })) });

let DB=null;
try {
  DB=JSON.parse(localStorage.getItem(KEY))
} catch(e) {
  console.error("Stored data is unreadable",e)
}
if(!DB||!DB.assets) {
  try {
    const raw=localStorage.getItem(KEY);
    if(raw) localStorage.setItem(KEY+".corrupt",raw)  
} catch(e) {
    console.error("Backup failed",e)  
}
}
if(!DB||!DB.assets) DB=fresh();

const save=() => {
  try {
    localStorage.setItem(KEY,JSON.stringify(DB))  
} catch(e) {
    console.error("Save failed",e);
    if(!window.saveWarned) {
      window.saveWarned=true;
      alert("NEXUS could not save. Export your work before closing.")    
}  
}
};

if(!Array.isArray(DB.agents)) DB.agents=[];
if(!DB.road) DB.road={};

AGENT_PROFILES.forEach(a => {
  if(!DB.agents.some(x => x.n==a.n)) DB.agents.push({ n: a.n,w: a.w,r: a.r })
});
DB.agents.forEach(a => {
  if(a.on===undefined) a.on=1
});

save();

const H=s => {
  let h=2166136261;
  for(let i=0;i<s.length;i++) {
    h^=s.charCodeAt(i);
    h=Math.imul(h,16777619)  
}
  return (h>>>0).toString(16).padStart(8,"0")
};

const evh=(p,e) => H(p+JSON.stringify([e.q,e.ts,e.type,e.actor,e.ref,e.msg]));

function emit(type,actor,ref,msg) {
  const e={ q: ++DB.seq,ts: Date.now(),type,actor,ref,msg };
  e.h=evh(DB.ev.length? DB.ev[DB.ev.length-1].h:"0",e);
  DB.ev.push(e);
  save()
}

const chainOK=() => {
  let p="0";
  return DB.ev.every(e => {
    const ok=e.h==evh(p,e);
    p=e.h;
    return ok  
})
};

const lab=id => (DB.nodes[id]||{ label: id }).label,open=A => A.F.filter(f => f.status=="open"&&f.sev!="Info"),cnt=(A,s) => open(A).filter(f => f.sev==s).length,hz=(A,s) => A.F.some(f => f.status=="open"&&f.title.startsWith(s));

function closure(id) {
  const seen={};
  let fr=[id],d=0;
  while(fr.length&&d<10) {
    d++;
    const nx=[];
    for(const n of fr) for(const e of DB.edges) if(e.dst==n&&e.src!=id&&!(e.src in seen)) {
      seen[e.src]=d;
      nx.push(e.src)    
}
    fr=nx  
}
  return seen
}