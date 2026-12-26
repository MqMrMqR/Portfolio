const random=(a,b)=>a+(b-a)*Math.random();
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const pi=Math.PI;
const formulae=['∫ x² dx','f′(x)','π ≈ 3.14159','Σ aₙ','x² − 1','eⁱˣ','√(a² + b²)','sin θ','Δx → 0','y = mx + b','∞','cos² θ','aₙ₊₁','ln x'];

export function pointerStroke(start,end){
  if(!start||!end||start===end)return;
  const dx=end.x-start.x,dy=end.y-start.y;
  const distance=Math.hypot(dx,dy);
  const ms=end.time-start.time;
  if(distance<1 || ms>110)return;
  return {start,dx,dy,distance,speed:distance*1000/Math.max(8,ms)};
}

// A fly-by has no effect. Only a fast stroke touching the glyphs transfers momentum.
export function kickEquation(item,stroke,time){
  if(!stroke || stroke.speed<=380 || time<(item.cooldown||0))return;
  const {start,dx,dy,distance,speed}=stroke;
  const t=clamp(((item.x-start.x)*dx+(item.y-start.y)*dy)/(distance*distance),0,1);
  const x=start.x+t*dx-item.x,y=start.y+t*dy-item.y;
  const angle=item.angle+.12*Math.sin(item.phase+time*.48);
  const along=x*Math.cos(angle)+y*Math.sin(angle);
  const cross=y*Math.cos(angle)-x*Math.sin(angle);
  if(Math.abs(along)<item.size*(.32*item.text.length+.35) && Math.abs(cross)<item.size*.61+4){
    const kick=Math.min(1100,(speed-380)*.72);
    item.dx=dx/distance*kick;
    item.dy=dy/distance*kick;
    item.cooldown=time+.23;
  }
}

function equations(ctx,w,h){
  const items=formulae.slice(0,clamp(Math.round(w/115),7,14)).map((text,i,list)=>{
    const size=clamp(Math.min(w,h)*random(.032,.062),18,59);
    return {text,size,x:(i+.5)*w/list.length,y:(.085+i*.382)%1*h,
      angle:random(-.36,.22),phase:random(0,2*pi),vx:random(-14,14),vy:random(-20,-10),dx:0,dy:0};
  });
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  let previous;
  return (time,dt,mouse)=>{
    const stroke=pointerStroke(previous,mouse);
    previous=mouse;
    for(const item of items){
      const {size,phase}=item;
      const reach=size*2.3;
      kickEquation(item,stroke,time);
      item.x+=dt*(item.vx+item.dx+Math.sin(time*.6+phase)*10);
      item.y+=dt*(item.vy+item.dy+Math.cos(time*.52+phase)*6);
      item.dx*=Math.exp(-1.85*dt);
      item.dy*=Math.exp(-1.85*dt);
      if(item.y< -reach||item.y>h+reach){
        item.y=item.y<0?h+reach:-reach;
        item.x=random(0,w);
        item.vx=random(-18,18);
        item.vy=Math.sign(h/2-item.y)*random(10,23);
      }
      if(item.x< -reach)item.x=w+reach;
      if(item.x>w+reach)item.x=-reach;
      ctx.save();
      ctx.translate(item.x,item.y);
      ctx.rotate(item.angle+.12*Math.sin(phase+time*.48)+item.dx*.00057);
      ctx.fillStyle='#2d5938';
      ctx.globalAlpha=.092+Math.min(.065,Math.hypot(item.dx,item.dy)*.0004);
      ctx.font='italic '+size+'px Georgia, serif';
      ctx.fillText(item.text,0,0);
      ctx.restore();
    }
  };
}

