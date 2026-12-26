import { drive } from './road.js?v=177a16fdb461';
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
  game:'<canvas width="960" height="540" aria-hidden="true"></canvas><div class="game-hud"><b>P 01 / 12</b><b>02:17.89</b><strong>184 <small>km/h</small></strong></div>',
  desktop:'<div class="desktop-wall"></div><div class="desktop-window"><b>Documents</b><span>Projects</span><span>Invoices</span><span>Personal</span></div><div class="desktop-task"><i></i><i></i><i></i><i></i><time>12:45</time></div>'
};

export function blackoutControl(site,schedule){
  const layer=document.createElement('button');
  layer.type='button';
  layer.className='blackout-layer';
  layer.innerHTML='<span>Click or press <kbd>Esc</kbd> to exit<small>Matte hides the cursor in the desktop app.</small></span>';
  layer.hidden=true;
  site.append(layer);
  let previous,fx,active=false;
  const blocked=[];
  function close(){
    if(!active)return;
    active=false;
    for(const node of blocked.splice(0))node.inert=false;
    previous?.focus?.({preventScroll:true});
    transition(layer,fx,false,()=>{if(!active)layer.hidden=true;});
    schedule();
  }
  layer.onclick=close;
  layer.oncontextmenu=e=>{e.preventDefault();close();};
  document.addEventListener('keydown',e=>{
    if(active&&e.key==='Escape'){e.preventDefault();close();}
  });
  return {active:()=>active,close,show(effect='Fade'){
    if(active)return;
    previous=document.activeElement;
    fx=effect;
    active=true;
    for(const node of site.children)if(node!==layer&&!node.inert){blocked.push(node);node.inert=true;}
    layer.hidden=false;
    layer.focus({preventScroll:true});
    transition(layer,fx,true);
    schedule();
  }};
}

export function matteDemo(hero,blackout,schedule,options){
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
  let maskFX='Zoom',blackFX='Fade',photo,serial=0,live=true,stopRoad,drag,raw=false,disposed=false;
  let masks=[],selected,editSnapshot;
  const past=[],future=[];
  const nodes=new Map();
  {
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
  {env.add(new Option('Game HUD','game'));env.add(new Option('Desktop','desktop'));}
  function drawScene(){
    stopRoad?.();
    stopRoad=null;
    scene.className='scene scene-'+env.value;
    scene.style.backgroundImage='';
    scene.innerHTML=scenes[env.value]||'';
    if(env.value==='game'&&live)stopRoad=drive(scene);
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
  const limit=4;
  const quick=[];
  if(options.presets){
    const row=document.createElement('div');
    row.className='quick-masks';
    row.setAttribute('role','group');
    row.setAttribute('aria-label','Quick masks');
    row.innerHTML='<span>Quick masks</span><small aria-live="polite"></small>';
    for(const [label,slots] of [
      ['Scoreboard',[['score',.03,.03,.26,.13]]],
      ['Cinema bars',[['top',0,0,1,.12],['bottom',0,.88,1,.12]]]
    ]){
      const button=document.createElement('button');
      button.type='button';
      button.textContent=label;
      // Keep a moved, recolored or locked preset. Restore only the missing parts.
      const missing=()=>slots.filter(([part])=>!masks.some(m=>m.part===part));
      button.onclick=()=>{
        const parts=missing();
        if(raw||drag||!parts.length||parts.length+masks.length>limit)return;
        const additions=parts.map(([part,x,y,w,h])=>({part,x,y,w,h}));
        insertMasks(additions);
      };
      quick.push(()=>{
        const count=missing().length;
        const full=masks.length+count>limit;
        button.disabled=!count||full||raw;
        button.classList.toggle('added',!count);
        button.title=!count?'Already added':raw?'Return to After to edit':full?
          'Requires '+count+' open mask slots':'Add '+label.toLowerCase();
        button.setAttribute('aria-label',label+' · '+button.title);
        row.querySelector('small').textContent=masks.length+' / '+limit;
      });
      row.append(button);
    }
    $('.motion-picks').before(row);
  }
  function snapshot(){return JSON.stringify({masks,selected:selected?.id});}
  function remember(before){
    if(!before||before===snapshot())return;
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
    const rgb=parseInt(m.color.slice(1),16);
    const light=((rgb>>16)*.299+((rgb>>8)&255)*.587+(rgb&255)*.114)>153;
    el.style.setProperty('--mask-text',light?'#000a':'#fffa');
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
    add.disabled=raw||masks.length>=limit;
    for(const update of quick)update();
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
        el.title='No borders or labels in the desktop app';
        el.setAttribute('aria-label','Mask '+m.id+'. Drag or use arrows to move. Double-click to lock. No border in the desktop app.');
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
  function insertMasks(slots){
    if(raw||drag||masks.length+slots.length>limit)return;
    const before=snapshot();
    const additions=slots.map(slot=>({...slot,id:++serial,color:'#000000',opacity:100,locked:false}));
    masks.push(...additions);
    selected=additions[0];
    render();
    remember(before);
    for(const m of additions)transition(nodes.get(m.id),maskFX,true);
  }
  add.onclick=()=>insertMasks([{x:[.36,.13,.58,.34][masks.length],
    y:[.37,.16,.56,.64][masks.length],w:.28,h:.26}]);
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
      {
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
  const keys=e=>{
    if(!live||document.querySelector('dialog[open]')||blackout.active())return;
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
      e.preventDefault();
      if(e.shiftKey)redo.click();else undo.click();
    }
  };
  document.addEventListener('keydown',keys);
  activate.onclick=()=>blackout.show(blackFX);
  return {blackFX:()=>blackFX,busy:()=>!!drag,
    resume(){live=true;if(env.value==='game'&&!stopRoad)drawScene();},
    suspend(){live=false;stopRoad?.();stopRoad=null;},
    dispose(){
      disposed=true;stopRoad?.();
      if(photo)URL.revokeObjectURL(photo);
      document.removeEventListener('keydown',keys);
    }};
}
