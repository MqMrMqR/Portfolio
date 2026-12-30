import { engagement, pointerEffects, cinematic, titleIntro, presentArtwork } from './project-effects.js?v=5b935ffc7956';
import { normalizeProjects, matteOrigin, vellayerArt, projectHash, projectRoute, projectTopics } from './projects.js?v=5b935ffc7956';
import { blackoutControl } from './matte-demo.js?v=5b935ffc7956';
import { renderDemo } from './project-demos.js?v=5b935ffc7956';

const reduce = matchMedia('(prefers-reduced-motion: reduce)');
function create(tag, className, text) {
  const el = document.createElement(tag);
  if (className) el.className = className;
  if (text) el.textContent = text;
  return el;
}
function control(label, className, run) {
  const button = create('button', className);
  button.type = 'button';
  button.setAttribute('aria-label',label);
  button.onclick = run;
  return button;
}

export function cover(id, item, copyOnly=false, origin=false) {
  const vellayer=id==='matte'&&!origin;
  const hero = create('article','project-hero');
  hero.dataset.scene=vellayer?'vellayer':id;
  hero.dataset.titleMotion=item.motion;
  const copy = create('div','project-copy');
  const label = create('p','project-label',item.label);
  const icon = create('img','project-icon');
  icon.alt = '';
  icon.src = vellayer ? 'projects/vellayer-icon.png' : id === 'instagram' ? 'profiles/logos/instagram.svg' : 'projects/'+id+'.svg';
  label.prepend(icon);
  const title = create('h2','project-title');
  const split = item.title.lastIndexOf(' ');
  if (split > 0 && id !== 'matte') {
    title.append(item.title.slice(0,split)+' ',create('span','',item.title.slice(split+1)));
  } else title.textContent = item.title;
  const desc = create('p','project-description',item.description);
  const actions = create('div','project-links');
  for (const [text,url,primary] of [[item.action,item.href,true],['GitHub',item.source,false]]) {
    const link = create('a',primary ? 'project-primary' : 'project-source',text);
    link.href = url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    if (!primary) link.prepend(create('i','platform-logo logo-github'));
    actions.append(link);
  }
  copy.append(label,title,desc,actions,create('small','project-note',item.note));
  if(vellayer){
    const shortcuts=create('div','vellayer-tools');
    for(const [page,text] of [[3,'Draw with Nib'],[1,'Explore Matte']]){
      const link=create('a','',text);
      link.href=projectHash(id,page);
      shortcuts.append(link);
    }
    copy.append(shortcuts);
    const art=create('div','vellayer-art');
    const banner=create('img');
    banner.alt='A pen drawing on a stack of transparent desktop layers';
    banner.src='projects/'+vellayerArt;
    banner.draggable=false;
    art.append(banner);
    hero.append(copy,art);
    return hero;
  }
  if(copyOnly){hero.append(copy);return hero;}
  if(id==='instagram') {
    const phones=control('View original app screens','phone-pair',null);
    for (const file of ['inbox','home']) {
      const shot=create('img');
      shot.src='projects/ios/'+file+'.webp';
      shot.width=1206;
      shot.height=2622;
      shot.alt='';
      shot.draggable=false;
      phones.append(shot);
    }
    hero.append(copy,phones);
    return hero;
  }
  const art = create('div','key-visual');
  const image = create('img');
  image.alt = {calculator:'Calculator showing the factors of X² − 1',
    matte:item.art === 'Matte.webp' ? 'Matte workspace on a laptop' : 'Orange Matte key on a keyboard'}[id];
  image.src = 'projects/'+item.art;
  image.draggable = false;
  if(id==='matte' && item.art==='Matte.webp')art.classList.add('laptop');
  art.append(image);
  hero.append(copy,art);
  return hero;
}

export function setTheme(el, id, item, scene=id==='matte'?'vellayer':id) {
  if (!item) {
    delete el.dataset.project;
    el.style.removeProperty('--project-accent');
    el.style.removeProperty('--action-ink');
    return;
  }
  el.dataset.project = scene;
  el.style.setProperty('--project-accent',item.accent);
  const channel = item.accent.slice(1).match(/../g).map(c=>Math.pow(parseInt(c,16)/255,2.2));
  el.style.setProperty('--action-ink',channel[0]*.213+channel[1]*.715+channel[2]*.072 > .19 ? '#100f11' : '#fff');
}

