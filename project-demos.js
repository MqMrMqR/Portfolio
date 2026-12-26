import {phoneDemo} from './phone-demo.js?v=7b717c97ea62';
import {matteDemo} from './matte-demo.js?v=7b717c97ea62';
import {calculatorDemo} from './calculator-demo.js?v=7b717c97ea62';
const screens = {
  instagram: [
    ['Home','Feed','Browse posts and stories from the accounts you create.'],
    ['Inbox','Messages','Write both sides of a conversation and switch between accounts.'],
    ['Profile','Profile','See your photos together on a local profile.']
  ],
  calculator: [
    ['Input','Start','Simplify (X³ − Y³) / (Y − X), where X ≠ Y.'],
    ['Flip','Flip signs','Factor the cubes. The first factor, X − Y, is the negative of the denominator.'],
    ['Cancel','Simplify','Cancel Y − X in the numerator and denominator. Keep the minus sign.'],
    ['Result','Result','Distribute the minus sign to get −X² − XY − Y². The original restriction X ≠ Y still applies.']
  ]
};

function walkthrough(hero,id) {
  const steps = screens[id];
  const calculator = id==='calculator';
  const tabs = hero.querySelector('.demo-controls');
  const frame = document.createElement('div');
  frame.className = 'demo-screen';
  const image = document.createElement('img');
  image.draggable = false;
  image.width = calculator ? 488 : 303;
  image.height = calculator ? 198 : 660;
  frame.append(image);
  hero.append(frame);
  function show(index) {
    const [file,name,text] = steps[index];
    hero.querySelector('h2').textContent = calculator ? 'Follow the algebra' : 'Inside the app';
    hero.querySelector('.project-description').textContent = text;
    image.src = 'projects/'+file+'.png';
    image.alt = calculator ? name+' on the calculator display. '+text : name+' screen in Instagram replica';
    Array.from(tabs.children).forEach((el,i)=>el.setAttribute('aria-pressed',String(i===index)));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) image.animate([{opacity:.38},{opacity:1}],{duration:220});
  }
  steps.forEach(([,name],i)=>{
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = name;
    button.onclick = ()=>show(i);
    tabs.append(button);
  });
  show(0);
}

export function renderDemo(panel,id,item,stage,schedule,features) {
  const hero = document.createElement('article');
  hero.className = 'project-hero project-demo';
  hero.innerHTML = '<div class="project-copy"><p class="project-label"></p><h2 class="project-title"></h2>'+
    '<p class="project-description" aria-live="polite"></p><div class="demo-controls"></div></div>';
  hero.querySelector('.project-label').textContent = item.title;
  panel.append(hero);
  if(id==='calculator' && features.liveCalc) return calculatorDemo(hero,features,schedule);
  if (id==='matte') return matteDemo(hero,stage,schedule,features);
  if(id==='instagram' && features.phoneDemo) return phoneDemo(hero,features,schedule);
  walkthrough(hero,id);
}
