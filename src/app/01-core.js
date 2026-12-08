

const $=s => document.querySelector(s),esc=s => String(s).replace(/[&<>"']/g,c => ({ "'": "&#39;","&": "&amp;","<": "&lt;",">": "&gt;",'"': "&quot;" }[c]));
/*AUDIT-START*/

const SEVW={ High: 15,Medium: 6,Low: 2,Info: 0 };

const RULES=[
  ["High","eval() or new Function()",/\beval\s*\(|new\s+Function\s*\(/g,"Runs text as code. Dangerous if any part comes from users or the network."],
  ["High","Possible hard-coded secret",/sk-ant-[\w-]{10,}|AKIA[0-9A-Z]{12,}|(?:api[_-]?key|secret|password|token)["']?\s*[:=]\s*["'][^"']{8,}["']/gi,"Anything in client-side code is public. Move secrets to a server."],
  ["High","Insecure http:// resource",/(?:src|href|action)\s*=\s*["']http:\/\/[^"']+/gi,"Loaded over unencrypted HTTP, so it can be tampered with."],
  ["Medium","innerHTML assigned from a variable",/\.innerHTML\s*\+?=\s*(?!["'`][^"'`$]*["'`]\s*[;\n])/g,"XSS risk if the value can contain untrusted text. Escape it or use textContent."],
  ["Medium","document.write()",/document\.write(?:ln)?\s*\(/g,"Blocks parsing and is a common injection point."],
  ["Medium","Destructive call (DELETE, clear, removeItem)",/method\s*:\s*["']DELETE["']|\.clear\s*\(\s*\)|removeItem\s*\(|deleteDatabase\s*\(/gi,"Check for a confirmation or undo. This is the kind of action NEXUS would gate."],
  ["Low","Inline event handler",/\son(?:click|change|submit|load|error|input)\s*=\s*["']/gi,"Prevents a strict Content-Security-Policy."],
  ["Low","alert / confirm / prompt",/\b(?:alert|confirm|prompt)\s*\(/g,"Often blocked in embedded or hosted pages."],
  ["Info","Network call",/\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon|EventSource)\b[^;\n]{0,80}/g,"Data leaves the page here. Review each endpoint."],
  ["Info","Browser storage",/\b(?:localStorage|sessionStorage|indexedDB|document\.cookie)\b/g,"Data is kept on the device."],
  ["Info","console.log left in",/console\.log\s*\(/g,"Debug output in production code."],
  ["Info","TODO / FIXME",/\b(?:TODO|FIXME)\b/g,"Unfinished work."]];
/* LEXER: blanks comments, string contents and regex literals so code rules only match real code. Same length as input, so positions and line numbers stay exact. */

function maskCode(src) {
  const out=src.split(""),n=src.length;
  let i=0,last="(";

  const blank=(a,b) => {
    for(let k=a;k<b&&k<n;k++)if(out[k]!=="\n") out[k]=" "  
};

  const regexOK=() => "(,=:[!&|?{};+-*%<>~^".includes(last);

  while(i<n) {
    const c=src[i],d=src[i+1];

    if(c==="/"&&d==="/") {
      let j=src.indexOf("\n",i);
      if(j<0) j=n;
      blank(i,j);
      i=j;
      continue    
}

    if(c==="/"&&d==="*") {
      let j=src.indexOf("*/",i+2);
      j=j<0? n:j+2;
      blank(i,j);
      i=j;
      continue    
}

    if(c==='"'||c==="'") {
      let j=i+1;
      while(j<n&&src[j]!==c&&src[j]!=="\n") {
        if(src[j]==="\\") j++;
        j++      
}
      blank(i+1,j);
      i=j+1;
      last='"';
      continue    
}

    if(c==="`") {
      let j=i+1;
      while(j<n&&src[j]!=="`") {
        if(src[j]==="\\") j++;
        j++      
}
      blank(i+1,j);
      i=j+1;
      last='"';
      continue    
}

    if(c==="/"&&regexOK()) {
      let j=i+1,cls=false;
      while(j<n&&src[j]!=="\n") {
        const e=src[j];
        if(e==="\\") {
          j+=2;
          continue        
}
        if(e==="[") cls=true; else if(e==="]") cls=false; else if(e==="/"&&!cls) break;
        j++      
}
      blank(i+1,j);
      i=j+1;
      last='"';
      continue    
}

    if(!/\s/.test(c)) last=c;

    i++  
}

  return out.join("")
}

function maskScripts(t) {
  if(!/<html|<!doctype|<body|<head/i.test(t)) return maskCode(t);

  const out=t.split("");
  t.replace(/(<script\b[^>]*>)([\s\S]*?)(<\/script>)/gi,(m,a,b,c,off) => {
    const st=off+a.length,mk=maskCode(b);
    for(let k=0;k<b.length;k++)out[st+k]=mk[k];
    return m  
});

  return out.join("")
}

const RAW_RULES=new Set(["Possible hard-coded secret","Insecure http:// resource","Destructive call (DELETE, clear, removeItem)","Inline event handler","TODO / FIXME"]);