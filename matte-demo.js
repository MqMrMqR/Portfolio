const shapes = {
  Fade:[{opacity:0},{opacity:1}],
  Wipe:['inset(0 100% 0 0)','inset(0 0% 0 0)'],
  Curtain:['inset(0 50%)','inset(0 0%)'],
  Zoom:['inset(50% 50%)','inset(0% 0%)'],
  Iris:['circle(0% at center)','circle(72% at center)'],
  Off:null
};
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
function transition(el,name,appear,done){
  el.getAnimations().forEach(a=>a.cancel());
  if (!shapes[name] || matchMedia('(prefers-reduced-motion: reduce)').matches) {done?.();return;}
  const frames=shapes[name].map(x=>typeof x==='string'?{clipPath:x}:x);
  const anim=el.animate(appear?frames:frames.reverse(),{duration:240,easing:'cubic-bezier(.33333,0,.66667,1)'});
  anim.onfinish=()=>done?.();
}
const scenes={
  sunset:'<div class="mountains"></div><div class="pine-line"></div>',
  game:'<div class="game-road"></div><div class="game-hud"><b>P 01 / 12</b><b>02:17.89</b><strong>184 <small>km/h</small></strong></div>',
  desktop:'<div class="desktop-wall"></div><div class="desktop-window"><b>Documents</b><span>Projects</span><span>Invoices</span><span>Personal</span></div><div class="desktop-task"><i></i><i></i><i></i><i></i><time>12:45</time></div>'
};

