export function calculatorDemo(hero,cover,schedule,open) {
  const $=s=>hero.querySelector(s);
  hero.classList.add('lab-calculator');
  $('.project-title').textContent='Try the calculator';
  const help=$('.project-description');
  help.textContent='Use the keypad or your keyboard. Press MODE then 4 for symbolic algebra.';
  const bar=$('.demo-controls');
  bar.innerHTML='<button type="button" class="power">On / Off</button>';
  const screen=document.createElement('iframe');
  screen.title='Interactive MqR Calculator';
  screen.className='live-calculator';
  screen.setAttribute('sandbox','allow-scripts');
  screen.src='projects/engine/index.html?edition=MqR&v=4';
  const post=(op,value)=>screen.contentWindow?.postMessage({mqr:true,op,value},'*');
  let loaded=false,running=false,number=1,expected,active=true;
  const pendingKeys=[];
  let pendingHit,hitTimer;
  function enterKeypad(){
    clearTimeout(hitTimer);
    if(!pendingHit)return;
    pendingHit=null;
    if(hero.classList.contains('calc-cover')&&!hero.closest('[hidden],[inert]'))open();
  }
  hero.tabIndex=-1;
  const prevent=matchMedia('(prefers-reduced-motion: reduce)');
  const display = document.createElement('div');
  display.className='lesson';
  display.setAttribute('aria-live','polite');
  $('.project-copy').append(display);
  function action(text,fn) {
    const button=document.createElement('button');
    button.type='button';
    button.textContent=text;
    button.onclick=fn;
    bar.insertBefore(button,$('.power'));
    return button;
  }
  function stop(){
    post('stop');
    running=false;
    if(tour)tour.textContent='Show steps';
    schedule();
  }
  function guide(n){
    if(!loaded)return;
    if(running){stop();display.textContent='Paused. Continue using the keys or replay the example.';return;}
    expected=null;
    number=n;
    display.textContent='Factor X² − '+n*n;
    help.textContent='Follow the highlighted keys. Use the calculator at any time to take over.';
    if(tour)tour.textContent='Stop';
    running=true;
    post('guide',n);
    schedule();
  }
  const tour = action('Show steps',()=>guide(number));
  function randomNumber(){
    return ((number-1+1+Math.floor(Math.random()*8))%9)+1;
  }
  {
    action('Random equation',()=>{ if(running)stop();guide(randomNumber()); });
    action('Challenge',()=>{
      stop();
      const a=2+Math.floor(Math.random()*12), b=2+Math.floor(Math.random()*9), c=1+Math.floor(Math.random()*20);
      expected=a*b+c;
      help.textContent='Solve it on the calculator, then check your answer.';
      display.innerHTML='<form class="math-quiz"><label><span></span><input inputmode="numeric" type="number" required aria-label="Answer"></label><button>Check</button></form><span role="status"></span>';
      $('.math-quiz span').textContent=a+' × '+b+' + '+c+' = ';
      $('.math-quiz').onsubmit=e=>{
        e.preventDefault();
        const correct=$('.math-quiz input').valueAsNumber===expected;
        $('.lesson [role=status]').textContent=correct?'Correct. Try another challenge.':'Try multiplying first.';
      };
    });
  }
  $('.power').onclick=()=>{stop();post('power');};
  function loading() {
    display.textContent='Loading keypad…';
    screen.setAttribute('aria-busy','true');
    for(const btn of bar.children)btn.disabled=true;
    return setTimeout(()=>{
      display.textContent='Keypad unavailable. ';
      const retry=document.createElement('button');
      retry.type='button';
      retry.textContent='Retry';
      retry.onclick=()=>{boot=loading();screen.src=screen.src;};
      display.append(retry);
    },15000);
  }
  let boot=loading();
  function onMessage(e) {
    if(e.source!==screen.contentWindow || e.origin!=='null' || !e.data?.mqr)return;
    const d=e.data;
    if(d.type==='ready') {
      loaded=true;
      clearTimeout(boot);
      display.textContent='';
      screen.removeAttribute('aria-busy');
      for(const btn of bar.children)btn.disabled=false;
      post('press',!prevent.matches);
      if(pendingHit)post('coverHit',pendingHit);
      for(const key of pendingKeys.splice(0))post('key',key);
      return;
    }
    if(d.type==='coverReady'){enterKeypad();return;}
    if(!active)return;
    if(d.type==='input')schedule();
    if(d.type==='manual'){stop();display.textContent='Manual input';}
    if(d.type==='guide')display.textContent='X² − '+number*number+'   ·   '+d.key;
    if(d.type==='done')stop();
    if(d.type==='power' && expected===null) display.textContent=d.on?'Ready':'Display off';
    if(d.type==='screen' && expected==null && !running) {
      if(d.total && d.step>=0){
        if (!display.querySelector('.step-caption')) {
          display.innerHTML='<button type="button" aria-label="Previous step">←</button><span class="step-caption"></span><button type="button" aria-label="Next step">→</button>';
        }
        $('.lesson span').textContent=(d.step+1)+' / '+d.total+' · '+d.label;
        const [back,next]=display.querySelectorAll('button');
        back.disabled=d.step===0;
        next.disabled=d.step===d.total-1;
        back.onclick=()=>post('prev');
        next.onclick=()=>post('next');
        help.textContent='Read each step on the LCD. Press CALC to return to the result.';
      }else if(d.error)display.textContent='Press AC and try again.';
      else if(!d.busy && !d.ready){display.textContent='';help.textContent='Use the keypad or your keyboard. Press MODE then 4 for symbolic algebra.';}
      else if(d.ready)display.textContent='Press CALC to review the steps.';
    }
  }
  function onKey(e){
    if(!active||hero.closest('[hidden]')||document.querySelector('dialog[open]')||e.altKey||e.metaKey||e.ctrlKey||
       e.target.closest('input,textarea,select,[contenteditable]')||
       (e.key==='Enter' && e.target.closest('button,a'))||!/^([0-9.+*/()=\-xy^]|Backspace|Enter|Delete|Escape)$/.test(e.key))return;
    e.preventDefault();
    // After a navigation click, typing a digit should hand Enter to the keypad.
    if(e.target!==hero)hero.focus({preventScroll:true});
    if(loaded)post('key',e.key);
    else if(pendingKeys.length<32)pendingKeys.push(e.key);
  }
  window.addEventListener('message',onMessage);
  document.addEventListener('keydown',onKey);
  const lesson=hero.querySelector('.project-copy');
  const front=cover.querySelector('.project-copy');
  hero.prepend(front);
  const machine=document.createElement('div');
  machine.className='machine';
  const overlay=document.createElement('button');
  overlay.className='open-calc';
  overlay.type='button';
  overlay.setAttribute('aria-label','Try this calculator');
  overlay.title='Try this calculator';
  overlay.onclick=e=>{
    if(!e.detail)return open();
    if(pendingHit)return;
    // Offset coordinates are in the untransformed overlay, exactly the size of the frame.
    pendingHit={x:e.offsetX/overlay.clientWidth,y:e.offsetY/overlay.clientHeight};
    if(loaded)post('coverHit',pendingHit);
    hitTimer=setTimeout(enterKeypad,loaded?550:3500);
  };
  // Keep pointer hit-testing in one coordinate space while the frame changes size.
  // A mouse presses immediately. Touch waits for a tap or a deliberate hold so
  // scrolling over the sandbox never types a digit.
  const touchPad=document.createElement('div');
  touchPad.className='calc-touchpad';
  touchPad.setAttribute('aria-hidden','true');
  let held,repeat;
  function release(){
    clearTimeout(repeat);
    held=null;
  }
  touchPad.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0){release();return;}
    const box=touchPad.getBoundingClientRect();
    const point={x:(e.clientX-box.left)/box.width,y:(e.clientY-box.top)/box.height};
    if(e.pointerType==='mouse')screen.focus({preventScroll:true});
    held={point,x:e.clientX,y:e.clientY};
    touchPad.setPointerCapture(e.pointerId);
    if(e.pointerType==='mouse'){
      post('touchKey',point);
      held.pressed=true;
    }
    repeat=setTimeout(function hold(){
      if(!held.pressed)post('touchKey',point);
      else post('repeatKey',point);
      held.pressed=true;
      repeat=setTimeout(hold,104);
    },460);
  };
  touchPad.onpointermove=e=>{
    if(held && Math.hypot(e.clientX-held.x,e.clientY-held.y)>8)release();
  };
  touchPad.onpointerup=()=>{
    if(held&&!held.pressed)post('touchKey',held.point);
    release();
  };
  touchPad.onpointercancel=touchPad.onlostpointercapture=release;
  window.addEventListener('blur',release);
  machine.append(screen,overlay,touchPad);
  hero.append(machine);
  function present(inDemo,animate){
    const moving=animate&&!prevent.matches;
    const before=moving?getComputedStyle(machine).transform:null;
    const oldHeight=moving?machine.offsetHeight:0;
    const fromBox=moving?machine.getBoundingClientRect():null;
    machine.getAnimations().forEach(animation=>animation.cancel());
    active=inDemo;
    lesson.hidden=!inDemo;
    front.hidden=inDemo;
    hero.classList.toggle('project-demo',inDemo);
    hero.classList.toggle('calc-cover',!inDemo);
    screen.inert=!inDemo;
    overlay.hidden=inDemo;
    touchPad.hidden=!inDemo;
    if(moving){
      const copy=inDemo?lesson:front;
      const scale=oldHeight/machine.offsetHeight;
      if(Number.isFinite(scale) && scale>0){
        // On narrow screens the keypad changes grid rows. Keep its centre
        // continuous while rotating and scaling to the live input position.
        const toBox=machine.getBoundingClientRect();
        const x=fromBox.left-toBox.left+(fromBox.width-toBox.width)/2;
        const y=fromBox.top-toBox.top+(fromBox.height-toBox.height)/2;
        const from='translate('+x+'px,'+y+'px) '+(before==='none'?'':before)+' scale('+scale+')';
        machine.animate([{transform:from},{transform:getComputedStyle(machine).transform}],
          {duration:465,easing:'cubic-bezier(.21,.79,.25,1)'});
      }
      copy.animate([{opacity:0,translate:'0 9px'},{opacity:1,translate:'0 0'}],{duration:330,easing:'ease-out'});
    }
  }
  return {
    present,busy:()=>running,
    suspend(){release();clearTimeout(hitTimer);pendingHit=null;active=false; if(running){stop();display.textContent='Press Show steps to start again.';}},
    resume(){active=true;},
    dispose(){window.removeEventListener('blur',release);release();clearTimeout(hitTimer);clearTimeout(boot);window.removeEventListener('message',onMessage);document.removeEventListener('keydown',onKey);}
  };
}
