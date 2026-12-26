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
  return {hit, visit(id,page,enabled) {
    const key=enabled && id!=='home' ? id : null;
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
  site.append(layer);
  let idle, frame;
  const allow=matchMedia('(hover:hover) and (prefers-reduced-motion:no-preference)');
  function reset(){
    cancelAnimationFrame(frame);
    site.removeAttribute('data-tracking');
    site.style.removeProperty('--px');
    site.style.removeProperty('--py');
  }
  site.addEventListener('pointermove',event=>{
    if (!site.dataset.project || !allow.matches || event.pointerType==='touch') return;
    cancelAnimationFrame(frame);
    frame=requestAnimationFrame(()=>{
      const area=site.getBoundingClientRect();
      const x=event.clientX-area.left,y=event.clientY-area.top;
      site.style.setProperty('--px',x/area.width-.5);
      site.style.setProperty('--py',y/area.height-.5);
      layer.style.setProperty('--lx',x+'px');
      layer.style.setProperty('--ly',y+'px');
      site.setAttribute('data-tracking','');
    });
    clearTimeout(idle);
    idle=setTimeout(reset,1650);
  },{passive:true});
  site.addEventListener('pointerleave',reset);
}

export function cinematic(node,enter,enabled) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const opts={duration:enter?290:155,easing:'ease-out'};
  if (!enabled || !enter) return node.animate([{opacity:enter?0:1},{opacity:enter?1:0}],{...opts,fill:enter?'none':'forwards'});
  const spring={duration:470,easing:'cubic-bezier(.19,.85,.25,1)',fill:'backwards'};
  const copy=node.querySelector('.project-copy');
  if (!copy) return node.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],spring);
  [...copy.children].forEach((child,i)=>child.animate([{opacity:0,translate:'0 12px'},{opacity:1,translate:'0 0'}],
    {...spring,delay:[0,0,70,120,135][i]??140}));
  const art=copy.nextElementSibling;
  if(art)art.animate([{opacity:0,scale:'.96'},{opacity:1,scale:'1'}],{...spring,duration:560});
}
