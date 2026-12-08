

/* PDF WRITER: dependency-free, vector text and charts, A4 */

const PDF={  
H: 842,
  hex: h => {
    const n=parseInt(h.slice(1),16);
    return [n>>16&255,n>>8&255,n&255].map(v => (v/255).toFixed(3)).join(" ")  
},
  esc: s => String(s).normalize("NFKD").replace(/[^\x20-\x7e]/g,"").replace(/[\\()]/g,c => "\\"+c),
  build(pages) {
    const objs=["","",
      "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>","<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>"],kids=[];

    pages.forEach(ops => {
      const c=ops.join("\n"),cid=objs.length+1;
      objs.push(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`);
      kids.push(objs.length+1);
      objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${cid} 0 R >>`)    
});

    objs[0]="<< /Type /Catalog /Pages 2 0 R >>";
    objs[1]=`<< /Type /Pages /Kids [${kids.map(k => k+" 0 R").join(" ")}] /Count ${kids.length} >>`;

    let out="%PDF-1.4\n";
    const xr=[];
    objs.forEach((o,i) => {
      xr.push(out.length);
      out+=`${i+1} 0 obj\n${o}\nendobj\n`    
});

    const xo=out.length;
    out+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`+xr.map(o => String(o).padStart(10,"0")+" 00000 n \n").join("")+`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xo}\n%%EOF`;

    return new Blob([out],{ type: "application/pdf" })  
}
};

const clip=(s,n) => {
  s=String(s);
  return s.length>n? s.slice(0,n-3)+"...":s
};

function pdfPage() {
  const ops=[],Y=t => PDF.H-t;

  const pg={    
ops,
    rect(x,t,w,h,c) {
      ops.push(`${PDF.hex(c)} rg ${x} ${Y(t+h)} ${w} ${h} re f`)    
},
    line(x1,t1,x2,t2,c,w=.6) {
      ops.push(`${PDF.hex(c)} RG ${w} w ${x1} ${Y(t1)} m ${x2} ${Y(t2)} l S`)    
},
    text(x,t,s,size=10,c="#1d2433",bold=false) {
      ops.push(`BT /${bold? "F2":"F1"} ${size} Tf ${PDF.hex(c)} rg ${x.toFixed(2)} ${Y(t).toFixed(2)} Td (${PDF.esc(s)}) Tj ET`)    
},
    poly(pts,c) {
      ops.push(`${PDF.hex(c)} rg ${pts.map((p,i) => `${p[0].toFixed(2)} ${Y(p[1]).toFixed(2)} ${i? "l":"m"}`).join(" ")} h f`)    
},
    wrap(x,t,s,w,size=10,c="#1d2433",bold=false,lh=size*1.4) {
      const cpl=Math.max(12,Math.floor(w/(size*.52))),lines=[];
      let cur="";

      String(s).split(/\s+/).forEach(wd => {
        if(cur&&(cur+" "+wd).length>cpl) {
          lines.push(cur);
          cur=wd        
} else cur=(cur+" "+wd).trim()      
});
      if(cur) lines.push(cur);

      lines.forEach((l,i) => pg.text(x,t+i*lh+size,l,size,c,bold));
      return t+lines.length*lh    
}  
};

  return pg
}

function pdfPill(pg,x,t,sev,SC) {
  pg.rect(x,t,46,12,SC[sev]||"#8a90a8");
  pg.text(x+6,t+8.8,String(sev).toUpperCase(),6.5,"#ffffff",true)
}

function pdfDonut(pg,cx,cy,R,r,segs) {
  const tot=segs.reduce((s,x) => s+x[0],0)||1;
  let a=-Math.PI/2;

  if(!segs.some(x => x[0])) segs=[[1,"#2a3248"]];

  segs.forEach(([v,c]) => {
    if(!v) return;
    const b=a+2*Math.PI*v/tot,N=Math.max(6,Math.ceil(60*v/tot)),P=[];

    for(let i=0;i<=N;i++) {
      const t=a+(b-a)*i/N;
      P.push([cx+R*Math.cos(t),cy+R*Math.sin(t)])    
}

    for(let i=N;i>=0;i--) {
      const t=a+(b-a)*i/N;
      P.push([cx+r*Math.cos(t),cy+r*Math.sin(t)])    
}

    pg.poly(P,c);
    a=b  
})
}

function pdfBars(pg,x,t,w,items) {
  const max=Math.max(1,...items.map(i => i[1]));
  items.forEach(([l,v,c],i) => {
    const y=t+i*20,bw=Math.max(3,(w-120)*v/max);
    pg.text(x,y+9,clip(l,12),8);
    pg.rect(x+70,y+2,bw,10,c);
    pg.text(x+74+bw,y+9,String(v),8,"#1d2433",true)  
})
}

function pdfLine(pg,x,t,w,h,vals) {
  [0,50,100].forEach(v => pg.line(x,t+h-h*v/100,x+w,t+h-h*v/100,"#e3e7f0",.5));

  const P=vals.map((v,i) => [x+(vals.length==1? w/2:i*w/(vals.length-1)),t+h-h*v/100]);

  pg.ops.push(`${PDF.hex("#2bd7f0")} RG 1.6 w ${P.map((p,i) => `${p[0].toFixed(2)} ${(PDF.H-p[1]).toFixed(2)} ${i? "l":"m"}`).join(" ")} S`);

  P.forEach((p,i) => {
    pg.rect(p[0]-2.5,p[1]-2.5,5,5,"#0c1222");
    pg.text(p[0]-6,t+h+14,"v"+(i+1),7,"#67728a")  
})
}

function buildReportPDF(A) {

  const fs=allFindings(A),open=fs.filter(f => f.status=="open"&&f.sev!="Info"),cnt=s => open.filter(f => f.sev==s).length,
    SC={ High: "#e0435f",Medium: "#d9961f",Low: "#3d8bd9",Info: "#8a90a8" },ORD={ High: 0,Medium: 1,Low: 2,Info: 3 },
    M=42,CW=511,pages=[],date=new Date().toLocaleDateString("en-GB",{ day: "numeric",month: "short",year: "numeric" });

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

  pg.rect(0,0,595,262,"#0c1222");
  pg.rect(0,262,595,3,"#2bd7f0");

  pg.text(M,52,"NEXUS  |  SECURITY INTELLIGENCE",8.5,"#70eaff",true);

  pg.text(M,96,"Application security audit",11,"#a7b2ca");

  pg.wrap(M,120,A.name,330,24,"#ffffff",true,28);

  pg.text(M,226,`Version v${A.ver}   |   ${date}`,9,"#a7b2ca");

  pg.text(M,240,`Scope: ${clip(A.scope||"not specified",70)}`,9,"#a7b2ca");

  pdfDonut(pg,470,150,62,48,[[A.score,A.score>=90? "#1fa77a":A.score>=70? "#d9961f":"#e0435f"],[100-A.score,"#2a3248"]]);

  pg.text(470-String(A.score).length*5.5,157,String(A.score),20,"#ffffff",true);

  pg.text(440,228,"SCORE / 100",6.5,"#a7b2ca",true);

  y=296;
  [["High",cnt("High"),SC.High],["Medium",cnt("Medium"),SC.Medium],["Low",cnt("Low"),SC.Low],["Resolved",fs.filter(f => f.status=="resolved").length,"#1fa77a"]].forEach(([l,v,c],i) => {
    const x=M+i*(CW/4);
    pg.rect(x,y,CW/4-10,64,"#f4f6fb");
    pg.rect(x,y,3,64,c);
    pg.text(x+16,y+36,String(v),22,"#1d2433",true);
    pg.text(x+16,y+53,l.toUpperCase()+(l=="Resolved"? "":" OPEN"),7,"#67728a",true)  
});

  y=380;
  sec("Overview");
  const top=y;

  pdfDonut(pg,M+62,top+62,58,40,["High","Medium","Low"].map(s => [cnt(s),SC[s]]));

  pg.text(M+54,top+67,String(open.length),16,"#1d2433",true);

  ["High","Medium","Low"].forEach((s,i) => {
    pg.rect(M+140,top+30+i*22,8,8,SC[s]);
    pg.text(M+156,top+38+i*22,`${s}: ${cnt(s)}`,9)  
});

  pg.text(M+140,top+104,"Open findings by severity",7.5,"#67728a");

  const cats={};
  open.forEach(f => {
    const k=(f.owasp||"-").split(" ")[0].replace("-","Other");
    cats[k]=(cats[k]||0)+1  
});

  pg.text(M+270,top+8,"OPEN FINDINGS BY OWASP CATEGORY",7.5,"#67728a",true);

  pdfBars(pg,M+270,top+22,283,Object.entries(cats).sort((a,b) => b[1]-a[1]).slice(0,6).map(([k,v]) => [k,v,"#5cb8e6"]));

  y=top+130;

  sec("Executive summary");

  y=pg.wrap(M,y,`This report summarises a browser-based static review of ${A.name}. It lists ${open.length} open finding(s) across ${fs.length} checks and scores the application ${A.score}/100. Static checks cannot see runtime or server behaviour, so each finding needs human confirmation before it is treated as a vulnerability.`,CW,9.5,"#3c4560",false,14)+12;

  need(130);
  sec("Assessment history");
  pdfLine(pg,M+20,y+12,CW-40,90,A.hist.map(h => h.score));
  y+=130;

  need(60);
  sec("Findings register");

  pg.rect(M,y,CW,16,"#1d2433");
  [[M+6,"#"],[M+30,"SEVERITY"],[M+104,"FINDING"],[M+362,"OWASP"],[M+440,"STATUS"]].forEach(([x,l]) => pg.text(x,y+11,l,7,"#ffffff",true));
  y+=20;

  fs.slice().sort((a,b) => ORD[a.sev]-ORD[b.sev]).forEach((f,i) => {
    need(18);
    pg.rect(M,y-3,CW,17,i%2? "#ffffff":"#f4f6fb");
    pg.text(M+6,y+8,String(i+1).padStart(2,"0"),7.5,"#67728a");
    pdfPill(pg,M+30,y+1,f.sev,SC);
    pg.text(M+104,y+8,clip(f.title,44),7.5);
    pg.text(M+362,y+8,clip(f.owasp,14),7,"#4c566f");
    pg.text(M+440,y+8,f.status,7.5,f.status=="resolved"? "#1fa77a":"#4c566f",true);
    y+=17  
});

  y+=14;
  sec("Finding details");

  open.slice().sort((a,b) => ORD[a.sev]-ORD[b.sev]).forEach((f,i) => {
    need(120);

    pg.text(M,y+10,String(i+1).padStart(2,"0"),8,"#8490a9",true);
    pg.text(M+26,y+10,clip(f.title,78),11,"#1d2433",true);

    pdfPill(pg,M+26,y+16,f.sev,SC);
    pg.text(M+80,y+25,`${f.owasp}   ${f.cwe}`,7.5,"#67728a");
    y+=38;

    y=pg.wrap(M+26,y,f.note||"",CW-26,8.5,"#3c4560",false,12)+4;

    if(f.hits&&f.hits[0]) {
      need(24);
      pg.rect(M+26,y,CW-26,20,"#f1f4f9");
      pg.text(M+32,y+13,clip((f.hits[0].line? "Line "+f.hits[0].line+": ":"")+f.hits[0].snip,120),7,"#303b56");
      y+=26    
}

    if(f.fix) y=pg.wrap(M+26,y,"Fix: "+f.fix,CW-26,8.5,"#1d6b52",false,12)+6;

    y+=6;
    pg.line(M,y,M+CW,y,"#e3e7f0",.5);
    y+=10  
});

  need(110);
  sec("Red and blue team summary");

  const ch=chainsFor(A,fs),plan=remediationPlan(A).slice(0,5);

  y=pg.wrap(M,y,"Attack chains (Red Team Agent): "+(ch.length? ch.map(c => c.name).join("; ")+".":"none found."),CW,8.5,"#3c4560",false,12)+8;

  y=pg.wrap(M,y,"Priority fixes (Blue Team Agent): "+(plan.length? plan.map((f,i) => (i+1)+". "+f.title).join("   ")+".":"none."),CW,8.5,"#3c4560",false,12)+12;

  need(90);
  sec("Attack surface");
  const S=A.surf;

  y=pg.wrap(M,y,`Input sources read from the URL or messages: ${S.src}. Form fields: ${S.fields}. Endpoints: ${S.eps.join(", ")||"none found"}. Script hosts: ${S.hosts.join(", ")||"none"}. Inline scripts: ${S.inl? "yes":"no"}.`,CW,8.5,"#3c4560",false,12)+12;

  need(120);
  sec("Recommendations roadmap");

  [["Immediate (High severity)","High"],["Next (Medium severity)","Medium"],["Hygiene (Low severity)","Low"]].forEach(([t,sv]) => {
    const items=remediationPlan(A).filter(f => f.sev==sv);
    need(30);
    pg.text(M,y+9,t,9,"#1d2433",true);
    y+=18;

    if(!items.length) y=pg.wrap(M+10,y,"None open.",CW-10,8,"#67728a",false,11)+6;

    items.forEach((f,i) => {
      need(26);
      y=pg.wrap(M+10,y,`${i+1}. ${f.title}. ${f.fix||"Review and remediate."}`,CW-10,8,"#3c4560",false,11)+5    
});
    y+=6  
});

  need(70);
  sec("Activity and audit trail");

  y=pg.wrap(M,y,`Audit chain: ${chainOK()? "intact":"BROKEN"}. ${DB.ev.length} events recorded. ${DB.acts.length} agent decisions: ${DB.acts.filter(a => a.status=="verified").length} verified, ${DB.acts.filter(a => a.status=="pending").length} pending, ${DB.acts.filter(a => a.status=="blocked").length} blocked, ${DB.acts.filter(a => a.status=="rejected").length} rejected.`,CW,8.5,"#3c4560",false,12)+12;

  need(80);
  sec("Method and limitations");

  pg.wrap(M,y,"NEXUS ran a static pattern review of the uploaded HTML and JavaScript inside the browser. It did not execute the application or test server-side controls. Findings need human review and safe validation within authorised scope. This report does not replace a full penetration test.",CW,8,"#67728a",false,12);

  pages.forEach((p,i) => {
    p.rect(M,806,CW,.6,"#d9deea");
    p.text(M,818,`NEXUS audit  |  ${clip(A.name,40)}  |  Generated locally in your browser`,7,"#79839b");
    p.text(595-M-60,818,`Page ${i+1} of ${pages.length}`,7,"#79839b")  
});

  return PDF.build(pages.map(p => p.ops))
}