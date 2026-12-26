export const groups = {
  'Home & navigation': {
    wide:'More space between name and accounts',
    progress:'30-second progress ring',
    previews:'Project thumbnails on hover',
    cinematic:'Cinematic transitions',
    pages:'Expanded horizontal dots',
    links:'Direct links to projects and demos',
    pointer:'A different cursor effect for each project',
    remember:'Keep demos in memory between slides',
    analytics:'Collect project engagement statistics'
  },
  'MqR Calculator': {
    mathScene:'Graph paper, equations and green title',
    mathTilt:'Interactive calculator cover',
    liveCalc:'Live 50-key calculator',
    tutorial:'Guided keys and step-by-step examples',
    challenge:'Random equations and challenges',
    press:'Key press and LCD animations'
  },
  Matte: {
    keyPress:'Press the orange key to try Blackout',
    shortcut:'Blackout keyboard shortcut',
    keyLight:'Key lighting and title reveal',
    scenes:'Game HUD and desktop environments',
    localImage:'Try a local background image',
    align:'Alignment guides and dimensions',
    motion:'Mask and blackout animation picker',
    compare:'Before and after',
    history:'Undo and redo',
    exitHint:'Temporary exit hint'
  },
  'Instagram replica': {
    phoneLight:'Phone depth, reflections and gradient',
    phoneDemo:'Interactive phone with stories, likes and chat',
    phoneZoom:'Expand the phone preview'
  }
};

export function tempSettings(input) {
  const result = {};
  for (const group of Object.values(groups)) {
    for (const key of Object.keys(group)) result[key]=input?.[key]!==false;
  }
  return result;
}

export function mountTemp(root) {
  const controls = {};
  for (const [group,items] of Object.entries(groups)) {
    const box=document.createElement('section');
    const heading=document.createElement('h3');
    heading.textContent=group;
    box.append(heading);
    for(const [key,name] of Object.entries(items)) {
      const label=document.createElement('label');
      const input=document.createElement('input');
      input.type='checkbox';
      input.id='temp-'+key;
      input.setAttribute('role','switch');
      controls[key]=input;
      label.append(name,input);
      box.append(label);
    }
    root.append(box);
  }
  function setAll(checked) {
    for(const input of Object.values(controls)) input.checked=checked;
    root.dispatchEvent(new Event('input',{bubbles:true}));
  }
  root.querySelector('[data-enable]').onclick=()=>setAll(true);
  root.querySelector('[data-disable]').onclick=()=>setAll(false);
  function dependencies(){
    for (const key of ['challenge','tutorial','press']) controls[key].closest('label').classList.toggle('subdued',!controls.liveCalc.checked);
    controls.phoneZoom.closest('label').classList.toggle('subdued',!controls.phoneDemo.checked);
  }
  root.addEventListener('input',dependencies);
  return {
    show(settings) {
      const values=tempSettings(settings);
      for(const [key,input] of Object.entries(controls)) input.checked=values[key];
      dependencies();
    },
    read:()=>Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.checked]))
  };
}
