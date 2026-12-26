import { projectBackground } from './project-background.js?v=f6201ddaeb35';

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

// Preserve native word wrapping, text selection and the project's second-line gradient.
// Leave joined scripts and combining marks shaped by the browser as one run.
function waveLetters(title){
  const first=title.firstChild;
  if(first?.nodeType!==Node.TEXT_NODE||!/^[ -~]+$/.test(first.data))return [];
  const letters=[];
  const fragment=document.createDocumentFragment();
  for(const char of first.data){
    if(char===' '){fragment.append(' ');continue;}
    const letter=document.createElement('b');
    letter.className='wave-letter';
    letter.textContent=char;
    fragment.append(letter);
    letters.push(letter);
  }
  title.setAttribute('aria-label',title.textContent);
  first.replaceWith(fragment);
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
  let idle, frame;
  const allow=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
  function reset(){
    cancelAnimationFrame(frame);
    frame=0;
    samples.length=0;
    background.leave();
    site.removeAttribute('data-tracking');
    site.querySelector('.phone-pair,.key-visual')?.style.removeProperty('--px');
    site.querySelector('.phone-pair,.key-visual')?.style.removeProperty('--py');
  }
  site.addEventListener('pointermove',event=>{
    if (!site.dataset.project || !allow.matches || event.pointerType==='touch') return;
    samples.push(event);
    if(samples.length>32)samples.shift();
    clearTimeout(idle);
    idle=setTimeout(reset,1650);
    if(frame)return;
    frame=requestAnimationFrame(()=>{
      frame=0;
      const latest=samples.at(-1);
      const area=site.getBoundingClientRect();
      const x=latest.clientX-area.left,y=latest.clientY-area.top;
      for(const e of samples)background.point(e.clientX-area.left,e.clientY-area.top,e.timeStamp);
      samples.length=0;
      const art=site.querySelector('.phone-pair,.key-visual');
      art?.style.setProperty('--px',x/area.width-.5);
      art?.style.setProperty('--py',y/area.height-.5);
      layer.style.setProperty('--lx',x+'px');
      layer.style.setProperty('--ly',y+'px');
      if(!site.hasAttribute('data-tracking'))site.setAttribute('data-tracking','');
    });
  },{passive:true});
  site.addEventListener('pointerleave',reset);
  allow.addEventListener('change',reset);
  return id=>{
    reset();
    clearTitle();
    background.show(id);
  };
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
