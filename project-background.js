const random=(a,b)=>a+(b-a)*Math.random();
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
const pi=Math.PI;
const formulae=['∫ x² dx','f′(x)','π ≈ 3.14159','Σ aₙ','x² − 1','eⁱˣ','√(a² + b²)','sin θ','Δx → 0','y = mx + b','∞','cos² θ','aₙ₊₁','ln x'];

function equations(ctx,w,h){
  const items=formulae.slice(0,clamp(Math.round(w/115),7,14)).map((text,i,list)=>{
    const size=clamp(Math.min(w,h)*random(.032,.062),18,59);
    return {text,size,x:(i+.5)*w/list.length,y:(.085+i*.382)%1*h,
      angle:random(-.36,.22),phase:random(0,2*pi),vx:random(-14,14),vy:random(-20,-10),dx:0,dy:0};
  });
  ctx.textAlign='center';
  ctx.textBaseline='middle';
  return (time,dt,mouse)=>{
    for(const item of items){
      const {size,phase}=item;
      const reach=size*2.3;
      if(mouse){
        const x=item.x-mouse.x,y=item.y-mouse.y;
        const dist=Math.hypot(x,y)||1,radius=reach+55;
        const impulse=clamp(1-dist/radius,0,1)*dt*1800;
        item.dx=clamp(item.dx+x/dist*impulse,-320,320);
        item.dy=clamp(item.dy+y/dist*impulse,-320,320);
      }
      item.x+=dt*(item.vx+item.dx+Math.sin(time*.6+phase)*10);
      item.y+=dt*(item.vy+item.dy+Math.cos(time*.52+phase)*6);
      item.dx*=Math.exp(-2.25*dt);
      item.dy*=Math.exp(-2.25*dt);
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
      ctx.rotate(item.angle+.12*Math.sin(phase+time*.48)+item.dx*.0014);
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
  ...Array.from({length:9},(_,n)=>[-.94+n*.018,-.58+n*.067,'#800fc7','#fc0b99','#ff2046',.085]),
  ...Array.from({length:13},(_,n)=>[-.34+n*.096,.99,'#c000c5','#ff004c','#ff6617',.135]),
  ...Array.from({length:8},(_,n)=>[.46+n*.073,1,'#fe26ac','#ff5192','#ffbd52',.12]),
  [.965,1,'#ffbcff','#ffd2cd','#ffde85',.92]
];
function drawSilk(ctx,points,alpha){
  const a=points[0],b=points.at(-1);
  function edge(p,k){ctx.lineTo(p.x+p.nx*k,p.y+p.ny*k);}
  for(const [l,r,violet,pink,gold,opacity] of bands){
    const gradient=ctx.createLinearGradient(a.x,a.y,b.x,b.y);
    gradient.addColorStop(0,violet);
    gradient.addColorStop(.48,pink);
    gradient.addColorStop(.82,gold);
    gradient.addColorStop(1,pink);
    ctx.globalAlpha=opacity*alpha;
    ctx.fillStyle=gradient;
    ctx.beginPath();
    for(const p of points)edge(p,l);
    for(let i=points.length-1;i>=0;i--)edge(points[i],r);
    ctx.closePath();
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
    speed:(i%2?1:-1)*clamp(w/75,10,31),rise:random(-8,6),lo:0,hi:1,dx:0,dy:0,until:0
  }));
  let lastMouse,nextArrival=8;
  function distanceToStroke(p,mouse){
    const start=lastMouse||mouse;
    const dx=mouse.x-start.x,dy=mouse.y-start.y;
    const t=clamp(((p.x-start.x)*dx+(p.y-start.y)*dy)/(dx*dx+dy*dy||1),0,1);
    return Math.hypot(p.x-start.x-dx*t,p.y-start.y-dy*t);
  }
  return (time,dt,mouse)=>{
    const moving=mouse&&lastMouse!==mouse;
    if(time>=nextArrival && pieces.length<9){
      const seed=pieces[Math.floor(random(0,pieces.length))];
      const dir=Math.random()<.5?1:-1;
      pieces.push({...seed,x:dir>0?-seed.length/2:w+seed.length/2,y:random(.1,.9)*h,
        lo:0,hi:1,phase:random(0,2*pi),until:0,dx:0,dy:0,speed:dir*random(16,30),rise:random(-5,5)});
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
        part.lo=0;part.hi=1;
        part.x=part.speed>0?-length/2-pad:w+length/2+pad;
        part.y=random(.04,.96)*h;
        part.phase=random(0,pi*2);
        part.rise=random(-5,5);
        continue;
      }

      const points=[];
      if(part.x+(lo-.5)*length>w+width||part.x+(hi-.5)*length< -width)continue;
      const count=Math.max(12,Math.ceil((hi-lo)*length/14));
      let hit,nearest=Infinity;
      for(let n=0;n<=count;n++){
        const u=n/count,t=lo+u*(hi-lo);
        const bend=t*6.8+phase+time*.48;
        const curl=t*11.3-time*.36+phase;
        const y=part.y+(t-.5)*slope+wave*(Math.sin(bend)+.34*Math.sin(curl));
        const x=part.x+(t-.5)*length;
        const angle=Math.atan2(slope+wave*(6.8*Math.cos(bend)+3.842*Math.cos(curl)),length);
        const spread=width*Math.sin(pi*u)**.79*(.16+.84*Math.abs(Math.sin(t*5.3+phase-time*.35)));
        const p={x,y,nx:-Math.sin(angle)*spread,ny:Math.cos(angle)*spread};
        points.push(p);
        if(moving&&time>part.until&&pieces.length<13&&u>.075&&u<.925&&hi-lo>.14){
          const d=distanceToStroke(p,mouse);
          if(d<spread+6&&d<nearest){nearest=d;hit={t,angle};}
        }
      }
      drawSilk(ctx,points,part.light);
      if(hit){
        // Keep both portions alive. A short impulse separates the new ends,
        // then they drift away at different speeds and leave the frame.
        const dx=135*Math.cos(hit.angle),dy=135*Math.sin(hit.angle);
        part.until=time+1.35;
        pieces.push({...part,lo:hit.t,dx,dy:dy+42,speed:Math.abs(part.speed)+9,rise:part.rise+4});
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
    if(!last||now-last>=1000/36){
      const dt=last?Math.min(.08,(now-last)/1000):0;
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
    const ratio=Math.min(devicePixelRatio||1,1.6,Math.sqrt(3600000/(w*h)));
    canvas.width=Math.round(w*ratio);canvas.height=Math.round(h*ratio);
    ctx.setTransform(ratio,0,0,ratio,0,0);
    last=time=0;
    draw=make(ctx,w,h);
    tick(performance.now());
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
    point(x,y){mouse={x,y};},
    leave(){mouse=null;}
  };
}
