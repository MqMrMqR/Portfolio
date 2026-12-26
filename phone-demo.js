// Original iOS screens and captures from the project's Preview directory.
const screens=[
  ['Feed','Home.png','See the floating tab bar, stories and photo carousel on the home screen.'],
  ['Inbox','Inbox.png','See the inbox with Notes, folders and direct messages.'],
  ['Profile','Profile.png','Explore the profile layout and photo grid.'],
  ['Explore','Explore.webp','Watch the grid change as you browse Explore.','Home.png'],
  ['Messages','InboxScroll.webp','Follow a scroll through the conversation list.','Inbox.png'],
  ['Reels','ReelComments.webp','See how the comments sheet moves over a playing Reel.','Profile.png']
];

export function phoneDemo(hero,options,schedule){
  hero.classList.add('phone-lab');
  const $=s=>hero.querySelector(s);
  $('.project-title').textContent='Inside the app';
  const tabs=$('.demo-controls');
  const dock=document.createElement('div');
  dock.className='screen-dock';
  const open=document.createElement('button');
  open.className='screen-zoom';
  open.type='button';
  open.setAttribute('aria-label','Enlarge app screenshot');
  const dialog=document.createElement('dialog');
  dialog.className='screen-modal';
  dialog.setAttribute('aria-label','Original iPhone screen');
  const close=document.createElement('button');
  close.type='button';
  close.textContent='×';
  close.setAttribute('aria-label','Close enlarged screen');
  close.onclick=()=>dialog.close();
  const img=new Image();
  img.draggable=false;
  img.className='ios-capture';
  dock.append(open);
  dialog.append(close);
  hero.append(dock,dialog);
  if(options.zoom){
    open.append(img);
    open.onclick=()=>{dialog.prepend(img);dialog.showModal();schedule();};
    dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
    dialog.onclose=()=>{open.append(img);schedule();};
  } else open.replaceWith(img);
  let current=0;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const play=document.createElement('button');
  play.type='button';
  play.className='play-capture';
  $('.project-copy').append(play);
  const note=document.createElement('small');
  note.className='project-note';
  $('.project-copy').append(note);
  const buttons=screens.map(([label],i)=>{
    const btn=document.createElement('button');
    btn.type='button';
    btn.textContent=label;
    btn.onclick=()=>show(i);
    tabs.append(btn);
    return btn;
  });
  function show(i,animate=!reduce.matches){
    current=i;
    const [label,file,desc,still]=screens[i];
    $('.project-description').textContent=desc;
    play.hidden=!still;
    const paused=still&&!animate;
    play.textContent=paused?'Play recording':'Stop recording';
    note.textContent=still?(paused?'Recording paused · Related still':'Original iOS recording'):'Original iOS screenshot';
    play.onclick=()=>show(i,!animate);
    img.src='projects/'+(paused?still:file);
    img.alt=paused?'Still from the app':label+' in Instagram replica for iOS';
    buttons.forEach((btn,n)=>btn.setAttribute('aria-pressed',String(n===i)));
    if(!reduce.matches)img.animate([{opacity:.3},{opacity:1}],{duration:200});
  }
  show(0);
  reduce.onchange=()=>show(current);
  return {
    busy:()=>dialog.open,
    suspend(){if(dialog.open)dialog.close();},
    dispose(){reduce.onchange=null;if(dialog.open)dialog.close();}
  };
}