export function matteDemo(hero,stage,schedule,features){
  hero.classList.add('matte-lab');
  const $=s=>hero.querySelector(s);
  $('.project-title').textContent='Mask the view';
  $('.project-description').textContent='Drag to move. Pull a corner to resize. Double-click to lock. Tap or press Esc to exit Blackout.';
  $('.demo-controls').innerHTML='<button type="button" class="toggle-mask">Add mask</button><button type="button" class="remove-mask">Remove</button><button type="button" class="toggle-blackout">Blackout</button>';
  hero.insertAdjacentHTML('beforeend',
    '<div class="matte-workspace"><div class="scene-bar"><select aria-label="Environment"><option value="sunset">Sunset</option></select>'+
    '<label class="file-picker">Use photo<input type="file" accept="image/jpeg,image/webp,image/png"></label>'+
    '<button type="button" class="undo-mask" title="Undo" aria-label="Undo mask edit">↶</button>'+
    '<button type="button" class="redo-mask" title="Redo" aria-label="Redo mask edit">↷</button>'+
    '<button type="button" class="compare-masks">Before</button></div><small role="status"></small>'+
    '<div class="matte-display"><div class="scene"></div><i class="align-x" hidden></i><i class="align-y" hidden></i><output class="mask-size" hidden></output></div>'+
    '<div class="mask-options"><select aria-label="Selected mask"></select><input type="color" aria-label="Mask color">'+
    '<input type="range" min="10" max="100" aria-label="Mask opacity"><output>100%</output><label><input type="checkbox"> Lock</label></div></div>');
  const view=$('.matte-display'), scene=$('.scene'), env=$('.scene-bar select'), hint=$('small[role=status]');
  const add=$('.toggle-mask'),remove=$('.remove-mask'),activate=$('.toggle-blackout'),compare=$('.compare-masks');
  const slider=$('[type=range]'),color=$('[type=color]'),picker=$('.mask-options select'),lock=$('[type=checkbox]');
  const undo=$('.undo-mask'),redo=$('.redo-mask'),upload=$('[type=file]'),dims=$('.mask-size');
  let maskFX='Zoom',blackFX='Fade',photo,serial=0,black=false,drag,raw=false,disposed=false;
  let masks=[],selected,editSnapshot;
  const past=[],future=[];
  const nodes=new Map();
  if(features.motion){
    const row=document.createElement('div');
    row.className='motion-picks';
    for(const [title,value] of [['Masks',maskFX],['Blackout',blackFX]]){
      const label=document.createElement('label'),menu=document.createElement('select');
      for(const key of Object.keys(shapes))menu.add(new Option(key,key));
      menu.value=value;
      menu.onchange=()=>{
        if(title==='Masks'){maskFX=menu.value;if(selected)transition(nodes.get(selected.id),maskFX,true);}
        else blackFX=menu.value;
      };
      label.append(title,menu);
      row.append(label);
    }
    $('.project-copy').append(row);
  }
  if(features.scenes){env.add(new Option('Game HUD','game'));env.add(new Option('Desktop','desktop'));}
  env.hidden=!features.scenes&&!features.localImage;
  $('.file-picker').hidden=!features.localImage;
  undo.hidden=redo.hidden=!features.history;
  compare.hidden=!features.compare;
  function drawScene(){
    scene.className='scene scene-'+env.value;
    scene.style.backgroundImage='';
    scene.innerHTML=scenes[env.value]||'';
    if(env.value==='photo'&&photo)scene.style.backgroundImage='url("'+photo+'")';
  }
  env.onchange=drawScene;
  drawScene();
  upload.onchange=async()=>{
    const file=upload.files[0];
    if(!file)return;
    upload.value='';
    if(file.size>12*1024*1024 || !['image/jpeg','image/png','image/webp'].includes(file.type)){
      hint.textContent='Choose a PNG, JPG or WebP under 12 MB.';return;
    }
    const object=URL.createObjectURL(file);
    const image=new Image();
    image.src=object;
    try {await image.decode();if(disposed){URL.revokeObjectURL(object);return;}}
    catch {URL.revokeObjectURL(object);hint.textContent='This image could not be read.';return;}
    if(photo)URL.revokeObjectURL(photo);
    photo=object;
    if(!env.querySelector('[value=photo]'))env.add(new Option('My photo','photo'));
    env.value='photo';drawScene();
    hint.textContent='Local preview only';
  };
  function snapshot(){return JSON.stringify({masks,selected:selected?.id});}
  function remember(before){
    if(!features.history||!before||before===snapshot())return;
    past.push(before);
    if(past.length>50)past.shift();
    future.length=0;
    historyState();
  }
  function historyState(){undo.disabled=!past.length;redo.disabled=!future.length;}
  function restore(from,to){
    if(!from.length||drag)return;
    to.push(snapshot());
    const state=JSON.parse(from.pop());
    masks=state.masks;
    selected=masks.find(m=>m.id===state.selected)||masks.at(-1);
    raw=false;
    render();
  }
  undo.onclick=()=>restore(past,future);
  redo.onclick=()=>restore(future,past);
  function style(m){
    const el=nodes.get(m.id);
    Object.assign(el.style,{left:m.x*100+'%',top:m.y*100+'%',width:m.w*100+'%',height:m.h*100+'%'});
    el.style.setProperty('--mask-color',m.color);
    el.style.setProperty('--mask-opacity',m.opacity/100);
    el.classList.toggle('selected',m===selected);
    el.disabled=m.locked||raw;
  }
  function sync(){
    for(const m of masks)style(m);
    picker.replaceChildren(...(masks.length?masks.map(m=>new Option('Mask '+m.id,m.id)):[new Option('Mask','')]));
    if(selected)picker.value=selected.id;
    color.value=selected?.color||'#000000';
    slider.value=selected?.opacity??100;
    lock.checked=selected?.locked||false;
    $('.mask-options output').value=slider.value+'%';
    $('.mask-options').inert=!selected||raw;
    add.disabled=raw||masks.length>=4;
    remove.disabled=raw||!selected;
    compare.disabled=!masks.length;
    compare.textContent=raw?'After':'Before';
    compare.setAttribute('aria-pressed',String(raw));
    historyState();
  }
  function render(){
    for(const [id,el] of nodes)if(!masks.some(m=>m.id===id)){
      nodes.delete(id);
      el.disabled=true;el.classList.remove('selected');
      transition(el,maskFX,false,()=>el.remove());
    }
    for(const m of masks) {
      let el=nodes.get(m.id);
      if(!el){
        el=document.createElement('button');
        el.type='button';
        el.className='demo-mask shown';
        el.dataset.drag='';
        el.setAttribute('aria-label','Mask '+m.id+'. Drag or use arrows to move. Double-click to lock.');
        el.innerHTML='<i></i><i></i><i></i><i></i>';
        view.append(el);
        nodes.set(m.id,el);
        bind(el,m.id);
      }
      el.hidden=raw;
      style(m);
    }
    sync();
  }
  picker.onchange=()=>{selected=masks[picker.selectedIndex];sync();};
  for (const input of [color,slider,lock]) {
    input.oninput=()=>{
      if(!selected)return;
      editSnapshot??=snapshot();
      Object.assign(selected,{color:color.value,opacity:+slider.value,locked:lock.checked});
      style(selected);
      $('.mask-options output').value=slider.value+'%';
    };
    input.onchange=()=>{remember(editSnapshot);editSnapshot=null;};
  }
  add.onclick=()=>{
    if(masks.length>=4)return;
    const before=snapshot();
    selected={id:++serial,x:[.36,.13,.58,.34][masks.length],y:[.37,.16,.56,.64][masks.length],
      w:.28,h:.26,color:'#000000',opacity:100,locked:false};
    masks.push(selected);render();remember(before);transition(nodes.get(selected.id),maskFX,true);
  };
  remove.onclick=()=>{
    if(!selected)return;
    const before=snapshot();
    masks=masks.filter(m=>m!==selected);selected=masks.at(-1);render();remember(before);
  };
  compare.onclick=()=>{
    raw=!raw;
    for(const el of nodes.values()){
      el.hidden=false;
      transition(el,maskFX,!raw,()=>{el.hidden=raw;});
    }
    sync();
  };
  function snap(axis,start,size,side,extent){
    const guide=$('.align-'+axis);
    guide.hidden=true;
    if(!features.align)return 0;
    const targets=[0,.5,1];
    const length=axis==='x'?'w':'h';
    for(const m of masks)if(m!==selected)targets.push(m[axis],m[axis]+m[length]/2,m[axis]+m[length]);
    let d=5/extent;
    const edges=side===0?[start,start+size/2,start+size]:[side<0?start:start+size];
    for(const edge of edges)for(const point of targets)if(Math.abs(point-edge)<Math.abs(d)){
      d=point-edge;
      guide.hidden=false;
      guide.style[axis==='x'?'left':'top']=point*100+'%';
    }
    return guide.hidden?0:d;
  }
  function adjust(axis,delta,side,extent){
    const length=axis==='x'?'w':'h';
    let pos=drag.initial[axis],size=drag.initial[length];
    const min=Math.min(.3,26/extent);
    const correction=snap(axis,pos+(side>0?0:delta),size+side*delta,side,extent);
    delta+=correction;
    if(side<0){
      const end=pos+size;
      pos=clamp(pos+delta,0,end-min);size=end-pos;
    }else if(side>0)size=clamp(size+delta,min,1-pos);
    else pos=clamp(pos+delta,0,1-size);
    selected[axis]=pos;selected[length]=size;
  }
  function bind(el,id){
    const choose=()=>{selected=masks.find(m=>m.id===id);sync();};
    el.onfocus=choose;
    el.ondblclick=()=>{choose();const before=snapshot();selected.locked=true;sync();remember(before);};
    el.onpointerdown=e=>{
      if(e.button||drag||el.disabled)return;
      choose();
      const corner=Array.from(el.children).indexOf(e.target);
      drag={id:e.pointerId,x:e.clientX,y:e.clientY,initial:{...selected},before:snapshot(),corner};
      el.setPointerCapture(e.pointerId);
    };
    el.onpointermove=e=>{
      if(drag?.id!==e.pointerId)return;
      const c=drag.corner,w=view.clientWidth,h=view.clientHeight;
      adjust('x',(e.clientX-drag.x)/w,c<0?0:c%2===0?-1:1,w);
      adjust('y',(e.clientY-drag.y)/h,c<0?0:c<2?-1:1,h);
      style(selected);
      if(features.align){
        dims.hidden=false;
        dims.value=Math.round(selected.w*w)+' × '+Math.round(selected.h*h)+' px';
      }
    };
    el.onlostpointercapture=()=>{
      if(!drag)return;
      remember(drag.before);drag=null;
      dims.hidden=$('.align-x').hidden=$('.align-y').hidden=true;
      schedule();
    };
    el.onkeydown=e=>{
      const vec={ArrowUp:[0,-1],ArrowDown:[0,1],ArrowRight:[1,0],ArrowLeft:[-1,0]}[e.key];
      if(!vec)return;
      e.preventDefault();
      const before=snapshot(),step=e.shiftKey?10:1;
      selected.x=clamp(selected.x+vec[0]*step/view.clientWidth,0,1-selected.w);
      selected.y=clamp(selected.y+vec[1]*step/view.clientHeight,0,1-selected.h);
      style(selected);remember(before);
    };
  }
  render();
  const overlay=document.createElement('button');
  overlay.type='button';
  overlay.className='blackout-layer';
  overlay.setAttribute('aria-label','Exit blackout');
  if(features.exitHint)overlay.innerHTML='<span>Tap anywhere or press Esc to exit</span>';
  overlay.hidden=true;
  stage.append(overlay);
  let live=true;
  function blackout(on,instant=false){
    if(on===black)return;
    black=on;
    for(const el of stage.children)if(el!==overlay)el.inert=on;
    if(on){
      overlay.hidden=false;overlay.classList.add('shown');
      overlay.focus({preventScroll:true});
    }else if(!instant)activate.focus({preventScroll:true});
    transition(overlay,instant?'Off':blackFX,on,()=>{if(!black){overlay.hidden=true;overlay.classList.remove('shown');}});
    schedule();
  }
  const keys=e=>{
    if(!live||document.querySelector('dialog[open]'))return;
    if(black){if(e.key==='Escape')blackout(false);return;}
    if(features.history && (e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();
      if(e.shiftKey)redo.click();else undo.click();
    }
  };
  document.addEventListener('keydown',keys);
  activate.onclick=()=>blackout(true);
  overlay.onclick=()=>blackout(false);
  overlay.oncontextmenu=e=>{e.preventDefault();blackout(false);};
  return {blackout,busy:()=>black||!!drag,
    resume(){live=true;},
    suspend(){live=false;blackout(false,true);},
    dispose(){
      disposed=true;blackout(false,true);
      if(photo)URL.revokeObjectURL(photo);
      document.removeEventListener('keydown',keys);overlay.remove();
    }};
}
