import { mountTemp } from './temp.js?v=5b935ffc7956';
import { bindTitleMotion, titleIntro } from './project-effects.js?v=5b935ffc7956';
import { motionVersion, fields, normalizeProjects, projects, homeIntros, titleIntros, titleMotions, projectTitleMotions } from './projects.js?v=5b935ffc7956';
import { cover, setTheme } from './showcase.js?v=5b935ffc7956';

export function projectEditor() {
  const list = document.querySelector('#project-fields');
  const autoplay = document.querySelector('#autoplay-projects');
  const surface = document.querySelector('#project-preview');
  bindTitleMotion(surface);
  bindTitleMotion(document.querySelector('#theme-preview'));
  const temp = mountTemp(document.querySelector('#temp-options'));
  const home = document.querySelector('#home-title-motion');
  function choices(select,items){
    for(const [key,label] of Object.entries(items))select.add(new Option(label,key));
  }
  const intro=document.querySelector('#home-title-intro');
  choices(intro,homeIntros);
  choices(home,{braces:'Interactive braces',...titleMotions});
  function previewHome(){
    document.querySelector('#edit-title-preview').dataset.titleMotion=home.value;
  }
  home.addEventListener('input',previewHome);
  let active;
  function read() {
    const data = { motionVersion, homeIntro:intro.value, homeMotion:home.value, temp:temp.read(), autoplay: autoplay.checked, order: [] };
    for (const row of list.children) {
      const id = row.dataset.id;
      data.order.push(id);
      const item = data[id] = { art:projects[id].art };
      for (const field of row.querySelectorAll('[data-key]')) {
        item[field.dataset.key] = field.type==='checkbox' ? field.checked : field.value;
      }
    }
    return data;
  }
  function preview() {
    const data = normalizeProjects(read());
    if (!data[active]) return;
    for (const row of list.children) {
      const id = row.dataset.id;
      const item = data[id];
      row.querySelector('strong').textContent = item.title;
      row.querySelector('small').textContent = item.enabled ? '' : 'Hidden';
      row.querySelector('.earlier').disabled = !row.previousElementSibling;
      row.querySelector('.later').disabled = !row.nextElementSibling;
    }
    setTheme(surface,active,data[active]);
    surface.replaceChildren(cover(active,data[active]));
    titleIntro(surface.querySelector('.project-title'),data[active].intro,data[active].motion);
  }
  function rowFor(id,item) {
    const row = document.createElement('details');
    row.name = 'project-settings';
    row.dataset.id = id;
    row.innerHTML = '<summary><strong></strong><small></small></summary>'+
      '<div class="project-order"><label class="check-row"><input type="checkbox" data-key="enabled"> Show on homepage</label>'+
      '<button class="earlier" type="button" aria-label="Move earlier">↑</button>'+
      '<button class="later" type="button" aria-label="Move later">↓</button></div>';
    row.querySelector('input').checked = item.enabled;
    row.ontoggle = ()=>{
      if (row.open && row.isConnected) { active=id; preview(); }
    };
    const move = direction=>{
      const sibling = direction<0 ? row.previousElementSibling : row.nextElementSibling;
      if (!sibling) return;
      if (direction<0) sibling.before(row);
      else sibling.after(row);
      active=id;
      row.dispatchEvent(new Event('input',{bubbles:true}));
      row.querySelector('summary').focus();
    };
    row.querySelector('.earlier').onclick = ()=>move(-1);
    row.querySelector('.later').onclick = ()=>move(1);
    for (const [key,[text,max]] of Object.entries(fields)) {
      const label = document.createElement('label');
      const input = document.createElement(key==='description' ? 'textarea':'input');
      if (key==='href' || key==='source') {
        input.type = 'url';
        input.pattern = key==='href' ? 'https://.+' : 'https://github\\.com/.+';
      }
      if (key==='description') input.rows=3;
      input.dataset.key = key;
      input.value = item[key];
      input.required = key!=='note';
      input.maxLength = max;
      label.append(text,input);
      row.append(label);
    }
    row.insertAdjacentHTML('beforeend','<label class="color-choice">Accent<input type="color" data-key="accent"></label>');
    row.querySelector('[data-key=accent]').value=item.accent;
    row.insertAdjacentHTML('beforeend','<label>Title motion<select data-key="motion"></select></label>');
    const motion=row.querySelector('[data-key=motion]');
    choices(motion,projectTitleMotions);
    motion.value=item.motion;
    row.insertAdjacentHTML('beforeend','<label>Title intro<select data-key="intro"></select></label>');
    const entrance=row.querySelector('[data-key=intro]');
    choices(entrance,titleIntros);
    entrance.value=item.intro;
    if (id==='matte') {
      row.insertAdjacentHTML('beforeend','<label>Matte slide cover<select data-key="art">'+
        '<option value="Matte-Key.webp">Keyboard</option><option value="Matte.webp">Laptop</option></select></label>');
      row.querySelector('[data-key=art]').value=item.art;
    }
    return row;
  }
  function show(value) {
    const data = normalizeProjects(value);
    active ||= data.order[0];
    home.value=data.homeMotion;
    intro.value=data.homeIntro;
    previewHome();
    temp.show(data.temp);
    autoplay.checked = data.autoplay;
    list.replaceChildren(...data.order.map(id=>rowFor(id,data[id])));
    list.querySelector('[data-id="'+active+'"]').open=true;
    preview();
  }
  list.addEventListener('input',e=>{active=e.target.closest('details').dataset.id;});
  return { show,read,preview };
}