// Silk is drawn along a changing centreline. Each band spans two edges of the
// same curve, so twisting it never exposes a rectangular image boundary.
// Overlapping translucent layers give a continuous highlight along each fold.
const bands=[
  [-1,1,'#8309d3','#f11465','#fc410e',.32],
  [-.99,-.91,'#d973ff','#ff84c6','#ff8292',.24],
  [-.96,.83,'#40027b','#920542','#a7092d',.36],
  [-.64,.42,'#33054f','#450422','#620a22',.45],
  ...Array.from({length:4},(_,n)=>[-.94+n*.04,-.58+n*.15,'#800fc7','#fc0b99','#ff2046',.18]),
  ...Array.from({length:6},(_,n)=>[-.34+n*.21,.99,'#c000c5','#ff004c','#ff6617',.26]),
  ...Array.from({length:4},(_,n)=>[.46+n*.145,1,'#fe26ac','#ff5192','#ffbd52',.225]),
  [.965,1,'#ffbcff','#ffd2cd','#ffde85',.92]
];
// Remember the part of each cross section that the pointer actually swept.
// The cut moves with the silk as it bends. Grazes slowly close on their own.
export function cutSilk(part,points,stroke,time){
  if(!stroke||time<part.until)return;
  const {start,dx,dy,distance}=stroke;
  const radius=clamp(4+stroke.speed*.003,5,11);
  let split;
  for(let n=1;n<points.length-1;n++){
    const p=points[n];
    if(p.u<.06 || p.u>.94 || p.spread<3)continue;
    const offsetX=p.x-start.x,offsetY=p.y-start.y;
    const t=clamp((offsetX*dx+offsetY*dy)/(distance*distance),0,1);
    if(Math.hypot(offsetX-t*dx,offsetY-t*dy)>p.spread+radius)continue;
    // Project a short brush across the width. A partial nick leaves a continuous strand.
    const steps=Math.max(4,Math.ceil(p.spread*2/radius));
    let low=1,high=-1;
    for(let i=0;i<=steps;i++){
      const k=i*2/steps-1;
      const x=offsetX+p.nx*k,y=offsetY+p.ny*k;
      const nearest=clamp((x*dx+y*dy)/(distance*distance),0,1);
      if(Math.hypot(x-dx*nearest,y-dy*nearest)<=radius){
        low=Math.min(low,k-1/steps);high=Math.max(high,k+1/steps);
      }
    }
    if(high<low)continue;
    const cut=part.cuts[n];
    if(cut && cut.high>=low && cut.low<=high){
      low=Math.min(cut.low,low);high=Math.max(cut.high,high);
    }
    part.cuts[n]={low:Math.max(-1,low),high:Math.min(1,high),time};
    if(low<=-.93 && high>=.93 && (cut||distance>radius*2) && p.spread>radius*.85){
      split=p;
    }
  }
  return split;
}

function drawSilk(ctx,points,alpha,cuts,time){
  const a=points[0],b=points.at(-1);
  let sliced=false;
  for(const n in cuts){
    const cut=cuts[n],p=points[n];
    const close=clamp((time-cut.time-2.2)/1.2,0,1);
    if(!p||close===1){delete cuts[n];continue;}
    const mid=(cut.low+cut.high)/2;
    p.low=cut.low+(mid-cut.low)*close;
    p.high=cut.high+(mid-cut.high)*close;
    sliced=true;
  }
  function edge(p,k,side){
    if(side===1)k=Math.min(k,p.low??0);
    if(side===2)k=Math.max(k,p.high??0);
    ctx.lineTo(p.x+p.nx*k,p.y+p.ny*k);
  }
  for(const [l,r,violet,pink,gold,opacity] of bands){
    const gradient=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
    gradient.addColorStop(0,violet);
    gradient.addColorStop(.48,pink);
    gradient.addColorStop(.82,gold);
    gradient.addColorStop(1,pink);
    ctx.globalAlpha=opacity*alpha;
    ctx.fillStyle=gradient;
    ctx.beginPath();
    for(let side=sliced?1:0;side<=(sliced?2:0);side++){
      const first=side===1?Math.min(l,a.low??0):side===2?Math.max(l,a.high??0):l;
      ctx.moveTo(a.x+a.nx*first,a.y+a.ny*first);
      for(const p of points)edge(p,l,side);
      for(let i=points.length-1;i>=0;i--)edge(points[i],r,side);
      ctx.closePath();
    }
    ctx.fill();
  }
  ctx.globalAlpha=1;
}
function ribbons(ctx,w,h){
  const scale=Math.min(h,w*.92);
  // Motion paths and speed are independent of the carousel's idle timer.
  const paths=[
    [.58,.84,1.29,-.54,.128,2.85,.086,.92],
    [.16,.08,.92,.29,.084,.26,.043,.67],
    [.99,.39,.62,.84,.105,4.5,.062,.74],
    [.0,.72,.54,-.61,.075,1.2,.037,.64],
    [.53,.31,.92,-.34,.111,4,.024,.44]
  ];
  const pieces=paths.map(([x,y,length,slope,wave,phase,width,light],i)=>({
    x:x*w,y:y*h,length:length*w,slope:slope*h,wave:wave*scale,phase,width:width*scale,light,
    speed:(i%2?1:-1)*clamp(w/75,10,31),rise:random(-8,6),lo:0,hi:1,cuts:{},dx:0,dy:0,until:0
  }));
  let lastMouse,nextArrival=8;
  return (time,dt,mouse)=>{
    const stroke=pointerStroke(lastMouse,mouse);
    if(time>=nextArrival && pieces.length<9){
      const seed=pieces[Math.floor(random(0,pieces.length))];
      const dir=Math.random()<.5?1:-1;
      pieces.push({...seed,x:dir>0?-seed.length/2:w+seed.length/2,y:random(.1,.9)*h,
        lo:0,hi:1,cuts:{},phase:random(0,2*pi),until:0,dx:0,dy:0,speed:dir*random(16,30),rise:random(-5,5)});
      nextArrival=time+random(10,16);
    }
    for(let i=pieces.length-1;i>=0;i--){
      const part=pieces[i];
      const {phase,width,length,slope,wave,lo,hi}=part;
      part.x+=dt*(part.speed+part.dx);
      part.y+=dt*(part.rise+part.dy);
      part.dx*=Math.exp(-2*dt);
      part.dy*=Math.exp(-2*dt);
      const pad=width+wave*1.5;
      const leavingRight=part.x+(lo-.5)*length>w+pad;
      const leavingLeft=part.x+(hi-.5)*length< -pad;
      const beyondY=Math.abs(part.y-h/2)>h/2+pad+Math.abs(slope)/2;
      if(leavingRight||leavingLeft||beyondY){
        if(pieces.length>paths.length){pieces.splice(i,1);continue;}
        part.lo=0;part.hi=1;part.cuts={};
        part.x=part.speed>0?-length/2-pad:w+length/2+pad;
        part.y=random(.04,.96)*h;
        part.phase=random(0,pi*2);
        part.rise=random(-5,5);
        continue;
      }

      const points=[];
      if(part.x+(lo-.5)*length>w+width||part.x+(hi-.5)*length< -width)continue;
      const count=Math.max(12,Math.ceil((hi-lo)*length/9));
      for(let n=0;n<=count;n++){
        const u=n/count,t=lo+u*(hi-lo);
        const bend=t*6.8+phase+time*.48;
        const curl=t*11.3-time*.36+phase;
        const y=part.y+(t-.5)*slope+wave*(Math.sin(bend)+.34*Math.sin(curl));
        const x=part.x+(t-.5)*length;
        const angle=Math.atan2(slope+wave*(6.8*Math.cos(bend)+3.842*Math.cos(curl)),length);
        const spread=width*Math.sin(pi*u)**.79*(.16+.84*Math.abs(Math.sin(t*5.3+phase-time*.35)));
        points.push({x,y,t,u,spread,angle,nx:-Math.sin(angle)*spread,ny:Math.cos(angle)*spread});
      }
      const hit=cutSilk(part,points,stroke,time);
      drawSilk(ctx,points,part.light,part.cuts,time);
      if(hit && pieces.length<12 && hi-lo>.18){
        part.cuts={};
        // Keep both portions alive. A short impulse separates the new ends,
        // then they drift away at different speeds and leave the frame.
        const dx=135*Math.cos(hit.angle),dy=135*Math.sin(hit.angle);
        part.until=time+1.35;
        pieces.push({...part,cuts:{},lo:hit.t,dx,dy:dy+42,speed:Math.abs(part.speed)+9,rise:part.rise+4});
        Object.assign(part,{hi:hit.t,dx:-dx,dy:-dy-42,speed:-Math.abs(part.speed)-9,rise:part.rise-4});
      }
    }
    lastMouse=mouse;
  };
}

