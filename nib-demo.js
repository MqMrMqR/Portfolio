// A local, in-memory sketchpad. Coordinates are relative to the board so
// changing the viewport or revisiting the slide doesn't clear a drawing.
const brushes={
  Solid:['#ffda68','Draw a clean, continuous line.'],
  Fade:['#93bcff','Leave a mark that dissolves after a few seconds.'],
  Liquid:['#ff7366','Watch wet paint drip down the board.'],
  Neon:['#da99ff','Light up a line with a glowing edge.'],
  Prism:['#76edc6','Draw a ribbon that changes color as you go.'],
  Chalk:['#fff8e5','Sketch with a soft, grainy edge.'],
  Pulse:['#69e0bd','Keep a stroke gently pulsing on the board.'],
  Laser:['#ff7060','Trace a point of light with a fading tail.']
};
const colors={Gold:'#ffd35c',Coral:'#ff7166',Mint:'#60edbd',Sky:'#68bbff',Lilac:'#d597ff',Rose:'#ff94be',Cream:'#fff9eb',Ink:'#151e25'};
const tools={
  Undo:'M4 10h10a6 6 0 0 1 0 12h-4M9 5l-5 5 5 5',
  Redo:'M20 10H10a6 6 0 0 0 0 12h4m1-17 5 5-5 5',
  Eraser:'M10 20H7l-5-5L14 3l7 7-10 10H10Zm-3-10 7 7m-4 3h12',
  Clear:'M3 6h18M9 6V3h6v3M5 6l1.6 15h10.8L19 6m-9 4v7m4-7v7',
  Pen:'M4 16 16 4l4 4L8 20l-5 1 1-5Zm9-9 4 4'
};
const icon=tool=>'<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.9"><path d="'+tools[tool]+'"/></svg>';
const welcome=`<svg class="nib-welcome" aria-hidden="true" viewBox="0 0 360 174" fill="none" stroke-linecap="round" stroke-linejoin="round">
  <g transform="rotate(-7 180 87)" stroke-width="6">
    <path stroke="#ffdc72" pathLength="1" d="M47 98C80 86 117 5 92 27Q71 45 55 114C74 80 99 59 87 96Q77 124 118 93C151 61 111 63 110 96S177 91 183 31C187 -7 128 93 152 111C176 128 228 21 213 22C194 24 157 143 214 102L229 88C206 140 273 105 244 79C222 62 233 109 271 87M286 97L306 38M279 117L279 118"/>
    <path stroke="#ff8174" stroke-width="4.5" pathLength="1" d="M83 135Q175 119 266 135Q175 130 132 143"/>
    <path stroke="#73e6bc" stroke-width="4" d="M36 45l10 11M53 32l3 14M31 66l10 2M302 133q15 0 18-18q-1 17 13 18q-16 1-18 16q1-14-13-16"/>
  </g></svg>`;

