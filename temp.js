export const groups = {
  'Matte': { presets:'Show quick-add buttons for scoreboard and cinema masks' },
  'Instagram replica': { zoom:'Enlarge iOS screenshots and recordings' }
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
  return {
    show(settings) {
      const values=tempSettings(settings);
      for(const [key,input] of Object.entries(controls)) input.checked=values[key];
    },
    read:()=>Object.fromEntries(Object.entries(controls).map(([key,input])=>[key,input.checked]))
  };
}
