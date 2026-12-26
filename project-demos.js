const screens = {
  instagram: [
    ['Home','Feed','Browse posts and stories from the accounts you create.'],
    ['Inbox','Messages','Write both sides of a conversation and switch between accounts.'],
    ['Profile','Profile','See your photos together on a local profile.']
  ],
  calculator: [
    ['Input','Start','Simplify (X³ − Y³) / (Y − X), where X ≠ Y.'],
    ['Flip','Flip signs','Factor the cubes. The first factor, X − Y, is the negative of the denominator.'],
    ['Cancel','Cancel','Cancel Y − X in the numerator and denominator. Keep the minus sign.'],
    ['Result','Result','Distribute the minus sign to get −X² − XY − Y². The original restriction X ≠ Y still applies.']
  ]
};

function walkthrough(hero,id) {
  const steps = screens[id];
  const calculator = id==='calculator';
  const tabs = hero.querySelector('.demo-controls');
  const frame = document.createElement('div');
  frame.className = 'demo-screen';
  const image = document.createElement('img');
  image.draggable = false;
  image.width = calculator ? 488 : 303;
  image.height = calculator ? 198 : 660;
  frame.append(image);
  hero.append(frame);
  function show(index) {
    const [file,name,text] = steps[index];
    hero.querySelector('h2').textContent = calculator ? 'Follow the algebra' : 'Inside the app';
    hero.querySelector('.project-description').textContent = text;
    image.src = 'projects/'+file+'.png';
    image.alt = calculator ? name+' on the calculator display. '+text : name+' screen in Instagram replica';
    Array.from(tabs.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) image.animate([{opacity:.38},{opacity:1}],{duration:220});
  }
  steps.forEach(([,name],i)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = ()=>show(i);
    tabs.append(button);
  });
  show(0);
}

