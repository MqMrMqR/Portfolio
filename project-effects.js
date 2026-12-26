import { projectBackground } from './project-background.js?v=b72ab3b61249';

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

export function pointerEffects(site) {
  const layer=document.createElement('div');
  layer.className='project-light';
  layer.setAttribute('aria-hidden','true');
  const background=projectBackground(site);
  site.append(layer);
  let idle, frame;
  const allow=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
  function reset(){
    cancelAnimationFrame(frame);
    background.leave();
    site.removeAttribute('data-tracking');
    site.querySelector('.phone-pair,.key-visual')?.style.removeProperty('--px');
    site.querySelector('.phone-pair,.key-visual')?.style.removeProperty('--py');
  }
  site.addEventListener('pointermove',event=>{
    if (!site.dataset.project || !allow.matches || event.pointerType==='touch') return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const area=site.getBoundingClientRect();
      const x=event.clientX-area.left,y=event.clientY-area.top;
      background.point(x,y,event.timeStamp);
      const art=site.querySelector('.phone-pair,.key-visual');
      art?.style.setProperty('--px',x/area.width-.5);
      art?.style.setProperty('--py',y/area.height-.5);
      layer.style.setProperty('--lx',x+'px');
      layer.style.setProperty('--ly',y+'px');
      if(!site.hasAttribute('data-tracking'))site.setAttribute('data-tracking','');
    });
    clearTimeout(idle);
    idle=setTimeout(reset,1650);
  },{passive:true});
  site.addEventListener('pointerleave',reset);
  allow.addEventListener('change',reset);
  return id=>{
    reset();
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
