const users=['_wp1','alex.studio'];
const photos=['Home.png','Matte-Key.webp','Calculator.png'];
const captions=['After dark.','One key to black out the screen.','A closer look at MqR Calculator.'];
const views=['Feed','Messages','Profile'];
const info=[
  'Tap a story, swipe the photos or double-tap to like. Switch accounts to see the same post from the other side.',
  'Send a message, then switch accounts to reply. This conversation stays in this preview.',
  'Choose a photo to open it in the feed. Switch accounts to see the other profile.'
];
const paths={
  Feed:'M3 10 12 3 21 10V21H15V14H9V21H3Z',
  Messages:'M21 11.5A9 9 0 0 1 7.8 19.4L3 21 4.2 16A9 9 0 1 1 21 11.5ZM8 13 11 10 14 13 17 10',
  Profile:'M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 6 0 0 1 16 0v2Z',
  Like:'M12 21 3.3 12.3C-2 6 6 0 12 6 18 0 26 6 20.7 12.3Z',
  Expand:'M4 9V4H9M15 4H20V9M20 15V20H15M9 20H4V15',
  Send:'M3 3 21 12 3 21 6 12ZM6 12H19'
};
const icon=name=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
const avatar=i=>'<img class="ig-face" src="profiles/'+(i?'youtube':'instagram')+'.webp" alt="">';
const media=(i,alt='')=>'<img draggable="false" class="ig-photo p'+i+'" src="projects/'+photos[i]+'" alt="'+alt+'">';

