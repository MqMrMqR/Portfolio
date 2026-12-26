// Captured in the iOS app. Only fetch a clip when its chapter is played.
const root='projects/ios/';
const chapters=[
  {label:'Feed', clip:'feed', description:'A swipe reveals the next photo. A double tap adds a like.',
    stills:[['Home','home'],['Photo 2','home-second'],['Story','story']]},
  {label:'Inbox', clip:'inbox', description:'A scroll through the primary inbox, from Notes to a conversation.',
    stills:[['Primary','inbox'],['Chats','inbox-scrolled'],['Notes map','notes-map']]},
  {label:'Messages', clip:'dm', description:'A message and reply from both sides of the same conversation.',
    stills:[['Orbit','thread-orbit'],['Luna','thread-luna']]},
  {label:'Profile', clip:'profile', description:'Switching between Orbit and Luna from the profile menu.',
    stills:[['Profile','profile'],['Grid','profile-grid'],['Accounts','account-switcher']]},
  {label:'Explore', clip:'explore', description:'A post opens from the grid and closes back into Explore.',
    stills:[['Explore grid','explore']]},
  {label:'Reels', clip:'reels', description:'The comments slide up over a Reel while it keeps playing.',
    stills:[['Reel','reels'],['Comments','reels-comments']]}
];

