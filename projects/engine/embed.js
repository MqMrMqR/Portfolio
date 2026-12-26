'use strict';
(() => {
  if(parent===window)return;
  const send=(type,fields={})=>parent.postMessage({mqr:true,type,...fields},location.origin);
  let timer, running=false, token=0, down;
  function stop(){
    token++;
    clearTimeout(timer);
    down?.classList.remove('guide','down');
    running=false;
  }
  function report(){
    const s=calculator.cas;
    send('screen',{step:s?.step??-1,total:s?.steps?.length||0,
      ready:!!s?.answers, busy:!!s?.busy, error:!!s?.error,
      label:s?.steps?.[s?.step]?.title||''});
  }
  new MutationObserver(report).observe(readout,{subtree:true,characterData:true,childList:true});
  function manual(){
    if(running) {stop();send('manual');}
    send('input');
  }
  for(const event of ['pointerdown','keydown','paste']) document.addEventListener(event,manual,true);
  function tap(id,guided=false) {
    const btn=buttons.get(id);
    if(!btn)return;
    down?.classList.remove('guide','down');
    down=btn;
    if(guided)btn.classList.add('guide');
    btn.classList.add('down');
    press(id);
    setTimeout(()=>btn.classList.remove('guide','down'),guided?375:100);
  }
  function guide(n){
    stop();
    const rev=token;
    running=true;
    calculator.cancelCas();
    calculator=editions.MqR=new MqRCalculator();
    paint();
    const keys=['mode','4','2','calc','sq','−',...String(n*n),'='];
    function play(){
      if (rev!==token) return;
      const id=keys.shift();
      if(id) {
        tap(id,true);
        send('guide',{key:buttons.get(id).getAttribute('aria-label')});
        timer=setTimeout(play,495);
      } else if(calculator.cas?.busy) {
        send('guide',{key:'Solving…'});
        timer=setTimeout(play,150);
      } else {
        if(calculator.cas?.answers)tap('calc');
        running=false;
        send('done');
        report();
      }
    }
    play();
  }
  window.addEventListener('message',e=>{
    if(e.source!==parent || e.origin!==location.origin || !e.data?.mqr)return;
    const {op,value}=e.data;
    if(op==='guide' && Number.isInteger(value) && value>0 && value<=12) guide(value);
    if(['coverHit','touchKey','repeatKey'].includes(op)){
      // Hit-test in the sandbox before the outer layout expands, including touch layouts.
      if(value && Number.isFinite(value.x) && Number.isFinite(value.y)){
        const key=document.elementFromPoint(value.x*innerWidth,value.y*innerHeight)?.closest('#keys button');
        if(key && buttons.get(key.dataset.key)===key){
          const id=key.dataset.key;
          const repeatable=['left','right','up','down','del'].includes(id);
          if(op==='repeatKey'&&!repeatable)return;
          if(op==='coverHit')tap(id);
          else {
            manual();
            press(id);
            key.classList.add('down');
            setTimeout(()=>key.classList.remove('down'),100);
          }
        }
      }
      if(op==='coverHit')send('coverReady');
    }
    if(op==='press')document.body.classList.toggle('press',value===true);
    if(op==='stop')stop();
    if(op==='next'||op==='prev'){stop();tap(op==='next'?'down':'up');report();}
    if(op==='power') {
      stop();
      if(calculator.on){press('shift');press('ac');if(calculator.on){calculator.off();powerTransition(true);paint();}}
      else press('on');
      send('power',{on:calculator.on});
    }
    if(op==='key' && typeof value==='string' && (Object.hasOwn(keyboard,value) || /^[0-9.+*/()=\-xy^]$/.test(value))){
      document.dispatchEvent(new KeyboardEvent('keydown',{key:value,bubbles:true}));
      setTimeout(()=>document.dispatchEvent(new KeyboardEvent('keyup',{key:value,bubbles:true})),125);
    }
  });
  send('ready');
})();