function paint(ctx,s,w,h,now,still){
  const points=s.points;
  const age=now-s.time;
  const effect=s.brush;
  const laser=effect==='Laser',fade=effect==='Fade';
  if((laser && age>940)||(fade && age>4000))return false;
  const size=s.size;
  ctx.save();
  ctx.lineCap='round';
  ctx.lineJoin='round';
  ctx.lineWidth=size;
  ctx.fillStyle=ctx.strokeStyle=s.color;
  if(effect==='Eraser')ctx.globalCompositeOperation='destination-out';
  if(fade)ctx.globalAlpha=Math.min(1,(4000-age)/1500);
  if(effect==='Pulse'&&!still)ctx.globalAlpha=.68+.31*Math.cos(age/350);
  if(effect==='Neon'||laser){
    ctx.shadowColor=s.color;
    ctx.shadowBlur=size*1.65;
  }
  const xy=p=>[p.x*w,p.y*h];
  const [x,y]=xy(points[0]);
  const dot=(a,b,r)=>{
    ctx.beginPath();ctx.arc(a,b,r,0,Math.PI*2);ctx.fill();
  };
  if(effect==='Prism'||laser||effect==='Chalk'){
    let length=0,seed=313;
    const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    let ax=x,ay=y;
    for(const p of points){
      if(laser && now-p.t>940){[ax,ay]=xy(p);continue;}
      const [bx,by]=xy(p);
      const d=Math.hypot(bx-ax,by-ay);
      if(effect==='Chalk'){
        ctx.globalAlpha=.58;
        const grains=Math.ceil(Math.max(d,1)*3.8);
        for(let j=0;j<grains;j++){
          const u=random();
          dot(ax+(bx-ax)*u+(random()-.5)*size,ay+(by-ay)*u+(random()-.5)*size,size*(.04+random()*.14));
        }
      }else{
        if(laser)ctx.globalAlpha=Math.max(0,1-(now-p.t)/940);
        else ctx.strokeStyle='hsl('+((length*1.4+355)%360)+' 97% 72%)';
        ctx.beginPath();ctx.moveTo(ax,ay);ctx.lineTo(bx+.001,by);ctx.stroke();
      }
      length+=d;ax=bx;ay=by;
    }
    if(laser){ctx.fillStyle='white';dot(ax,ay,size*.66);}
  }else{
    ctx.beginPath();
    ctx.moveTo(x,y);
    for(let i=1;i<points.length-1;i++){
      const a=points[i],b=points[i+1];
      ctx.quadraticCurveTo(a.x*w,a.y*h,(a.x+b.x)*w*.5,(a.y+b.y)*h*.5);
    }
    if(points.length===1)ctx.lineTo(x+.001,y);
    else ctx.lineTo(...xy(points.at(-1)));
    ctx.stroke();
    if(effect==='Neon'){
      ctx.lineWidth=Math.max(1,size*.38);ctx.strokeStyle='#fff';ctx.stroke();
    }
    if(effect==='Liquid'){
      let length=0,drop=0;
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        length+=Math.hypot((b.x-a.x)*w,(b.y-a.y)*h);
        if(length<24+13*Math.cos(drop*4))continue;
        const depth=(still?1:Math.min(1,(now-b.t)/1500))*(18+size*3.4+15*Math.sin(++drop*5));
        const [px,py]=xy(b);
        ctx.lineWidth=size*.58;
        ctx.beginPath();ctx.moveTo(px,py);ctx.lineTo(px,py+depth);ctx.stroke();
        dot(px,py+depth,size*.6);length=0;
      }
    }
  }
  ctx.restore();
  return laser || fade || (!still && (effect==='Pulse'||(effect==='Liquid'&&age<1500)));
}

function choice(parent,label,run){
  const b=document.createElement('button');
  b.type='button';b.title=label;
  b.setAttribute('aria-label',label);
  b.onclick=run;parent.append(b);
  return b;
}

function preview(button,name,color){
  const sample=document.createElement('canvas');
  sample.width=176;sample.height=48;
  const points=Array.from({length:81},(_,i)=>({x:(i+4)/88,y:.43+.19*Math.cos(i/6.6)-.09*Math.sin(i/15),t:0}));
  const now=name==='Fade'?3200:0;
  if(name==='Liquid')points.splice(0,points.length,...points.map(p=>({...p,y:p.y*.65})));
  paint(sample.getContext('2d'),{brush:name,color,size:5,points,time:0},176,48,now,true);
  button.append(sample,name);
}

