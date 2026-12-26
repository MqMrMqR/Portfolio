import { projects, normalizeProjects } from './projects.js?v=1e3362dac7e0';
import { renderDemo } from './project-demos.js?v=1e3362dac7e0';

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

export function cover(id, item) {
  const hero = create('article','project-hero');
  const copy = create('div','project-copy');
  const label = create('p','project-label',item.label);
  const icon = create('img','project-icon');
  icon.alt = '';
  icon.src = id === 'instagram' ? 'profiles/logos/instagram.svg' : 'projects/'+id+'.svg';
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
  const art = create('div','key-visual');
  const image = create('img');
  image.alt = {instagram:'Feed and messages on two iPhones',calculator:'Calculator showing the factors of X² − 1',
    matte:item.art === 'Matte.webp' ? 'Matte workspace on a laptop' : 'Orange Matte key on a keyboard'}[id];
  image.src = 'projects/'+item.art;
  image.draggable = false;
  art.append(image);
  hero.append(copy,art);
  return hero;
}

export function setTheme(el, id, item) {
  if (!item) {
    delete el.dataset.project;
    el.style.removeProperty('--project-accent');
    el.style.removeProperty('--action-ink');
    return;
  }
  el.dataset.project = id;
  el.style.setProperty('--project-accent',item.accent);
  const channel = item.accent.slice(1).match(/../g).map(c=>Math.pow(parseInt(c,16)/255,2.2));
  el.style.setProperty('--action-ink',channel[0]*.213+channel[1]*.715+channel[2]*.072 > .19 ? '#100f11' : '#fff');
}

export function createShowcase(site) {
  const stage = site.querySelector('.showcase');
  const profile = stage.querySelector('#profile-slide');
  const panel = stage.querySelector('#project-slide');
  const rail = stage.querySelector('#project-rail');
  const pages = stage.querySelector('.project-pages');
  const status = stage.querySelector('#slide-label');
  let data, ids, active = 'home', page = 0, paused = reduce.matches;
  let timer, swap, demo, gesture, current, fading;
  const canRotate = () => data?.autoplay && !paused && ids.length > 1;
  function schedule() {
    clearTimeout(timer);
    if (!canRotate() || document.hidden || document.querySelector('dialog[open]') || demo?.busy()) return;
    timer = setTimeout(() => {
      if (document.querySelector('dialog[open]') || stage.matches(':focus-within') && stage.querySelector(':focus-visible') ||
          document.getSelection()?.toString() || demo?.busy()) return schedule();
      move(1);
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
    const topics = ['Overview',projects[id].demo];
    const track = create('div','page-track');
    track.append(...topics.map((name,i)=>dot(name,()=>go(id,i))),create('i','page-indicator'));
    const action = control('','next-topic',()=>go(active,1-page));
    pages.replaceChildren(track,action);
  }
  function go(id,index=0,immediate=false) {
    if (!ids.includes(id)) return;
    if (id===active && page===index && !immediate) return;
    const changed = active!==id;
    active = id;
    page = index;
    clearTimeout(swap);
    demo?.dispose();
    demo = undefined;
    if (changed || immediate) pagination(id);
    select(rail.querySelector('.page-track'),ids.indexOf(active));
    if (id !== 'home') {
      select(pages.querySelector('.page-track'),page);
      const next = pages.querySelector('.next-topic');
      next.textContent = page ? 'Overview' : projects[id].demo;
      next.setAttribute('aria-label',next.textContent);
      next.classList.toggle('previous',!!page);
    }
    schedule();
    const draw = () => {
      const home = id==='home';
      const item = data[id];
      setTheme(site,id,item);
      profile.hidden = !home;
      panel.hidden = home;
      panel.replaceChildren();
      if (!home) {
        if (page) demo = renderDemo(panel,id,item,stage,schedule);
        else panel.append(cover(id,item));
      }
      current = home ? profile : panel;
      status.textContent = home ? 'Profile' : item.title + (page ? ' · '+projects[id].demo : '');
      fading?.cancel();
      if (!reduce.matches && !immediate) fading = current.animate([{opacity:0},{opacity:1}],{duration:300,easing:'ease-out'});
      if (window.scrollY > 0 && (changed || page || !home)) window.scrollTo(0,0);
    };
    fading?.cancel();
    if (!current || immediate || reduce.matches) draw();
    else {
      fading = current.animate([{opacity:1},{opacity:0}],{duration:145,easing:'ease-in',fill:'forwards'});
      swap = setTimeout(draw,145);
    }
  }
  function move(direction) {
    if (ids?.length > 1) go(ids[(ids.indexOf(active)+direction+ids.length)%ids.length]);
  }
  function update(settings) {
    const next = settings || normalizeProjects();
    if (data && JSON.stringify(data) === JSON.stringify(next)) return;
    data = next;
    ids = ['home',...data.order.filter(id=>data[id].enabled)];
    const track = create('div','page-track');
    track.append(...ids.map(id=>dot(id==='home'?'Profile':data[id].title,()=>go(id))),create('i','page-indicator'));
    const pause = control('Pause slideshow','rotation',()=>{ paused=!paused; updatePause(); });
    pause.hidden = !data.autoplay;
    rail.replaceChildren(track,pause);
    rail.hidden = pages.hidden = ids.length < 2;
    updatePause();
    go(ids.includes(active) ? active : 'home',0,true);
  }
  reduce.addEventListener('change',()=>{ paused=reduce.matches; if (data) updatePause(); });
  for (const name of ['pointermove','pointerdown','keydown','wheel','scroll','focusin','visibilitychange','close','selectionchange']) {
    document.addEventListener(name,schedule,{capture:true,passive:true});
  }
  function blocked() {
    return !ids || ids.length===1 || document.querySelector('dialog[open]') || demo?.busy();
  }
  function atEdge(dir) {
    return dir > 0 ? window.scrollY + innerHeight >= document.body.offsetHeight - 2 : window.scrollY <= 2;
  }
  function navigate(horizontal,dir) {
    if (horizontal && active !== 'home') go(active,1-page);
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
    if (blocked() || e.touches.length!==1 || e.target.closest('button,input,select,textarea,[data-drag]')) return;
    const {clientX:x,clientY:y} = e.touches[0];
    gesture = {x,y,up:atEdge(-1),down:atEdge(1)};
  },{passive:true});
  site.addEventListener('touchcancel',()=>{gesture=null;});
  site.addEventListener('touchend',e=>{
    if (!gesture || blocked()) return;
    const dx = gesture.x-e.changedTouches[0].clientX, dy = gesture.y-e.changedTouches[0].clientY;
    const horizontal = Math.abs(dx)>Math.abs(dy)*1.2;
    const edge=dy>0 ? gesture.down : gesture.up;
    gesture=null;
    if (!horizontal && !edge || Math.abs(horizontal ? dx : dy)<54) return;
    navigate(horizontal, Math.sign(horizontal ? dx : dy));
  },{passive:true});
  document.addEventListener('keydown',e=>{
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