// A live thumbnail follows edits to the public name, colors and visible accounts.
// No second page load or permanent screenshot of a subsequently hidden account.
function homeImage(site,button){
  const image=create('canvas','home-image');
  image.width=640;image.height=320;
  function paint(){
    const ctx=image.getContext('2d');
    if(!ctx)return;
    const css=getComputedStyle(document.body);
    const color=name=>css.getPropertyValue('--'+name).trim()||'#bbb';
    function box(x,y,w,h,r,fill){
      ctx.fillStyle=color(fill);
      ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fill();
    }
    function text(value,x,y,size,ink,max=320){
      ctx.fillStyle=color(ink);ctx.font='bold '+size+'px monospace';
      ctx.fillText(value,x,y,max);
    }
    function photo(el,x,y,size){
      if(!el?.naturalWidth)return;
      ctx.save();
      ctx.beginPath();ctx.roundRect(x,y,size,size,size*.26);ctx.clip();
      ctx.drawImage(el,x,y,size,size);ctx.restore();
    }
    box(0,0,640,320,0,'page-background');
    box(9,9,622,302,10,'panel');
    box(209,20,222,22,11,'nav-surface');
    text('MqR',221,34,9,'wordmark-text');
    text('Connect',337,34,8,'connect-text');
    box(378,23,50,16,8,'access-fill');
    text('Access ↗',385,34,7,'access-text');
    photo(site.querySelector('.portrait'),62,113,31);
    const name=site.querySelector('#name');
    const size=Math.min(30,408/(name.textContent.length||1));
    let x=62;
    for(const [selector,ink] of [['.name-text','name-text'],['.title-gap','panel'],['.name-alias > *',null]]){
      for(const part of name.querySelectorAll(selector)){
        text(part.textContent,x,181,size,ink||(part.matches('.name-brace')?'brace-text':part.matches('.name-ending')?'ending-text':'alias-text'));
        x+=ctx.measureText(part.textContent).width;
      }
    }
    text('// '+site.querySelector('#profile-note').textContent,62,207,9,'intro-text',240);
    const accounts=site.querySelectorAll('.profile-list li:not([hidden])');
    let y=162-accounts.length*16;
    if(accounts.length)text('Social profiles',365,y-8,9,'social-title');
    for(const row of accounts){
      box(362,y,196,1,0,'line');
      photo(row.querySelector('img'),367,y+5,22);
      text(row.querySelector('strong').textContent,397,y+14,9,'social-title',150);
      text(row.querySelector('small').textContent,397,y+24,7,'intro-text');
      y+=32;
    }
    for(let n=0;n<4;n++)box(610,140+n*13,4,4,2,n?'intro-text':'focus-color');
    text(site.querySelector('.profile-signature').textContent,25,301,6,'intro-text',200);
    text(site.querySelector('.profile-clock').textContent,565,301,6,'intro-text');
  }
  button.addEventListener('pointerenter',paint);
  button.addEventListener('focus',paint);
  return image;
}