export function phoneDemo(hero,options,schedule){
  hero.classList.add('phone-lab');
  const $=s=>hero.querySelector(s);
  const tabs=$('.demo-controls');
  const copy=$('.project-copy');
  $('.project-title').textContent='Inside the app';
  tabs.setAttribute('role','group');
  tabs.setAttribute('aria-label','App sections');
  copy.insertAdjacentHTML('beforeend',
    '<div class="clip-player"><button type="button" class="play-capture">Play clip</button>'+
    '<input type="range" min="0" max="1" step=".01" value="0" aria-label="Recording position">'+
    '<span class="clip-time"></span></div>'+
    '<div class="still-list" role="group" aria-label="Screenshots"></div>'+
    '<small class="project-note">iPhone 16 Pro · <a href="projects/ios/credits.html" target="_blank" rel="noopener">Media credits</a></small>');
  hero.insertAdjacentHTML('beforeend',
    '<div class="screen-dock"><div class="ios-capture"><img alt="" draggable="false" width="1206" height="2622"></div></div>'+
    '<dialog class="screen-modal" aria-label="Enlarged iPhone preview">'+
    '<button type="button" class="screen-close" aria-label="Close enlarged preview">×</button></dialog>');
  const dock=$('.screen-dock'),screen=$('.ios-capture'),img=$('.ios-capture img');
  const dialog=$('.screen-modal'),player=$('.clip-player'),play=$('.play-capture');
  const stills=$('.still-list'),seek=$('.clip-player input'),time=$('.clip-time');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let chapter,video,still,playing=false,active=false,disposed=false,failed=false;

  function button(parent,label,run){
    const b=document.createElement('button');
    b.type='button';
    b.textContent=label;
    b.onclick=run;
    parent.append(b);
    return b;
  }
  const buttons=chapters.map(item=>button(tabs,item.label,()=>select(item)));
  const seconds=n=>'0:'+String(Math.round(n)).padStart(2,'0');

  function progress(){
    const duration=video?.duration;
    const ready=Number.isFinite(duration)&&!video.hidden;
    seek.disabled=!ready;
    seek.max=ready?duration:1;
    seek.value=ready?video.currentTime:0;
    seek.style.setProperty('--elapsed',(100*seek.value/seek.max)+'%');
    time.textContent=failed?'Unavailable':ready?seconds(video.currentTime)+' / '+seconds(duration):playing?'Loading…':'';
    seek.setAttribute('aria-valuetext',ready?time.textContent:'Recording stopped');
  }
  function sync(){
    play.textContent=playing?'Pause':video?.ended&&!video.hidden?'Replay':failed?'Retry':'Play clip';
    play.classList.toggle('playing',playing);
    Array.from(stills.children).forEach((b,i)=>b.setAttribute('aria-pressed',String(still===i)));
    progress();
  }
  function stop(){
    playing=false;
    video?.pause();
    sync();
  }
  let requested=0;
  function snapshot(index){
    stop();
    still=index;
    if(video)video.hidden=true;
    const [label,name]=chapter.stills[index];
    const sequence=++requested;
    const source=root+name+'.webp';
    const alt=chapter.label+' · '+label+' in Instagram replica for iOS';
    if(!img.hasAttribute('src')){
      img.src=source;
      img.alt=alt;
    }else{
      const next=new Image();
      next.src=source;
      next.decode().then(()=>{
        if(disposed||sequence!==requested)return;
        img.src=source;
        img.alt=alt;
        if(!reduce.matches)img.animate([{opacity:.38},{opacity:1}],{duration:205,easing:'ease-out'});
      }).catch(()=>{if(sequence===requested&&!disposed){img.alt=alt;img.src=source;}});
    }
    sync();
  }
  function release(){
    const old=video;
    video=null;
    if(!old)return;
    old.pause();
    old.removeAttribute('src');
    old.load();
    old.remove();
  }
  function makeVideo(){
    const clip=document.createElement('video');
    clip.hidden=true;
    clip.muted=true;
    clip.playsInline=true;
    clip.disablePictureInPicture=true;
    clip.setAttribute('aria-label',chapter.description);
    clip.onplaying=()=>{
      if(clip!==video||!playing)return;
      if(clip.hidden&&!reduce.matches)clip.animate([{opacity:0},{opacity:1}],{duration:210,easing:'ease-out'});
      clip.hidden=false;
      still=null;
      sync();
    };
    clip.ontimeupdate=()=>{if(clip===video)progress();};
    clip.onended=()=>{if(clip===video)stop();};
    clip.onerror=()=>{
      if(clip!==video)return;
      failed=true;
      snapshot(0);
    };
    screen.append(clip);
    clip.src=root+chapter.clip+'.mp4';
    return clip;
  }
  async function start(){
    if(!active||disposed||document.hidden)return;
    if(failed){release();failed=false;}
    const clip=video??=makeVideo();
    if(clip.hidden&&clip.currentTime)clip.currentTime=0;
    playing=true;
    sync();
    try{await clip.play();}
    catch(error){
      if(clip===video&&error.name!=='AbortError')stop();
    }
  }
  function select(item){
    if(item===chapter)return;
    stop();
    release();
    failed=false;
    chapter=item;
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(chapters[i]===item)));
    $('.project-description').textContent=item.description;
    stills.replaceChildren();
    item.stills.forEach(([label],i)=>button(stills,label,()=>snapshot(i)));
    snapshot(0);
    if(!reduce.matches&&!navigator.connection?.saveData)start();
  }
  play.onclick=()=>playing?stop():start();
  seek.oninput=()=>{if(video&&!seek.disabled)video.currentTime=Number(seek.value);};

  if(options.zoom){
    const enlarge=button(screen,'',()=>{
      dialog.prepend(screen);
      dialog.append(player);
      dialog.showModal();
      if(playing)start();
      schedule();
    });
    enlarge.className='screen-zoom';
    enlarge.setAttribute('aria-label','Enlarge app preview');
    $('.screen-close').onclick=()=>dialog.close();
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    dialog.onclose=()=>{
      if(disposed)return;
      dock.append(screen);
      stills.before(player);
      if(playing)start();
      schedule();
    };
  }
  const onReduce=()=>{if(reduce.matches)stop();};
  const onHidden=()=>{if(document.hidden)stop();};
  document.addEventListener('visibilitychange',onHidden);
  reduce.addEventListener('change',onReduce);
  return {
    busy:()=>dialog.open,
    resume(){active=true;if(!chapter)select(chapters[0]);},
    suspend(){active=false;stop();if(dialog.open)dialog.close();},
    dispose(){
      disposed=true;
      document.removeEventListener('visibilitychange',onHidden);
      reduce.removeEventListener('change',onReduce);
      if(dialog.open)dialog.close();
      release();
    }
  };
}
