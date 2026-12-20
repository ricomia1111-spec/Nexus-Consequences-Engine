

/* DEEP SCAN: extra source-level checks, run locally when a file is ingested */

const DEEP=[
  { id: "msg",sev: "High",cat: "A01 Broken Access Control",cwe: "CWE-345",title: "postMessage listener without origin check",re: /addEventListener\(\s*["']message["']/,ok: /\.origin/,goal: "Send crafted messages from another site that the page trusts.",fix: "Compare event.origin with an allow-list before using event.data." },
  { id: "pm",sev: "Medium",cat: "A01 Broken Access Control",cwe: "CWE-830",title: "postMessage sent to a wildcard origin",re: /postMessage\(.*["']\*["']\s*\)/,goal: "Read data meant for one recipient from any embedding page.",fix: "Pass the exact target origin instead of \"*\"." },
  { id: "tok",sev: "High",cat: "A07 Identification and Authentication Failures",cwe: "CWE-922",title: "Auth token kept in web storage",re: /(localStorage|sessionStorage)\.setItem\(\s*["'][^"']*(token|auth|jwt|session)/i,goal: "Steal the session token with any script running on the page.",fix: "Keep session tokens in HttpOnly, Secure, SameSite cookies set by the server." },
  { id: "rand",sev: "Medium",cat: "A02 Cryptographic Failures",cwe: "CWE-338",title: "Math.random used for a security value",re: /Math\.random[^\n]*(token|nonce|secret|otp|password)|(token|nonce|secret|otp|password)[^\n]*Math\.random/i,goal: "Predict tokens, nonces or codes.",fix: "Use crypto.getRandomValues for tokens, nonces and one-time codes." },
  { id: "csrf",sev: "Medium",cat: "A01 Broken Access Control",cwe: "CWE-352",title: "State-changing request without a visible CSRF token",re: /method\s*:\s*["'](POST|PUT|PATCH|DELETE)["']/i,ok: /csrf|xsrf/i,goal: "Trigger actions as a logged-in user from another site.",fix: "Require a per-session CSRF token and SameSite cookies on state-changing routes." },
  { id: "redir",sev: "Medium",cat: "A01 Broken Access Control",cwe: "CWE-601",title: "Redirect target taken from URL or input",re: /location(\.href)?\s*=\s*[^\n;]*(hash|search|param|query|\.value)/,goal: "Send users to an attacker-controlled site from a trusted link.",fix: "Allow-list redirect targets or accept only relative paths." },
  { id: "cred",sev: "Medium",cat: "A05 Security Misconfiguration",cwe: "CWE-942",title: "Credentialed cross-origin request",re: /credentials\s*:\s*["']include["']/,goal: "Use a logged-in session against a third-party API.",fix: "Restrict credentialed calls to same-origin or allow-listed APIs." },
  { id: "jwt",sev: "High",cat: "A02 Cryptographic Failures",cwe: "CWE-347",title: "Token decoded in the browser without signature check",re: /split\(\s*["']\.["']\s*\)\[1\]|atob\(/,ok: /verify|jwks|jsonwebtoken/i,goal: "Forge identity claims if the server trusts decoded tokens.",fix: "Verify signatures on the server; never trust decoded claims from the client." },
  { id: "logsec",sev: "Low",cat: "A09 Security Logging and Monitoring Failures",cwe: "CWE-532",title: "Sensitive value written to the console",re: /console\.(log|info|debug)\([^)]*(token|password|secret|apikey)/i,goal: "Read secrets from developer tools or shared logs.",fix: "Remove logging of credentials and tokens." }];

function deepScan(t) {
  const L=t.split("\n");
  return DEEP.filter(c => !(c.ok&&c.ok.test(t))).map(c => {
    const hits=[];
    L.forEach((ln,i) => {
      if(hits.length<3&&c.re.test(ln)) hits.push({ line: i+1,snip: ln.trim().slice(0,90) })    
});
    return { id: c.id,sev: c.sev,cat: c.cat,cwe: c.cwe,title: c.title,goal: c.goal,fix: c.fix,hits }  
}).filter(c => c.hits.length)
}

const SEVN={ High: 10,Medium: 5,Low: 2,Info: 0 };

function allFindings(A) {
  const out=[];

  A.F.forEach(f => {
    const m=mp(f)||[];
    out.push({ title: f.title,sev: f.sev,status: f.status,note: f.note,hits: f.hits||[],owasp: m[0]||"-",cwe: m[1]||"-",goal: m[3]||"",confirm: m[4]||"",fix: m[5]||"",monitor: m[6]||"" })  
});

  ((A.deep&&A.deep.checks)||[]).forEach(d => out.push({ title: d.title,sev: d.sev,status: "open",note: d.goal,hits: d.hits,owasp: d.cat,cwe: d.cwe,goal: d.goal,confirm: "Review each hit and confirm the data flow reaches the risky operation.",fix: d.fix,monitor: "Add a lint or CI rule for this pattern." }));

  return out
}

function chainsFor(A,fs) {
  const open=k => fs.some(f => f.status=="open"&&f.title.startsWith(k)),deep=id => ((A.deep&&A.deep.checks)||[]).some(c => c.id==id),sink=open("innerHTML")||open("eval")||open("document.write"),ch=[];

  if(A.surf.src&&sink) ch.push({ name: "Script injection from URL or message input",sev: "High",pre: "Input from the URL reaches an HTML or code sink.",steps: ["A crafted link carries markup or script in its hash or query.","The page writes that value into the DOM through an unsafe sink.","Script then runs with the victim's access to their data and actions."],check: "Trace the value from location.hash to the sink. On a staging copy, submit plain text containing angle brackets and see whether it renders as markup." });

  if(deep("msg")) ch.push({ name: "Cross-site message injection",sev: "High",pre: "A message listener does not check event.origin.",steps: ["A page on another origin sends a message the app trusts.","The app acts on attacker-chosen data without checking the sender."],check: "From a separate test origin, send a harmless marker message and check whether the app reacts." });

  if(deep("tok")&&sink) ch.push({ name: "Session token theft",sev: "High",pre: "An auth token sits in web storage and an injection sink exists.",steps: ["Injected script reads the token from storage.","It forwards the token to a server the attacker controls.","The attacker reuses the session without the password."],check: "List what web storage holds after sign-in and whether an auth token is present." });

  if(open("Possible hard-coded")) ch.push({ name: "Credential reuse from client code",sev: "High",pre: "A key or secret is embedded in the page.",steps: ["Anyone who views the source copies the credential.","The credential is then used against the provider as the owner."],check: "Check in the provider dashboard whether the key is live. Do not use it yourself." });

  if(deep("csrf")&&(open("Destructive")||open("Network call"))) ch.push({ name: "Cross-site request forgery",sev: "Medium",pre: "State-changing requests lack a visible CSRF token.",steps: ["A third-party page submits a request to the app.","The browser attaches the victim's session cookies automatically.","The server acts unless it checks origin or a token."],check: "Confirm the server rejects state-changing requests that lack a valid token or matching origin." });

  if(deep("redir")) ch.push({ name: "Open redirect for phishing",sev: "Medium",pre: "Redirect targets come from URL input.",steps: ["An attacker links to the app with a foreign destination.","Users trust the app's domain and land on a fake page."],check: "Try a redirect to a harmless test domain and confirm whether it is accepted." });

  if(open("External scripts without")&&A.surf.hosts.length) ch.push({ name: "Compromised third-party script",sev: "Medium",pre: "Scripts load without integrity hashes.",steps: ["A script host is compromised or its file is replaced.","The new code runs with full access to the page."],check: "List each script host and pin versions. Add integrity hashes." });

  if(deep("jwt")) ch.push({ name: "Token forgery",sev: "High",pre: "Tokens are decoded in the browser without signature checks.",steps: ["The client trusts claims it decoded without verification.","If the server does the same, forged claims can grant access."],check: "Confirm the server verifies signatures and never trusts decoded client claims." });

  return ch
}

function remediationPlan(A) {
  return allFindings(A).filter(f => f.status=="open"&&f.sev!="Info").map(f => ({ ...f,score: (SEVN[f.sev]||0)+Math.min(f.hits.length,3) })).sort((a,b) => b.score-a.score)
}

const barSVG=(items,w=520) => {
  const max=Math.max(1,...items.map(i => i[1])),rh=26,h=items.length*rh+6;
  return `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Bar chart">${items.map(([l,v,c],i) => {
    const bw=Math.max(3,(w*.5)*v/max);
    return `<text x="0" y="${i*rh+17}" fill="#a8abc2" font-size="11">${esc(String(l).slice(0,30))}</text><rect x="${w*.44}" y="${i*rh+5}" width="${bw}" height="14" rx="7" fill="${c}"/><text x="${w*.44+bw+6}" y="${i*rh+17}" fill="#e8e7f8" font-size="11">${esc(v)}</text>`  
}).join("")}</svg>`
};

function redRun(A) {
  const fs=allFindings(A),s=A.surf,ch=chainsFor(A,fs),cats={};

  fs.filter(f => f.status=="open"&&f.sev!="Info").forEach(f => {
    const k=(f.owasp||"-").split(" ")[0]||"-";
    cats[k]=(cats[k]||0)+1  
});

  return `<div class="card"><h2>Red Team Agent</h2><p class="meta">Runs locally on the uploaded source. It maps entry points, links findings into attack chains and writes a safe check for each. It never sends traffic to a live system.</p><div class="skill-list">${skillChips("Red Team Agent")}</div>
 <div class="g3"><div class="c"><span class="meta">Input sources</span><br><b>${s.src}</b></div><div class="c"><span class="meta">Form fields</span><br><b>${s.fields}</b></div><div class="c"><span class="meta">Endpoints</span><br><b>${s.eps.length}</b></div></div>
 <h2 style="margin-top:14px">Attack chains</h2>${ch.length? ch.map(c => `<div class="c"><b>${esc(c.name)}</b> ${tg(c.sev,c.sev)}<div class="meta">Precondition: ${esc(c.pre)}</div><ol class="steps-list">${c.steps.map(x => `<li>${esc(x)}</li>`).join("")}</ol><div class="meta"><b>Safe check:</b> ${esc(c.check)}</div></div>`).join(""):'<div class="c ok">No chain of open findings was found.</div>'}
 <h2 style="margin-top:14px">Exposure by OWASP category</h2>${Object.keys(cats).length? barSVG(Object.entries(cats).sort((a,b) => b[1]-a[1]).slice(0,7).map(([k,v]) => [k,v,"#ff5d7d"])):'<div class="meta">No open categories.</div>'}
 <p class="meta">Static analysis only. Chains describe plausible paths for review, not confirmed exploits. Validate only within authorised scope.</p></div>`}

function blueRun(A) {
  const plan=remediationPlan(A),csp=`default-src 'self'; script-src 'self'${A.surf.hosts.map(h => " https://"+h).join("")}; object-src 'none'; base-uri 'self'; frame-ancestors 'none'`;

  return `<div class="card"><h2>Blue Team Agent</h2><p class="meta">Runs locally. It ranks open findings by severity and exposure, then gives each a fix, a test that proves the fix, and a detection rule against regressions.</p><div class="skill-list">${skillChips("Blue Team Agent")}</div>
 ${hz(A,"Possible hard-coded")? '<div class="c bad"><b>Treat the exposed key as compromised.</b> Revoke and rotate it now, then check provider logs.</div>':""}
 <h2 style="margin-top:14px">Priority</h2>${plan.length? barSVG(plan.slice(0,7).map(f => [f.title,f.score,f.sev=="High"? "#ff5d7d":f.sev=="Medium"? "#ffc46b":"#87bfff"])):'<div class="c ok">Nothing open to fix.</div>'}
 <h2 style="margin-top:14px">Fix plan</h2>${plan.map((f,i) => `<div class="c"><b>${i+1}. ${esc(f.title)}</b> ${tg(f.sev,f.sev)} <span class="meta">${esc(f.cwe)}</span><div class="meta"><b>Fix:</b> ${esc(f.fix)}</div><div class="meta"><b>Verify:</b> ${esc(f.confirm)}</div><div class="meta"><b>Detect:</b> ${esc(f.monitor)}</div></div>`).join("")||""}
 <h2 style="margin-top:14px">Recommended CSP</h2><pre class="snip">Content-Security-Policy-Report-Only: ${esc(csp)}</pre><p class="meta">Try report-only first. Move inline scripts out of the page before enforcing.</p></div>`
}

function redV(A) {
  return aiPanel(A,"red")+'<h2 style="margin-top:20px">Rule-based checks (no AI)</h2>'+redRun(A)
}

function blueV(A) {
  return aiPanel(A,"blue")+'<h2 style="margin-top:20px">Rule-based checks (no AI)</h2>'+blueRun(A)
}