export function phoneDemo(hero,features,schedule){
  hero.classList.add('phone-lab');
  const $=s=>hero.querySelector(s);
  $('.project-title').textContent='Two sides, one phone';
  $('.demo-controls').innerHTML=views.map(name=>'<button type="button">'+name+'</button>').join('');
  const tabs=Array.from($('.demo-controls').children);
  hero.insertAdjacentHTML('beforeend','<div class="phone-dock"><div class="ig-phone" data-drag>'+
    '<header><button type="button" class="ig-swap" title="Switch accounts"></button>'+
    '<button type="button" class="ig-expand" aria-label="Expand phone">'+icon('Expand')+'</button></header>'+
    '<div class="ig-view"></div><nav aria-label="Phone preview">'+views.map(name=>'<button type="button" aria-label="'+name+'">'+icon(name)+'</button>').join('')+
    '</nav><div class="ig-story" hidden></div></div></div><dialog class="ig-modal" aria-label="Enlarged phone"></dialog>');
  const dock=$('.phone-dock'),phone=$('.ig-phone'),main=$('.ig-view'),story=$('.ig-story'),modal=$('.ig-modal');
  const swap=$('.ig-swap'),expand=$('.ig-expand'),nav=Array.from($('.ig-phone nav').children);
  let account=0,photo=0,page=0,storyTimer,tap=0;
  const draft=['',''];
  const liked=[new Set(),new Set()];
  const thread=[[1,'Which project is next?'],[0,'Matte. Try the orange key!']];
  function closeStory(){
    clearTimeout(storyTimer);
    story.hidden=true;
    main.inert=false;
    phone.querySelector('nav').inert=false;
    phone.querySelector('header').inert=false;
    schedule();
  }
  function openStory(i){
    clearTimeout(storyTimer);
    story.hidden=false;
    main.inert=true;
    phone.querySelector('nav').inert=true;
    phone.querySelector('header').inert=true;
    story.innerHTML='<div>'+media(i)+'</div><div class="ig-timer"><i></i></div><b>'+users[i%2]+'</b>'+
      '<button type="button" aria-label="Close story">×</button><button type="button" aria-label="Next story"></button>';
    const next=()=>i===2?closeStory():openStory(i+1);
    $('.ig-story button').onclick=closeStory;
    $('.ig-story button').focus({preventScroll:true});
    $('.ig-story button:last-child').onclick=next;
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)storyTimer=setTimeout(next,4400);
    schedule();
  }
  function feed(){
    const owner=photo%2;
    main.innerHTML='<div class="ig-stories">'+['Your story',users[1-account],'Projects'].map((s,i)=>
      '<button type="button"><span>'+(i===2?media(2):avatar(i?1-account:account))+'</span>'+s+'</button>').join('')+'</div>'+
      '<b class="ig-author">'+avatar(owner)+users[owner]+'</b>'+
      '<div class="ig-post">'+media(photo,captions[photo])+'<span aria-hidden="true">'+icon('Like')+'</span></div>'+
      '<div class="ig-postbar"><button type="button" aria-label="Like">'+icon('Like')+'</button>'+
      '<button type="button" aria-label="Open conversation">'+icon('Messages')+'</button>'+
      '<button type="button" aria-label="Previous photo">‹</button><small>'+(photo+1)+' / 3</small><button type="button" aria-label="Next photo">›</button></div>'+
      '<p><b>'+users[owner]+'</b> '+captions[photo]+'</p>';
    main.querySelectorAll('.ig-stories button').forEach((btn,i)=>btn.onclick=()=>openStory(i===2?2:i?1-account:account));
    const [like,chat,prev,next]=main.querySelectorAll('.ig-postbar button');
    const sync=()=>like.setAttribute('aria-pressed',String(liked[account].has(photo)));
    like.onclick=()=>{const set=liked[account];if(set.has(photo))set.delete(photo);else set.add(photo);sync();};
    sync();
    chat.onclick=()=>show(1);
    function change(dir){photo=(photo+3+dir)%3;tap=0;feed();}
    prev.onclick=()=>change(-1);
    next.onclick=()=>change(1);
    const post=$('.ig-post');
    let start;
    post.onpointerdown=e=>{start=e.clientX;post.setPointerCapture(e.pointerId);};
    post.onpointerup=e=>{
      if(start==null)return;
      const delta=e.clientX-start;
      start=null;
      if(Math.abs(delta)>32)return change(delta>0?-1:1);
      if(Date.now()-tap<365){
        liked[account].add(photo);sync();
        const heart=$('.ig-post span');
        heart.animate(matchMedia('(prefers-reduced-motion: reduce)').matches?[{opacity:1},{opacity:0}]:
          [{opacity:0,scale:'.65'},{opacity:1,scale:'1.1',offset:.22},{opacity:1,scale:'.94',offset:.7},{opacity:0,scale:'1'}],{duration:680});
        tap=0;
      } else tap=Date.now();
    };
    post.onpointercancel=()=>{start=null;};
  }
  function messages(){
    main.innerHTML='<b class="ig-author">'+avatar(1-account)+users[1-account]+'</b><div class="ig-thread" role="log"></div>'+
      '<form><input type="text" placeholder="Message…" maxlength="240" aria-label="Preview message" autocomplete="off">'+
      '<button aria-label="Send in preview">'+icon('Send')+'</button></form>';
    const list=$('.ig-thread'),input=$('.ig-view input');
    function draw(){
      list.replaceChildren();
      for(const [id,text] of thread){
        const row=document.createElement('p');
        row.dir='auto';
        row.textContent=text;
        if(id===account)row.className='mine';
        list.append(row);
      }
      list.scrollTop=list.scrollHeight;
    }
    draw();
    input.value=draft[account];
    input.oninput=()=>draft[account]=input.value;
    $('.ig-view form').onsubmit=e=>{
      e.preventDefault();
      if(!input.value.trim())return;
      thread.push([account,input.value.trim()]);
      if(thread.length>60)thread.shift();
      draft[account]=input.value='';
      draw();
      input.focus();
    };
  }
  function profile(){
    const posts=account?[1]:[0,2];
    main.innerHTML='<section>'+avatar(account)+'<strong>'+users[account]+'</strong><small>'+posts.length+' post'+(account?'':'s')+'</small></section>'+
      '<div class="ig-gallery">'+posts.map(i=>'<button type="button">'+media(i,captions[i])+'</button>').join('')+'</div>';
    main.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>{photo=posts[i];show(0);});
  }
  function show(index){
    closeStory();
    page=index;
    tap=0;
    $('.project-description').textContent=info[index];
    swap.innerHTML=avatar(account)+users[account]+' ⌄';
    swap.setAttribute('aria-label','Switch to '+users[1-account]);
    [...nav,...tabs].forEach((b,i)=>b.setAttribute('aria-pressed',String(i%3===page)));
    [feed,messages,profile][page]();
  }
  function restore(){
    dock.append(phone);
    expand.innerHTML=icon('Expand');
    expand.setAttribute('aria-label','Expand phone');
    schedule();
  }
  swap.onclick=()=>{account=1-account;show(page);};
  expand.hidden=!features.phoneZoom;
  expand.onclick=()=>{
    if(modal.open){modal.close();return;}
    modal.append(phone);
    expand.innerHTML='×';
    expand.setAttribute('aria-label','Shrink phone');
    modal.showModal();
    schedule();
  };
  modal.onclose=restore;
  modal.onclick=e=>{if(e.target===modal)modal.close();};
  const esc=e=>{if(!story.hidden && e.key==='Escape'){e.preventDefault();closeStory();}};
  document.addEventListener('keydown',esc);
  [...nav,...tabs].forEach((btn,i)=>btn.onclick=()=>show(i%3));
  show(0);
  function suspend(){if(modal.open)modal.close();closeStory();}
  return {busy:()=>!story.hidden||modal.open||main.querySelector('input')===document.activeElement,
    suspend,dispose(){suspend();document.removeEventListener('keydown',esc);}};
}
