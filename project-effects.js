import { projectBackground } from './project-background.js?v=5b935ffc7956';

export function engagement() {
  let active, start, elapsed=0, seenDemo=false;
  function hit(action, seconds=0) {
    if (!active || location.hostname!=='mqmr.bio') return;
    fetch('/api/device-session/project',{method:'POST',credentials:'same-origin',keepalive:true,
      referrerPolicy:'same-origin',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({id:active,action,seconds})}).catch(()=>{});
  }
  function pause() {
    if (start!=null) elapsed+=performance.now()-start;
    start=null;
  }
  function end() {
    pause();
    if (elapsed>0) hit('time',Math.min(3600,Math.round(elapsed/1000)));
    elapsed=0;
    active=null;
  }
  function resume() {
    if (!document.hidden && active && start==null) start=performance.now();
  }
  document.addEventListener('visibilitychange',()=>document.hidden?pause():resume());
  window.addEventListener('pagehide',end);
  return {hit, visit(id,page) {
    const key=id!=='home' ? id : null;
    if (active!==key) {
      end();
      active=key;
      seenDemo=false;
      resume();
      hit('view');
    }
    if (page && !seenDemo) { hit('demo');seenDemo=true; }
  }};
}

const introFrames={
  fade:[{opacity:0},{opacity:1}],
  rise:[{opacity:0,translate:'0 .22em'},{opacity:1,translate:'0 0'}],
  focus:[{opacity:0,filter:'blur(8px)'},{opacity:1,filter:'blur(0px)'}],
  reveal:[{clipPath:'inset(-25% 110% -25% -10%)'},{clipPath:'inset(-25% -10% -25% -10%)'}],
  settle:[{opacity:0,scale:.89},{opacity:1,scale:1.018,offset:.73},{opacity:1,scale:1}]
};
const entrances=new WeakMap();

export function titleIntro(title,intro='auto',motion){
  if(!title)return;
  entrances.get(title)?.forEach(animation=>animation.cancel());
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  if(intro==='auto')intro=({wave:'wave',rise:'rise',focus:'focus',fade:'fade',settle:'settle',
    float:'rise',tilt:'settle',drift:'rise',sheen:'reveal'})[motion]||'none';
  title.classList.toggle('intro-wave',intro==='wave');
  if(intro==='typing'||intro==='none')return;
  const effects=[];
  entrances.set(title,effects);
  if(intro==='wave'){
    const letters=title.matches('.profile-title')?title.querySelectorAll('.title-character'):waveLetters(title);
    if(letters.length){
      const gap=Math.min(54,920/letters.length);
      letters.forEach((el,i)=>{
        effects.push(el.animate([
          {opacity:0,translate:'0 .24em',offset:0},
          {opacity:1,translate:'0 -.135em',offset:.45},
          {opacity:1,translate:'0 .028em',offset:.79},
          {opacity:1,translate:'0 0'}
        ],{duration:490,delay:70+i*gap,easing:'ease-in-out',fill:'backwards'}));
      });
      return;
    }
    intro='reveal';
  }
  if(Object.hasOwn(introFrames,intro))effects.push(title.animate(introFrames[intro],
    {duration:660,easing:'cubic-bezier(.19,.72,.25,1)',fill:'backwards'}));
}

// Preserve native word wrapping, text selection and the project's second-line gradient.
// Leave joined scripts and combining marks shaped by the browser as one run.
function waveLetters(title){
  const existing=title.querySelectorAll('.wave-letter');
  if(existing.length)return Array.from(existing);
  if(!/^[ -~]+$/.test(title.textContent))return [];
  const letters=[];
  title.setAttribute('aria-label',title.textContent);
  for(const parent of [title,title.querySelector('span')]){
    const first=parent?.firstChild;
    if(first?.nodeType!==Node.TEXT_NODE)continue;
    const fragment=document.createDocumentFragment();
    for(const [i,char] of Array.from(first.data).entries()){
      if(char===' '){fragment.append(' ');continue;}
      const letter=document.createElement('b');
      letter.className='wave-letter';
      letter.textContent=char;
      if(parent!==title){
        letter.style.setProperty('--slot',i/first.data.length);
        letter.style.setProperty('--count',first.data.length);
      }
      fragment.append(letter);
      letters.push(letter);
    }
    first.replaceWith(fragment);
  }
  return letters;
}

