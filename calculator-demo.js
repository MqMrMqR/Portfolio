export function calculatorDemo(hero,features,schedule) {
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
  screen.src='projects/engine/index.html?edition=MqR';
  const post=(op,value)=>screen.contentWindow?.postMessage({mqr:true,op,value},'*');
  let loaded=false,running=false,number=1,expected,active=true;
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
  const tour = features.tutorial ? action('Show steps',()=>guide(number)) : null;
  function randomNumber(){
    return ((number-1+1+Math.floor(Math.random()*8))%9)+1;
  }
  if(features.challenge){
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
  function onMessage(e) {
    if(e.source!==screen.contentWindow || e.origin!=='null' || !e.data?.mqr)return;
    const d=e.data;
    if(d.type==='ready') {
      loaded=true;
      post('press',features.press&&!prevent.matches);
      return;
    }
    if(!active)return;
    if(d.type==='input')schedule();
    if(d.type==='manual'){stop();display.textContent='Manual input';}
    if(d.type==='guide')display.textContent='X² − '+number*number+'   ·   '+d.key;
    if(d.type==='done')stop();
    if(d.type==='power' && expected===null) display.textContent=d.on?'Ready':'Display off';
    if(d.type==='screen' && features.tutorial && expected==null && !running) {
      if(d.total && d.step>=0){
        display.innerHTML='<button type="button" aria-label="Previous step">←</button><span></span><button type="button" aria-label="Next step">→</button>';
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
       e.target.closest('input,textarea,select,button:focus-visible')||!/^([0-9.+*/()=\-xy^]|Backspace|Enter|Delete|Escape)$/.test(e.key))return;
    e.preventDefault();
    post('key',e.key);
  }
  window.addEventListener('message',onMessage);
  document.addEventListener('keydown',onKey);
  hero.append(screen);
  return {
    busy:()=>running,
    suspend(){active=false; if(running){stop();display.textContent='Press Show steps to start again.';}},
    resume(){active=true;},
    dispose(){window.removeEventListener('message',onMessage);document.removeEventListener('keydown',onKey);}
  };
}