export function nibDemo(hero,schedule){
  hero.classList.add('nib-lab');
  const $=s=>hero.querySelector(s);
  $('.project-label').innerHTML='<i>'+icon('Pen')+'</i> Vellayer / Ink studio';
  $('.project-title').textContent='Nib';
  $('.project-description').textContent='Pick a brush and draw on the board. In Vellayer, you can draw right over your desktop.';
  $('.demo-controls').outerHTML=`<div class="nib-brushes" role="group" aria-label="Ink style"></div>
    <div class="nib-hint" aria-live="polite"></div>`;
  hero.insertAdjacentHTML('beforeend',`<section class="nib-studio" aria-label="Nib drawing board">
    <div class="nib-palette">
      <div class="nib-colors" role="group" aria-label="Chalk color"></div>
      <div class="nib-sizes" role="group" aria-label="Stroke width"></div>
    </div>
    <div class="nib-board" data-ink>
      <canvas data-drag aria-label="Draw with your mouse, pen or finger"></canvas>${welcome}
    </div>
    <div class="nib-bottom"><div class="nib-tools"></div><div class="nib-current"></div></div>
  </section>`);
  const canvas=$('.nib-board canvas'),ctx=canvas.getContext('2d');
  const reduced=matchMedia('(prefers-reduced-motion:reduce)');
  const marks=[],redo=[];
  // Cache settled strokes below the first moving one. Replaying the rest in
  // order keeps erasing, fading and overlapping ink consistent.
  const settled=document.createElement('canvas'),layer=settled.getContext('2d');
  let cached=-1,base;
  function dynamic(mark,now){
    const age=now-mark.time;
    return (mark.brush==='Laser'&&age<940) || (mark.brush==='Fade'&&age<4000) ||
      (!reduced.matches && (mark.brush==='Pulse'||(mark.brush==='Liquid'&&age<1500)));
  }
  function drawLayer(target,mark,now){
    if(mark.clear)target.clearRect(0,0,w,h);
    else paint(target,mark,w,h,now,reduced.matches);
  }
  let brush='Liquid',color=colors.Coral,size=6,eraser=false;
  let active=false,pointer=null,frame=0,stroke,box,w,h;
  const swatches=$('.nib-colors'),sizes=$('.nib-sizes'),pens=$('.nib-brushes');
  function select(group,value){
    for(const b of group.children)b.setAttribute('aria-pressed',String(b.value===value));
  }
  function hasInk(){
    return !!stroke || (marks.length ? !marks.at(-1).clear : !!base);
  }
  function sync(){
    select(swatches,color);
    select(sizes,String(size));
    select(pens,eraser?'':brush);
    erase.setAttribute('aria-pressed',String(eraser));
    undo.disabled=!marks.length;
    again.disabled=!redo.length;
    clear.disabled=!hasInk();
    $('.nib-hint').textContent=eraser?'Drag over the marks you want to erase.':brushes[brush][1];
    $('.nib-current').textContent=(eraser?'Eraser':brush)+' · '+(eraser?size*3:size)+' px';
    $('.nib-board').classList.toggle('erasing',eraser);
    $('.nib-board').classList.toggle('started',!!marks.length || !!redo.length || !!stroke);
    schedule();
  }
  function render(){
    frame=0;
    if(!active||!w||!h||document.hidden)return;
    ctx.clearRect(0,0,w,h);
    const now=performance.now();
    let animate=false;
    if(cached<0){
      layer.clearRect(0,0,w,h);
      cached=marks.findLastIndex(m=>m.clear)+1;
      if(!cached&&base)layer.drawImage(base,0,0,w,h);
    }
    while(cached<marks.length&&!dynamic(marks[cached],now)){
      drawLayer(layer,marks[cached++],now);
    }
    ctx.drawImage(settled,0,0,w,h);
    for(let i=cached;i<marks.length;i++){
      animate=paint(ctx,marks[i],w,h,now,reduced.matches)||animate;
    }
    if(stroke)animate=paint(ctx,stroke,w,h,now,reduced.matches)||animate;
    if(animate)request();
  }
  function request(){
    if(active&&!frame)frame=requestAnimationFrame(render);
  }
  function resize(){
    if(!active)return;
    if(stroke)finish();
    w=canvas.clientWidth;h=canvas.clientHeight;
    if(!w||!h)return;
    const scale=Math.min(devicePixelRatio||1,2);
    canvas.width=Math.round(w*scale);canvas.height=Math.round(h*scale);
    settled.width=canvas.width;settled.height=canvas.height;
    for(const target of [ctx,layer])target.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
    cached=-1;
    request();
  }
  function commit(mark){
    marks.push(mark);
    if(mark.clear)cached=-1;
    // Keep a bounded undo stack without dropping old lines from the board.
    if(marks.length>150){
      const oldest=marks.shift();
      if(oldest.clear)base=null;
      else {
        if(!base){
          base=document.createElement('canvas');
          base.width=canvas.width;base.height=canvas.height;
        }
        const target=base.getContext('2d');
        target.setTransform(base.width/w,0,0,base.height/h,0,0);
        paint(target,oldest,w,h,performance.now(),true);
      }
      cached=-1;
    }
    redo.length=0;
  }
  function action(name){
    if(stroke)return;
    if(name==='Undo'||name==='Redo')cached=-1;
    if(name==='Undo'&&marks.length)redo.push(marks.pop());
    if(name==='Redo'&&redo.length)marks.push(redo.pop());
    if(name==='Clear'&&hasInk())commit({clear:true});
    if(name==='Eraser')eraser=!eraser;
    if(name==='Pen')eraser=false;
    sync();request();
  }
  for(const [name,[sample]] of Object.entries(brushes)){
    const button=choice(pens,name,()=>{
      brush=name;eraser=false;sync();
    });
    button.value=name;preview(button,name,sample);
  }
  for(const [name,ink] of Object.entries(colors)){
    const button=choice(swatches,name,()=>{color=ink;eraser=false;sync();});
    button.style.setProperty('--swatch',ink);
    button.value=ink;
  }
  for(const n of [2,4,6,10,16]){
    const button=choice(sizes,n+' px',()=>{size=n;sync();});
    button.style.setProperty('--width',n+'px');button.value=n;
  }
  const [undo,again,erase,clear]=['Undo','Redo','Eraser','Clear'].map(name=>{
    const button=choice($('.nib-tools'),name,()=>action(name));
    button.innerHTML=icon(name)+(name==='Clear'?'Clear':'');
    return button;
  });
  function sample(e){
    const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
    const prev=stroke.points.at(-1);
    if(prev&&Math.hypot((x-prev.x)*w,(y-prev.y)*h)<1.3)return;
    if(stroke.points.length>=5000){
      // Keep long gestures responsive by thinning the path before continuing.
      stroke.points=stroke.points.filter((_,i)=>!(i%2));
    }
    stroke.time=performance.now();
    stroke.points.push({x,y,t:stroke.time});
  }
  canvas.onpointerdown=e=>{
    if(!active||pointer!==null||e.button!==0||!w||!h)return;
    e.preventDefault();
    box=canvas.getBoundingClientRect();
    pointer=e.pointerId;canvas.setPointerCapture(pointer);
    stroke={brush:eraser?'Eraser':brush,color,size:eraser?size*3:size,points:[]};
    sample(e);sync();request();
  };
  canvas.onpointermove=e=>{
    if(e.pointerId!==pointer)return;
    for(const pt of e.getCoalescedEvents?.()||[])sample(pt);
    sample(e);request();
  };
  function finish(event){
    if(!stroke||(event && event.pointerId!==pointer))return;
    if(event?.type==='pointerup')sample(event);
    commit(stroke);pointer=stroke=null;
    sync();request();
  }
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=finish;
  function key(e){
    if(!active || e.defaultPrevented || e.altKey || document.querySelector('dialog[open]') ||
      e.target.closest('input,textarea,select,[contenteditable]'))return;
    const cmd=e.ctrlKey||e.metaKey;
    const name=cmd ? {KeyZ:e.shiftKey?'Redo':'Undo',KeyY:'Redo',KeyE:'Clear'}[e.code]
      : {KeyE:'Eraser',KeyP:'Pen',KeyB:'Pen'}[e.code];
    if(name){e.preventDefault();action(name);}
  }
  const observer=new ResizeObserver(()=>{
    if(w!==canvas.clientWidth||h!==canvas.clientHeight)resize();
  });
  function suspend(){
    active=false;finish();
    observer.disconnect();cancelAnimationFrame(frame);frame=0;
    document.removeEventListener('keydown',key);
    document.removeEventListener('visibilitychange',request);
  }
  return {
    busy:()=>pointer!==null,hasInk,
    resume(){
      active=true;sync();resize();observer.observe(canvas);
      document.addEventListener('keydown',key);
      document.addEventListener('visibilitychange',request);
    },
    suspend,dispose:suspend
  };
}