function moveWave(letters,title,x,y){
  const em=parseFloat(getComputedStyle(title).fontSize);
  const weights=letters.map(letter=>{
    // Measure from the resting baseline, not from the moving glyph.
    const top=letter.offsetTop-(parseFloat(getComputedStyle(letter).top)||0);
    const distance=Math.hypot(x-letter.offsetLeft-letter.offsetWidth*.5,
      y-top-letter.offsetHeight*.5)/em;
    return Math.max(0,1-distance/1.24)**2;
  });
  letters.forEach((letter,i)=>{
    const value=weights[i].toFixed(2);
    if(value!==letter.style.getPropertyValue('--crest'))letter.style.setProperty('--crest',value);
  });
}

// Use the same pointer coordinates for the editor preview and the public carousel.
export function bindTitleMotion(surface){
  const reduce=matchMedia('(prefers-reduced-motion:reduce)');
  let frame,point,owner,letters;
  function clear(){
    if(!owner)return;
    letters?.forEach(letter=>letter.style.removeProperty('--crest'));
    letters=null;
    for(const key of ['--tx','--ty','--spot-x','--spot-y'])owner.style.removeProperty(key);
    owner=null;
  }
  function reset(){
    cancelAnimationFrame(frame);
    frame=0;
    clear();
  }
  function update(){
    frame=0;
    const slide=surface.dataset.project
      ? surface.querySelector('.project-hero:not(.slide-exit):not([hidden]):not(.slide-exit *):not([hidden] *)')
      : surface.querySelector('#profile-slide,#edit-title-preview');
    const motion=slide?.dataset.titleMotion;
    if(!['float','tilt','sheen','focus','wave'].includes(motion))return clear();
    const target=slide.querySelector('.project-copy:not([hidden])')||slide.querySelector('.profile-title')||slide;
    if(target!==owner){clear();owner=target;}
    const area=surface.getBoundingClientRect();
    const title=target.querySelector('.project-title')||target;
    if(motion==='wave'&&!letters){
      letters=Array.from(title.querySelectorAll('.wave-letter'));
      if(!letters.length)letters=waveLetters(title);
    }
    if(motion==='wave'||motion==='sheen'||motion==='focus'){
      const box=title.getBoundingClientRect();
      if(!box.width || !box.height)return clear();
      const sx=point.clientX-box.left,sy=point.clientY-box.top;
      if(letters?.length)moveWave(letters,title,sx,sy);
      target.style.setProperty('--spot-x',sx+'px');
      target.style.setProperty('--spot-y',sy+'px');
    }
    const x=(point.clientX-area.left)/area.width-.5;
    const y=(point.clientY-area.top)/area.height-.5;
    target.style.setProperty('--tx',x.toFixed(4));
    target.style.setProperty('--ty',y.toFixed(4));
  }
  function move(event){
    if(reduce.matches)return;
    point=event;
    if(!frame)frame=requestAnimationFrame(update);
  }
  surface.addEventListener('pointermove',move,{passive:true});
  surface.addEventListener('pointerdown',move,{passive:true});
  surface.addEventListener('pointerleave',reset);
  surface.addEventListener('pointercancel',reset);
  reduce.addEventListener('change',reset);
  return reset;
}

