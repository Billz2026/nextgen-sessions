(() => {
  "use strict";
  const body=document.body, main=document.querySelector("main");
  if(!body||!main||body.classList.contains("ngs-cinematic-home")||/^\/ops(?:\/|$)/.test(location.pathname)||body.dataset.ngsStarlightReady)return;
  body.dataset.ngsStarlightReady="1";
  body.classList.add("ngs-starlight-v4");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const narrow = matchMedia("(max-width: 679px)");
  const fields = [];
  let seed = 19371, raf = 0, last = 0, elapsed = 0;
  const rand = () => ((seed = (Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const range = (a,b) => a+(b-a)*rand();
  const wrap = x => ((x%1)+1)%1;
  function makeField(host,hero){
    if(!host) return;
    const canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden","true");
    const ctx = canvas.getContext("2d");
    if(!ctx) return;
    host.replaceChildren(canvas);
    fields.push({host,canvas,ctx,hero,w:0,h:0,stars:[],visible:true});
  }
  function layer(parent,cls){
    const host=document.createElement("div");
    host.className=cls;host.setAttribute("aria-hidden","true");parent.prepend(host);return host;
  }
  makeField(layer(body,"ngs-v4-global"),false);
  const candidates=main.querySelectorAll(".profile-hero,.release-detail-hero,.mix-detail-hero,.genre-hub-hero,.ngs-view-hero,.releases-hero,.ngs-album-heading,.genre-index-hero,.mixes-hero,.library-heading,.site-search-hero,.submit-intro,.about-panel,.artist-directory-hero,.artists-hero");
  const primary=Array.from(candidates).find(el=>!el.closest("form")&&el.getBoundingClientRect().height>=36&&el.getBoundingClientRect().height<=850);
  if(primary){
    primary.classList.add("ngs-v4-surface");
    if(getComputedStyle(primary).position==="static")primary.classList.add("ngs-v4-position");
    makeField(layer(primary,"ngs-v4-interior"),true);
  }
  if(!fields.length) return;
  // Pre-render soft champagne halos; no per-frame shadow filters.
  const sprite = document.createElement("canvas");
  sprite.width=sprite.height=48;
  const sc=sprite.getContext("2d");
  if(!sc) return;
  const glow=sc.createRadialGradient(24,24,0,24,24,24);
  glow.addColorStop(0,"rgba(255,244,218,1)");
  glow.addColorStop(.12,"rgba(245,221,173,.95)");
  glow.addColorStop(.28,"rgba(222,181,111,.35)");
  glow.addColorStop(.65,"rgba(196,150,76,.07)");
  glow.addColorStop(1,"rgba(196,150,76,0)");
  sc.fillStyle=glow;sc.fillRect(0,0,48,48);
  // Reuse the exact soft-focus gradient as a high-resolution sprite.
  const bokeh=document.createElement("canvas");
  bokeh.width=bokeh.height=192;
  const bc=bokeh.getContext("2d");
  if(bc){
    const b=bc.createRadialGradient(96,96,0,96,96,96);
    b.addColorStop(0,'rgba(249,218,156,.65)');b.addColorStop(.24,'rgba(226,184,114,.34)');b.addColorStop(.65,'rgba(204,157,83,.09)');b.addColorStop(1,'rgba(204,157,83,0)');
    bc.fillStyle=b;bc.fillRect(0,0,192,192);
  }
  function size(f){
    const w=f.host.clientWidth,h=f.host.clientHeight;
    if(!w||!h) return;
    const dpr=Math.min(devicePixelRatio||1,1.5);
    const width=Math.round(w*dpr),height=Math.round(h*dpr);
    if(f.w===w&&f.h===h&&f.dpr===dpr&&f.mobile===narrow.matches)return;
    f.w=w;f.h=h;f.dpr=dpr;f.mobile=narrow.matches;
    if(f.canvas.width!==width)f.canvas.width=width;
    if(f.canvas.height!==height)f.canvas.height=height;
    f.ctx.setTransform(dpr,0,0,dpr,0,0);
    const count=f.hero?(narrow.matches?40:94):(narrow.matches?85:220);
    if(f.stars.length===count)return;
    f.stars=Array.from({length:count},(_,i)=>{
      const depth=i< (narrow.matches?3:4)?3:i%11===0?2:i%3===0?1:0;
      return {x:f.hero?range(.04,.96):rand(),y:rand(),
        depth,r:depth===3?range(2.8,4.2):depth===2?range(1.5,2.2):depth===1?range(.75,1.4):range(.3,.75),
        alpha:depth===3?range(.30,.48):depth===2?range(.85,1):depth===1?range(.58,.90):range(.35,.68),
        phase:range(0,Math.PI*2),period:range(4.5,12),vx:depth===3?range(.6,1.5):range(1.2,3.5),vy:depth===3?range(.7,1.8):range(2.5,6.0)*(1+depth*.35)};
    });
  }
  function paint(f,t){
    const {ctx,w,h,hero,stars}=f;
    if(!w||!h) return;
    ctx.clearRect(0,0,w,h);
    // Wide, slow-moving pools of stage light, kept behind content.
    const breath=.5+.5*Math.sin(t*.36);
    function light(x,y,r,alpha){
      const g=ctx.createRadialGradient(x,y,0,x,y,r);
      g.addColorStop(0,"rgba(231,193,127,"+alpha+")");
      g.addColorStop(.35,"rgba(197,156,94,"+(alpha*.35)+")");
      g.addColorStop(1,"rgba(183,125,52,0)");
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);
    }
    ctx.globalAlpha=1;
    if(hero){
      light(w*(.22+.07*Math.sin(t*.23)),h*.40,Math.max(w*.34,h*1.1),.12+.075*breath);
      light(w*.12,h*.95,Math.max(w*.24,h*.8),.09+.05*(1-breath));
      // A restrained, feathered diagonal light sweep, not a hard beam.
      const sweep=(.27+.24*Math.sin(t*2*Math.PI/16))*w;
      const beam=ctx.createLinearGradient(sweep-w*.17,0,sweep+w*.17,h*.48);
      beam.addColorStop(0,"rgba(229,190,115,0)");
      beam.addColorStop(.44,"rgba(229,190,115,.018)");
      beam.addColorStop(.5,"rgba(229,190,115,"+(.065+.045*breath)+")");
      beam.addColorStop(.56,"rgba(229,190,115,.018)");
      beam.addColorStop(1,"rgba(229,190,115,0)");
      ctx.fillStyle=beam;ctx.fillRect(0,0,w,h);
    }else{
      light(w*(.12+.06*Math.sin(t*.22)),h*.64,w*.28,.10+.045*breath);
      light(w*.52,h*.84,w*.26,.08+.035*(1-breath));
      light(w*(.87+.05*Math.cos(t*.19)),h*.91,w*.30,.09+.04*(1-breath));
    }
    for(const s of stars){
      const x=wrap(s.x+t*s.vx/w)*w,y=wrap(s.y-t*s.vy/h)*h;
      const wave=(1+Math.sin(t*2*Math.PI/s.period+s.phase))/2;
      const edge=Math.min(1,y/18,(h-y)/18,x/12,(w-x)/12);
      const a=s.alpha*(.42+.58*wave)*Math.max(0,edge);
      if(a<=0)continue;
      const radius=s.r*(s.depth===3?12:s.depth===2?7:4);
      ctx.globalAlpha=a;
      if(s.depth===3 && bc){ctx.drawImage(bokeh,x-radius,y-radius,radius*2,radius*2);}
      else if(s.depth===3){
        const b=ctx.createRadialGradient(x,y,0,x,y,radius);
        b.addColorStop(0,'rgba(249,218,156,.65)');b.addColorStop(.24,'rgba(226,184,114,.34)');b.addColorStop(.65,'rgba(204,157,83,.09)');b.addColorStop(1,'rgba(204,157,83,0)');
        ctx.fillStyle=b;ctx.fillRect(x-radius,y-radius,radius*2,radius*2);
      }else ctx.drawImage(sprite,x-radius,y-radius,radius*2,radius*2);
      if(s.depth!==3){ctx.fillStyle="#fff0cb";ctx.beginPath();ctx.arc(x,y,s.r*.76,0,Math.PI*2);ctx.fill();}
      if(s.depth===2 && wave>.72){
        ctx.globalAlpha=a*(wave-.72)/.28*.85;
        ctx.strokeStyle="#fff0d0";ctx.lineWidth=.75;
        ctx.beginPath();ctx.moveTo(x-5.5,y);ctx.lineTo(x+5.5,y);
        ctx.moveTo(x,y-5.5);ctx.lineTo(x,y+5.5);ctx.stroke();
      }
    }
    ctx.globalAlpha=1;
    if(!hero)body.dataset.ngsCanvasPainted="1";
  }
  function stop(){if(raf)cancelAnimationFrame(raf);raf=0;last=0;}
  function frame(now){
    raf=0;
    if(document.hidden||reduced.matches)return;
    if(last && now-last<32){raf=requestAnimationFrame(frame);return;}
    elapsed+=last?Math.min((now-last)/1000,.08):0;last=now;
    for(const f of fields)if(f.visible)paint(f,elapsed);
    if(fields.some(f=>f.visible))raf=requestAnimationFrame(frame);
  }
  function sync(){
    stop();
    if(document.hidden)return;
    for(const f of fields)if(f.visible)paint(f,elapsed);
    if(!reduced.matches&&fields.some(f=>f.visible))raf=requestAnimationFrame(frame);
  }
  function resize(){for(const f of fields)size(f);sync();}
  if("ResizeObserver" in window){
    const ro=new ResizeObserver(resize);for(const f of fields)ro.observe(f.host);
  }else window.addEventListener("resize",resize,{passive:true});
  if("IntersectionObserver" in window){
    const io=new IntersectionObserver(entries=>{
      for(const entry of entries){const f=fields.find(item=>item.host===entry.target);if(f)f.visible=entry.isIntersecting;}
      sync();
    });
    for(const f of fields)io.observe(f.host);
  }
  document.addEventListener("visibilitychange",sync);
  reduced.addEventListener("change",sync);
  narrow.addEventListener("change",resize);
  resize();
})();