export function createShowcase(site,onHome) {
  const stage = site.querySelector('.showcase');
  const profile = stage.querySelector('#profile-slide');
  const panel = stage.querySelector('#project-slide');
  const rail = stage.querySelector('#project-rail');
  const pages = stage.querySelector('.project-pages');
  const status = stage.querySelector('#slide-label');
  let data, ids, active = 'home', page = 0, paused = reduce.matches;
  let timer, finishExit, demo, gesture, current, fading, ring, visible;
  const metrics=engagement();
  const blackout=blackoutControl(site,schedule);
  const effects=pointerEffects(site);
  const cache=new Map();
  const route=()=>projectRoute(location.hash);
  function address(replace) {
    if(location.hash && !route())return;
    const hash=active==='home'?'':projectHash(active,page);
    if (location.hash!==hash) history[replace?'replaceState':'pushState'](null,'',location.pathname+location.search+hash);
  }
  function restore(){
    if(!data)return;
    const path=route();
    if (path && ids.includes(path[0])) go(...path,false,'restore');
    else if (!location.hash) go('home',0,false,'restore');
  }
  window.addEventListener('hashchange',restore);
  window.addEventListener('pageshow',e=>{if(e.persisted){metrics.visit(active,!!demo && !!page);schedule();}});
  function trackLink(e) {
    const link=e.target.closest('.project-links a');
    if(link && !e.defaultPrevented && e.button===(e.type==='click'?0:1))metrics.hit(link.matches('.project-source')?'github':'open');
  }
  stage.addEventListener('click',trackLink);
  stage.addEventListener('auxclick',trackLink);
  function demoFor(id){
    if(cache.has(id))return cache.get(id);
    const item=id==='nib'?data.matte:id==='matte'?{...data.matte,title:'Matte'}:data[id];
    const slot=create('div','demo-slot');
    slot.hidden=id!==active;
    panel.append(slot);
    const front=id==='calculator'?cover(id,item,true):null;
    const api=renderDemo(slot,id,item,blackout,schedule,data.temp,front,()=>go(id,1));
    const entry={id,slot,api};
    cache.set(id,entry);
    return entry;
  }
  // Hold decoded cover bitmaps across visits. Start the keypad after the first
  // paint, or earlier when the user points at its destination. Videos stay lazy.
  const images=new Map();
  let prepare;
  function warm(id){
    if(navigator.connection?.saveData||!ids?.includes(id)||id==='home')return;
    if(id==='calculator'){
      if(!cache.has(id))demoFor(id).api.suspend();
      return;
    }
    for(const file of id==='instagram'?['ios/home.webp','ios/inbox.webp']:[vellayerArt,'vellayer-icon.png',data[id].art]){
      if(images.has(file))continue;
      const img=new Image();
      images.set(file,img);
      img.src='projects/'+file;
      img.decode().catch(()=>images.delete(file));
    }
  }
  function prepareNearby(){
    clearTimeout(prepare);
    if(navigator.connection?.saveData)return;
    for(const id of ids)if(id!=='calculator')warm(id);
    prepare=setTimeout(()=>{
      if(document.hidden||blackout.active())return;
      warm('calculator');
      const prepareBackground=()=>{
        if(document.hidden||blackout.active())return;
        for(const id of ids)if(id!==active)effects.prepare(id);
      };
      if(window.requestIdleCallback)window.requestIdleCallback(prepareBackground,{timeout:1550});
      else setTimeout(prepareBackground,260);
    },active==='home'?420:85);
  }
  function clearDemo(entry) {
    entry.api?.dispose?.();
    entry.slot.remove();
    cache.delete(entry.id);
  }
  const canRotate = () => data?.autoplay && !paused && ids.length > 1;
  function schedule() {
    clearTimeout(timer);
    if (ring) {ring.pause();ring.currentTime=0;}
    if (!canRotate() || document.hidden || document.querySelector('dialog[open]') || blackout.active() || demo?.busy?.() || demo?.hasInk?.()) return;
    ring?.play();
    timer = setTimeout(() => {
      if (document.querySelector('dialog[open]') || stage.matches(':focus-within') && stage.querySelector(':focus-visible') ||
          document.getSelection()?.toString() || blackout.active() || demo?.busy?.() || demo?.hasInk?.()) return schedule();
      move(1,'auto');
    },30000);
  }
  function updatePause() {
    const button = rail.querySelector('.rotation');
    const label = paused ? 'Play slideshow' : 'Pause slideshow';
    button.setAttribute('aria-label',label);
    button.title = label;
    button.classList.toggle('paused',paused);
    schedule();
  }
  function dot(label, run) {
    const button = control(label,'page-dot',run);
    button.dataset.label = label;
    return button;
  }
  function select(container,index) {
    container.style.setProperty('--index',index);
    container.querySelectorAll('.page-dot').forEach((button,i)=>button.setAttribute('aria-current',String(i===index)));
  }
  function pagination(id) {
    if (id === 'home') {
      pages.replaceChildren();
      const more = control('Explore projects','explore-projects',()=>move(1));
      more.textContent = 'Projects';
      pages.append(more);
      return;
    }
    const topics = projectTopics(id);
    const track = create('div','page-track');
    track.append(...topics.map((name,i)=>dot(name,()=>go(id,i))),create('i','page-indicator'));
    const action = control('','next-topic',()=>navigate(true,1));
    pages.replaceChildren(track,action);
    {
      const link=control('Copy direct link','copy-project',async()=>{
        const target=new URL(location.pathname,location.origin);
        target.hash=projectHash(id,page);
        try {
          await navigator.clipboard.writeText(target.href);
          link.classList.add('copied');
          status.textContent='Link copied';
          setTimeout(()=>link.classList.remove('copied'),1500);
        } catch {
          window.prompt('Copy this link',target.href);
        }
      });
      link.title='Copy direct link';
      link.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-width="2" aria-hidden="true"><path d="M10 14l4-4M8 11l-3 3a4 4 0 0 0 6 6l3-3M16 13l3-3a4 4 0 0 0-6-6l-3 3"/></svg>';
      pages.append(link);
    }
  }
  // Keep the outgoing slide mounted until the incoming slide has started painting.
  // Never reparent the calculator iframe (that would reload its state).
  function retire(node,animate){
    const discard=()=>{
      if(node===profile||node.classList.contains('demo-slot'))node.hidden=true;
      else node.remove();
      if(active==='home')panel.hidden=true;
    };
    if(!animate){discard();return;}
    node.inert=true;
    // Freeze the old foreground palette until its fade ends, even on light/dark swaps.
    const palette=['--project-ink','--project-accent','--action-ink','--intro-text','--project-secondary'];
    const colors=getComputedStyle(site);
    for(const key of palette)node.style.setProperty(key,colors.getPropertyValue(key));
    const top=node.getBoundingClientRect().top-stage.getBoundingClientRect().top;
    node.style.setProperty('--exit-y',top+'px');
    node.classList.add('slide-exit');
    const fx=cinematic(node,false);
    finishExit=()=>{
      fx.onfinish=null;
      fx.cancel();
      node.inert=false;
      node.classList.remove('slide-exit');
      node.style.removeProperty('--exit-y');
      for(const key of palette)node.style.removeProperty(key);
      discard();
      finishExit=null;
    };
    fx.onfinish=finishExit;
  }
  function go(id,index=0,immediate=false,mode='manual') {
    if (!ids.includes(id)) return;
    if (id===active && page===index && !immediate) return;
    const changed = active!==id;
    const changingMode = !changed && !immediate && id==='calculator' && visible?.id===id && !visible.slot.hidden;
    blackout.close();
    for(const point of stage.querySelectorAll('.page-indicator'))point.style.removeProperty('translate');
    finishExit?.();
    active = id;
    page = index;
    const animate=!immediate && !changingMode && !reduce.matches;
    if(current && !changingMode)retire(current,animate);
    fading?.cancel();
    visible=null;
    if(mode!=='restore')address(mode==='auto'||immediate);
    demo?.suspend?.();
    demo=undefined;
    if (changed || immediate) pagination(id);
    select(rail.querySelector('.page-track'),ids.indexOf(active));
    if (id !== 'home') {
      select(pages.querySelector('.page-track'),page);
      const next = pages.querySelector('.next-topic');
      const topics=projectTopics(id);
      next.textContent = topics[(page+1)%topics.length];
      next.setAttribute('aria-label',next.textContent);
      next.classList.toggle('previous',page===topics.length-1);
    }
    schedule();
    const home = id==='home';
    const matteCover=id==='matte' && page===1;
    const nib=id==='matte' && page===3;
    const project=data[id];
    const item=matteCover ? {...project,title:matteOrigin.title,description:matteOrigin.description,
      label:matteOrigin.label,accent:matteOrigin.accent,action:'Get Vellayer',note:'Matte is now part of Vellayer.'}
      : nib ? {...project,accent:'#ffda68'}
      : id==='matte' && page===2 ? {...project,accent:matteOrigin.accent} : project;
    setTheme(site,id,item,nib?'nib':page?id:undefined);
    effects.show(id);
    if(home&&changed)onHome?.();
    if(home)profile.hidden=false;
    else panel.hidden=false;
    if(!finishExit){
      profile.hidden=!home;
      panel.hidden=home;
    }
    panel.scrollTop=profile.scrollTop=0;
    if (!home && ((page && !matteCover) || id==='calculator')) {
      visible=demoFor(nib?'nib':id);
      visible.slot.hidden=false;
      demo=visible.api;
      demo?.resume?.();
      demo?.present?.(!!page,changingMode);
    } else if(!home) {
      const hero=cover(id,item,false,matteCover);
      const art=hero.querySelector('.key-visual');
      if(matteCover && !art.matches('.laptop')){
        const key=control('Press Matte key for blackout','mechanical-key',()=>{
          key.classList.add('depressed');
          setTimeout(()=>key.classList.remove('depressed'),160);
          blackout.show();
        });
        key.title='Try Blackout';
        art.append(key);
      }
      if(matteCover) {
        const shortcut=create('small','matte-shortcut','Windows shortcut  ');
        for(const name of ['Ctrl','Alt','Shift','F']) shortcut.append(create('kbd','',name));
        hero.querySelector('.project-copy').append(shortcut);
      }
      if(id==='instagram') hero.querySelector('.phone-pair').onclick=()=>go(id,1);
      panel.prepend(hero);
    }
    current = home ? profile : visible?.slot || panel.firstElementChild;
    status.textContent = home ? 'Profile' : project.title + (page ? ' · '+projectTopics(id)[page] : '');
    metrics.visit(id,!!demo && !!page);
    if(animate)fading=cinematic(current,true);
    if(!home){
      titleIntro(current.querySelector('.project-copy:not([hidden]) .project-title'),item.intro,item.motion);
      if(!changingMode)presentArtwork(current);
    }
    if(changed||immediate)prepareNearby();
    schedule();
    if (window.scrollY > 0 && (changed || page || !home)) window.scrollTo(0,0);
  }
  function move(direction,mode) {
    if (ids?.length > 1) go(ids[(ids.indexOf(active)+direction+ids.length)%ids.length],0,false,mode);
  }
  function update(settings) {
    const next = settings || normalizeProjects();
    if (data && JSON.stringify(data) === JSON.stringify(next)) return;
    finishExit?.();
    for(const entry of cache.values()) clearDemo(entry);
    visible=demo=null;
    data = next;
    profile.dataset.titleMotion=data.homeMotion;
    ids = ['home',...data.order.filter(id=>data[id].enabled)];
    const track = create('div','page-track');
    track.append(...ids.map(id=>dot(id==='home'?'Profile':data[id].title,()=>go(id))),create('i','page-indicator'));
    track.querySelectorAll('.page-dot').forEach((btn,i)=>{
      const id=ids[i];
      const tip=create('span','project-tip');
      const thumb=id==='home'?homeImage(site,btn):create('img');
      if(id!=='home'){
        btn.addEventListener('pointerenter',()=>warm(id));
        btn.addEventListener('focus',()=>warm(id));
        thumb.src='projects/'+(id==='matte'?vellayerArt:data[id].art);
        thumb.alt='';
        thumb.loading='lazy';
      }
      tip.setAttribute('aria-hidden','true');
      tip.append(thumb,create('span','',btn.dataset.label));
      btn.append(tip);
    });
    ring?.cancel();
    ring=null;
    if(data.autoplay){
      const indicator=track.querySelector('.page-indicator');
      indicator.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="10" pathLength="1"/></svg>';
      ring=indicator.querySelector('circle').animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:30000,fill:'both'});
    }
    const pause = control('Pause slideshow','rotation',()=>{ paused=!paused; updatePause(); });
    pause.hidden = !data.autoplay;
    rail.replaceChildren(track,pause);
    rail.hidden = pages.hidden = ids.length < 2;
    updatePause();
    const path=route();
    if(path && ids.includes(path[0]))go(...path,true,'restore');
    else go(ids.includes(active)?active:'home',0,true);
  }
  reduce.addEventListener('change',()=>{ paused=reduce.matches; if (data) updatePause(); });
  for (const name of ['pointermove','pointerdown','keydown','wheel','scroll','focusin','visibilitychange','close','selectionchange']) {
    document.addEventListener(name,activity,{capture:true,passive:true});
  }
  // Don't restart the progress SVG and its timeline on every pointer sample.
  let lastMove=-Infinity;
  function activity(event){
    const now=performance.now();
    if(event.type==='pointermove' || event.type==='scroll'){
      if(now-lastMove<180)return;
      lastMove=now;
    }
    schedule();
  }
  function blocked() {
    return !ids || ids.length===1 || document.querySelector('dialog[open]') || blackout.active() || demo?.busy?.();
  }
  function atEdge(dir) {
    const scroller=active==='home'?profile:panel;
    if(scroller.scrollHeight>scroller.clientHeight+2 && getComputedStyle(scroller).overflowY==='auto'){
      return dir>0 ? scroller.scrollTop+scroller.clientHeight>=scroller.scrollHeight-2 : scroller.scrollTop<=2;
    }
    return dir > 0 ? window.scrollY + innerHeight >= document.body.offsetHeight - 2 : window.scrollY <= 2;
  }
  function navigate(horizontal,dir) {
    if (horizontal && active !== 'home') {
      const count=projectTopics(active).length;
      go(active,(page+dir+count)%count);
    }
    else move(dir);
  }
  let last = 0, distance = 0, latched = false, lastChange = -Infinity;
  site.addEventListener('wheel',event=>{
    if (blocked() || event.ctrlKey || event.metaKey || event.target.closest('input,select,textarea')) return;
    const horizontal = Math.abs(event.deltaX)>Math.abs(event.deltaY);
    const delta = horizontal ? event.deltaX : event.deltaY;
    if (!delta || (!horizontal && !atEdge(delta))) return;
    const time = performance.now();
    if (time-last>170 || Math.sign(distance)!==Math.sign(delta)) {distance=0;latched=false;}
    last = time;
    event.preventDefault();
    if (latched || time-lastChange<470) return;
    distance += delta*(event.deltaMode===1 ? 18 : event.deltaMode===2 ? 600 : 1);
    if (Math.abs(distance)<40) return;
    latched=true;
    lastChange=time;
    navigate(horizontal,Math.sign(distance));
  },{passive:false});
  site.addEventListener('touchstart',e=>{
    gesture = null;
    if (blocked() || e.touches.length!==1 || e.target.closest('input,select,textarea,[data-drag],.demo-mask,.screen-modal')) return;
    const {clientX:x,clientY:y} = e.touches[0];
    // Leave the native Safari back gesture and multi-touch zoom alone.
    if(x<20 || x>innerWidth-20)return;
    gesture = {x,y,up:atEdge(-1),down:atEdge(1),slide:current};
  },{passive:true});
  site.addEventListener('touchmove',e=>{
    if(!gesture || e.touches.length!==1){gesture=null;return;}
    const dx=gesture.x-e.touches[0].clientX,dy=gesture.y-e.touches[0].clientY;
    if(Math.max(Math.abs(dx),Math.abs(dy))<6)return;
    const horizontal=Math.abs(dx)>Math.abs(dy)*1.2;
    if(!horizontal && !(dy>0?gesture.down:gesture.up)){
      gesture=null; // Native scroll inside a long slide, one gesture at a time.
      return;
    }
    if(e.cancelable)e.preventDefault();
  },{passive:false});
  site.addEventListener('touchcancel',()=>{gesture=null;});
  site.addEventListener('touchend',e=>{
    if (!gesture || gesture.slide!==current || blocked()) return;
    const dx = gesture.x-e.changedTouches[0].clientX, dy = gesture.y-e.changedTouches[0].clientY;
    const horizontal = Math.abs(dx)>Math.abs(dy)*1.2;
    const edge=dy>0 ? gesture.down : gesture.up;
    gesture=null;
    if (!horizontal && !edge || Math.abs(horizontal ? dx : dy)<54) return;
    if(e.cancelable)e.preventDefault();
    navigate(horizontal, Math.sign(horizontal ? dx : dy));
  },{passive:false});
  document.addEventListener('keydown',e=>{
    if (active==='matte' && (page===1||page===2) && !e.repeat && !e.defaultPrevented &&
        e.ctrlKey && e.altKey && e.shiftKey && e.code==='KeyF' && !document.querySelector('dialog[open]')) {
      e.preventDefault();
      if(blackout.active())blackout.close();
      else blackout.show(demo?.blackFX?.());
      return;
    }
    if (blocked() || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey ||
        e.target.closest('input,select,textarea,[data-drag],[contenteditable]')) return;
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    if (e.key==='Home') go('home');
    else if (e.key==='End') go(ids.at(-1));
    else navigate(['ArrowLeft','ArrowRight'].includes(e.key),['ArrowUp','ArrowLeft'].includes(e.key)?-1:1);
  });
  return {update};
}