export function pointerEffects(site) {
  const clearTitle=bindTitleMotion(site);
  const samples=[];
  const layer=document.createElement('div');
  layer.className='project-light';
  layer.setAttribute('aria-hidden','true');
  const background=projectBackground(site);
  site.append(layer);
  let idle,frame,art;
  const allow=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
  function reset(){
    cancelAnimationFrame(frame);
    frame=0;
    samples.length=0;
    background.leave();
    site.removeAttribute('data-tracking');
    art?.style.removeProperty('--px');
    art?.style.removeProperty('--py');
    art?.style.removeProperty('--lift');
    art=null;
  }
  site.addEventListener('pointermove',event=>{
    if (!site.dataset.project || !allow.matches || event.pointerType==='touch') return;
    samples.push(event);
    if(samples.length>32)samples.shift();
    clearTimeout(idle);
    idle=setTimeout(()=>{
      background.leave();
      site.removeAttribute('data-tracking');
    },1650);
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const latest=samples.at(-1);
      const area=site.getBoundingClientRect();
      const x=latest.clientX-area.left,y=latest.clientY-area.top;
      for(const e of samples)background.point(e.clientX-area.left,e.clientY-area.top,e.timeStamp);
      samples.length=0;
      art??=site.querySelector(':is(.phone-pair,.key-visual,.vellayer-art,.calc-cover .machine):not(.slide-exit *):not([hidden] *)');
      if(art?.classList.contains('machine')){
        // Use the fixed grid cell, never the moving calculator, as the reference.
        const rect=art.parentElement.getBoundingClientRect();
        const cx=rect.left+art.offsetLeft+art.offsetWidth/2;
        const cy=rect.top+art.offsetTop+art.offsetHeight/2;
        const d=Math.hypot(latest.clientX-cx,Math.max(0,Math.abs(latest.clientY-cy)-art.offsetHeight*.32));
        const near=Math.max(0,Math.min(1,1.35-d/(art.offsetWidth*.95)));
        art.style.setProperty('--lift',(-9*near*near*(3-2*near)).toFixed(2)+'px');
      }else{
        art?.style.setProperty('--px',x/area.width-.5);
        art?.style.setProperty('--py',y/area.height-.5);
      }
      layer.style.setProperty('--lx',x+'px');
      layer.style.setProperty('--ly',y+'px');
      if(!site.hasAttribute('data-tracking'))site.setAttribute('data-tracking','');
    });
  },{passive:true});
  site.addEventListener('pointerleave',event=>{
    // Keep the last segment when a fast cut exits through the lower edge.
    if(allow.matches && site.dataset.project==='instagram'){
      const rect=site.getBoundingClientRect();
      for(const p of [...samples,event])background.point(p.clientX-rect.left,p.clientY-rect.top,p.timeStamp);
      samples.length=0;
      cancelAnimationFrame(frame);
      frame=0;
      requestAnimationFrame(()=>{if(!site.matches(':hover'))reset();});
    }else reset();
  });
  allow.addEventListener('change',reset);
  return {
    prepare:background.prepare,
    show(id){
      reset();
      clearTitle();
      background.show(id);
    }
  };
}

// Animate independent compositor properties so pointer transforms can keep
// tracking during entry. A late image starts its own reveal only once decoded.
export function presentArtwork(node){
  if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
  const parts=node.querySelectorAll('.phone-pair img,.key-visual,.vellayer-art,.machine,.screen-dock,.matte-display');
  parts.forEach((part,index)=>{
    const phone=part.matches('.phone-pair img');
    const rise=phone?(index?22:14):14;
    const img=phone?part:part.querySelector('img');
    const enter=()=>{
      if(!part.isConnected||part.closest('.slide-exit,[hidden]'))return;
      part.animate([
        {opacity:0,translate:(phone?(index?14:-14):0)+'px '+rise+'px'},
        {opacity:1}
      ],{duration:phone?650:540,delay:index*55,easing:'cubic-bezier(.19,.76,.22,1)',fill:'backwards'});
    };
    if(img && !img.complete){
      part.style.opacity='0';
      img.decode().catch(()=>{}).then(()=>{part.style.removeProperty('opacity');enter();});
    }else enter();
  });
}

export function cinematic(node,enter) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  return node.animate(enter ? [
    {opacity:0,offset:0},{opacity:.12,offset:.21},{opacity:1}
  ] : [{opacity:getComputedStyle(node).opacity},{opacity:0}], {
    duration:enter?365:180,easing:enter?'cubic-bezier(.26,.55,.28,1)':'ease-in-out',
    fill:enter?'backwards':'forwards'
  });
}
