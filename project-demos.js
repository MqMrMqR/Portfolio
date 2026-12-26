import {phoneDemo} from './phone-demo.js?v=290f46af3d21';
import {matteDemo} from './matte-demo.js?v=290f46af3d21';
import {calculatorDemo} from './calculator-demo.js?v=290f46af3d21';

export function renderDemo(panel,id,item,blackout,schedule,options,front,open) {
  const hero = document.createElement('article');
  hero.className = 'project-hero project-demo';
  hero.innerHTML = '<div class="project-copy"><p class="project-label"></p><h2 class="project-title"></h2>'+
    '<p class="project-description" aria-live="polite"></p><div class="demo-controls"></div></div>';
  hero.querySelector('.project-label').textContent = item.title;
  panel.append(hero);
  if(id==='calculator') return calculatorDemo(hero,front,schedule,open);
  if (id==='matte') return matteDemo(hero,blackout,schedule,options);
  return phoneDemo(hero,options,schedule);
}