function matte(hero,stage,schedule) {
  hero.querySelector('h2').textContent = 'Mask the view';
  hero.querySelector('.project-description').textContent = 'Drag a mask to move it. Pull a corner to resize it. To exit Blackout, tap the preview or press Esc.';
  hero.querySelector('.demo-controls').innerHTML =
    '<button type="button" class="toggle-mask">Add mask</button><button type="button" class="remove-mask">Remove</button>'+
    '<button type="button" class="toggle-blackout">Blackout</button>';
  hero.insertAdjacentHTML('beforeend',
    '<div class="matte-workspace"><div class="matte-display"><div class="mountains"></div>'+
    '</div><div class="mask-options"><select aria-label="Selected mask"></select>'+
    '<input type="color" aria-label="Mask color"><input type="range" aria-label="Mask opacity" min="10" max="100">'+
    '<output>100%</output><label><input type="checkbox"> Lock</label></div></div>');
  const view = hero.querySelector('.matte-display');
  const add = hero.querySelector('.toggle-mask');
  const remove = hero.querySelector('.remove-mask');
  const activate = hero.querySelector('.toggle-blackout');
  const slider = hero.querySelector('[type=range]');
  const color = hero.querySelector('[type=color]');
  const picker = hero.querySelector('select');
  const lock = hero.querySelector('[type=checkbox]');
  const masks = [];
  let selected, drag, black = false, timer, serial = 0;
  function select(mask) {
    selected = mask;
    add.disabled = masks.length>=4;
    remove.disabled = !mask;
    hero.querySelector('.mask-options').inert = !mask;
    picker.replaceChildren(...(mask ? masks.map(m=>new Option('Mask '+m.number,m.number)) : [new Option('Mask','')]));
    for (const m of masks) m.el.classList.toggle('selected',m===mask);
    if (mask) picker.value=mask.number;
    slider.value=mask?.opacity ?? 100;
    color.value=mask?.color ?? '#000000';
    lock.checked=mask?.locked ?? false;
    hero.querySelector('output').value=slider.value+'%';
  }
  picker.onchange = ()=>select(masks[picker.selectedIndex]);
  function update() {
    if (!selected) return;
    selected.locked=selected.el.disabled=lock.checked;
    selected.color=color.value;
    selected.opacity=slider.value;
    selected.el.style.backgroundColor=color.value;
    selected.el.style.opacity=slider.value/100;
    hero.querySelector('output').value=slider.value+'%';
  }
  lock.onchange=color.oninput=slider.oninput=update;
  function bounds(mask,x,y,w,h) {
    const width=view.clientWidth,height=view.clientHeight;
    w=Math.min(width,Math.max(32,w));
    h=Math.min(height,Math.max(24,h));
    Object.assign(mask.style,{
      left:100*Math.max(0,Math.min(width-w,x))/width+'%',
      top:100*Math.max(0,Math.min(height-h,y))/height+'%',
      width:100*w/width+'%',height:100*h/height+'%'
    });
  }
  add.onclick = ()=>{
    if (masks.length>=4) return;
    const el=document.createElement('button');
    const mask={el,number:++serial,locked:false,color:'#000000',opacity:100};
    el.type='button';
    el.className='demo-mask';
    el.dataset.drag='';
    el.setAttribute('aria-label','Mask '+serial+'. Drag or use arrow keys to move. Double-click to lock.');
    el.innerHTML='<i></i><i></i><i></i><i></i>';
    el.style.left=[36,13,58,34][masks.length]+'%';
    el.style.top=[37,16,56,64][masks.length]+'%';
    masks.push(mask);
    view.append(el);
    select(mask);
    void el.offsetWidth;
    el.classList.add('shown');
    el.onfocus=()=>select(mask);
    el.ondblclick=()=>{select(mask);lock.checked=true;update();};
    el.onpointerdown = e=>{
      if (e.button || el.disabled || drag) return;
      select(mask);
      el.setPointerCapture(e.pointerId);
      const corner = Array.from(el.children).indexOf(e.target);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,l:el.offsetLeft,t:el.offsetTop,
        w:el.offsetWidth,h:el.offsetHeight,corner};
    };
    el.onpointermove = e=>{
      if (drag?.id!==e.pointerId) return;
      const {x,y,l,t,w,h,corner}=drag;
      const dx=e.clientX-x,dy=e.clientY-y;
      if (corner<0) return bounds(el,l+dx,t+dy,w,h);
      const left=corner%2===0,top=corner<2;
      const nw=left ? Math.min(l+w,Math.max(32,w-dx)) : Math.min(view.clientWidth-l,w+dx);
      const nh=top ? Math.min(t+h,Math.max(24,h-dy)) : Math.min(view.clientHeight-t,h+dy);
      bounds(el,left?l+w-nw:l,top?t+h-nh:t,nw,nh);
    };
    el.onlostpointercapture=()=>{drag=null;schedule();};
    el.onkeydown=e=>{
      const vector={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
      if (!vector) return;
      e.preventDefault();
      const step=e.shiftKey?10:1;
      bounds(el,el.offsetLeft+step*vector[0],el.offsetTop+step*vector[1],el.offsetWidth,el.offsetHeight);
    };
  };
  remove.onclick=()=>{
    if (!selected) return;
    const {el}=selected;
    masks.splice(masks.indexOf(selected),1);
    el.disabled=true;
    el.classList.remove('shown','selected');
    setTimeout(()=>el.remove(),240);
    select(masks.at(-1));
  };
  select(null);

  const overlay = document.createElement('button');
  overlay.type = 'button';
  overlay.className = 'blackout-layer';
  overlay.setAttribute('aria-label','Exit blackout');
  overlay.hidden = true;
  stage.append(overlay);
  const content = [...stage.children].filter(el=>el!==overlay);
  function blackout(on) {
    if (black===on) return;
    black=on;
    clearTimeout(timer);
    content.forEach(el=>{ el.inert=on; });
    if (on) {
      overlay.hidden=false;
      void overlay.offsetWidth;
      overlay.focus({preventScroll:true});
    } else {
      activate.focus({preventScroll:true});
      timer=setTimeout(()=>{ overlay.hidden=true; },240);
    }
    overlay.classList.toggle('shown',on);
    schedule();
  }
  const escape = e=>{ if (e.key==='Escape' && black) blackout(false); };
  document.addEventListener('keydown',escape);
  activate.onclick = ()=>blackout(true);
  overlay.onclick = ()=>blackout(false);
  overlay.oncontextmenu = e=>{e.preventDefault(); blackout(false);};
  return {
    busy:()=>black || Boolean(drag),
    dispose(){
      clearTimeout(timer);
      document.removeEventListener('keydown',escape);
      content.forEach(el=>{el.inert=false;});
      overlay.remove();
    }
  };
}

export function renderDemo(panel,id,item,stage,schedule) {
  const hero = document.createElement('article');
  hero.className = 'project-hero project-demo';
  hero.innerHTML = '<div class="project-copy"><p class="project-label"></p><h2 class="project-title"></h2>'+
    '<p class="project-description" aria-live="polite"></p><div class="demo-controls"></div></div>';
  hero.querySelector('.project-label').textContent = item.title;
  panel.append(hero);
  if (id==='matte') return matte(hero,stage,schedule);
  walkthrough(hero,id);
}