export function projectBackground(site){
  const canvas=document.createElement('canvas');
  const frameLayer=document.createElement('div');
  frameLayer.className='project-atmosphere';
  canvas.className='project-background';
  canvas.setAttribute('aria-hidden','true');
  frameLayer.append(canvas);
  site.prepend(frameLayer);
  const ctx=canvas.getContext('2d');
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  let current,draw,frame,last=0,time=0,mouse,w,h;
  function tick(now){
    frame=0;
    if(!draw||document.hidden)return;
    // Let the compositor blend a single frame during navigation. Resume immediately
    // if a mouse stroke arrives, without spending the transition repainting the silk.
    const blending=last && time===0 && !mouse && now-last<310;
    if(!blending && (!last||now-last>=15.75)){
      const dt=last?Math.min(time===0 ? .016 : .08,(now-last)/1000):0;
      last=now;
      time+=dt;
      ctx.clearRect(0,0,w,h);
      draw(time,dt,mouse);
    }
    if(!reduce.matches)frame=requestAnimationFrame(tick);
  }
  function setup(){
    cancelAnimationFrame(frame);
    draw=mouse=null;
    const make=current==='instagram'?ribbons:current==='calculator'?equations:null;
    canvas.hidden=!make;
    if(!make||!ctx){
      canvas.width=canvas.height=1;
      return;
    }
    w=site.clientWidth;h=site.clientHeight;
    if(!w||!h)return;
    const maxPixels=current==='instagram'?560000:2000000;
    const ratio=Math.min(devicePixelRatio||1,current==='instagram' ? .54 : 1.6,Math.sqrt(maxPixels/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    last=time=0;
    draw=make(ctx,w,h);
    tick(performance.now());
    if(!reduce.matches)frameLayer.animate([{opacity:0},{opacity:1}],{duration:440,easing:'ease-out'});
  }
  new ResizeObserver(()=>{if(draw&&(site.clientWidth!==w||site.clientHeight!==h))setup();}).observe(site);
  reduce.addEventListener('change',setup);
  document.addEventListener('visibilitychange',()=>{
    if(!draw)return;
    cancelAnimationFrame(frame);
    last=0;mouse=null;
    if(!document.hidden)tick(performance.now());
  });
  return {
    show(id){if(current!==id){current=id;setup();}},
    point(x,y,time){mouse={x,y,time};},
    leave(){mouse=null;}
  };
}
