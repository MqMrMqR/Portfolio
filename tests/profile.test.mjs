import test from 'node:test';
import {pointerStroke,cutSilk,kickEquation} from '../project-background.js';
import {normalizeProjects, projects, matteOrigin, projectHash, projectRoute, projectTopics} from '../projects.js';
import assert from 'node:assert/strict';
import { normalizeAppearance, titleText } from '../profile-appearance.js';
import { presetPalette, presetTextKeys, themePresets } from '../profile-themes.js';

test('text-only themes change title, intro, and social names without restyling surrounding elements', () => {
  const before = normalizeAppearance({ colors: { 'page-background': '#123456', 'nav-surface': '#234567' }, social: { github: { icon: '#345678' } } });
  const paper = themePresets.find(theme => theme.name === 'Paper');
  const next = presetPalette(paper, before, 'text');
  assert.equal(next.colors['page-background'], '#123456');
  assert.equal(next.colors['nav-surface'], '#234567');
  assert.equal(next.colors['trail-primary'], before.colors['trail-primary']);
  assert.equal(next.social.github.icon, '#345678');
  assert.equal(next.social.github.accent, before.social.github.accent);
  assert.notEqual(next.colors['name-text'], before.colors['name-text']);
  assert.notEqual(next.colors['name-text'], paper.colors['name-text']);
  assert.notEqual(next.colors['intro-text'], before.colors['intro-text']);
  assert.notEqual(next.social.github.label, before.social.github.label);
});

test('presets provide distinct complete light and dark palettes', () => {
  assert.equal(themePresets.length, 28);
  assert.equal(themePresets.filter(theme => theme.harmony).length, 12);
  assert.equal(new Set(themePresets.map(theme => theme.colors.panel)).size, themePresets.length);
  for (const theme of themePresets) {
    const normalized = normalizeAppearance(theme);
    assert.deepEqual(normalized.colors, theme.colors);
    assert.deepEqual(normalized.social, theme.social);
  }
});

const rgb = hex => hex.slice(1).match(/../g).map(channel => parseInt(channel, 16) / 255);
const luminance = channels => channels
  .map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4)
  .reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0);
const mix = (surface, accent, weight) => rgb(surface).map((value, index) =>
  value * (1 - weight) + rgb(accent)[index] * weight);

function assertContrast(theme, role, foreground, background, threshold = 4.5) {
  const fg = luminance(rgb(foreground));
  const bg = luminance(typeof background === 'string' ? rgb(background) : background);
  const ratio = (Math.max(fg, bg) + .05) / (Math.min(fg, bg) + .05);
  assert.ok(ratio >= threshold, `${theme} ${role}: ${ratio.toFixed(2)} below ${threshold}`);
}

test('researched palettes keep foregrounds readable on page, nav, and hover surfaces', () => {
  for (const { name, colors, social } of themePresets.filter(theme => theme.harmony)) {
    const { panel, 'nav-surface': nav } = colors;
    for (const key of presetTextKeys) assertContrast(name, key, colors[key], panel);
    assertContrast(name, 'Connect', colors['connect-text'], nav);
    assertContrast(name, 'Connect hover', colors['connect-hover'], mix(nav, colors['connect-hover'], .11));
    assertContrast(name, 'Wordmark hover', colors['wordmark-text'], mix(nav, colors['wordmark-text'], .12));
    assertContrast(name, 'Access', colors['access-text'], colors['access-fill']);
    assertContrast(name, 'Access hover', colors['access-text'], colors['access-hover']);
    assertContrast(name, 'Focus on page', colors['focus-color'], panel, 3);
    assertContrast(name, 'Focus on nav', colors['focus-color'], nav, 3);
    for (const [platform, roles] of Object.entries(social)) {
      const hover = mix(panel, roles.accent, .09);
      assertContrast(name, `${platform} handle`, roles.handle, panel);
      assertContrast(name, `${platform} label`, roles.label, panel);
      assertContrast(name, `${platform} label hover`, roles.label, hover);
      assertContrast(name, `${platform} icon hover`, roles.icon, hover, 3);
    }
  }
});

test('saved semicolon preference carries over to the configurable title ending', () => {
  const profile = { name: 'Ethan', handle: 'MqMr', appearance: normalizeAppearance(undefined, false) };
  assert.equal(titleText(profile), 'Ethan {MqMr}');
  profile.appearance = normalizeAppearance({ ending: { enabled: true, text: ' →', delay: 650 } }, false);
  assert.equal(titleText(profile), 'Ethan {MqMr} →');
  assert.equal(profile.appearance.ending.delay, 650);
});

test('the profile theme clamps spacing and delay, filters colors and keeps platform overrides separate', () => {
  const theme = normalizeAppearance({
    ending: { delay: -10 },
    wordSpacing: 200,
    handleGap: 28,
    colors: { 'name-text': '#AABBCC', 'alias-text': 'url(example.test)', bogus: '#abcdef' },
    social: { github: { icon: '#112233' }, discord: { accent: '#abcdef' } }
  });
  assert.equal(theme.ending.delay, 0);
  assert.equal(theme.wordSpacing, 45);
  assert.equal(theme.handleGap, 28);
  assert.equal(theme.colors['name-text'], '#aabbcc');
  assert.equal(theme.colors['alias-text'], normalizeAppearance().colors['alias-text']);
  assert.equal(Object.hasOwn(theme.colors, 'bogus'), false);
  assert.equal(theme.social.github.icon, '#112233');
  assert.equal(theme.social.discord.accent, '#abcdef');
  assert.notEqual(theme.social.discord.icon, theme.social.github.icon);
});

test('legacy design experiments do not override the current homepage design or its saved colors', () => {
  const appearance = normalizeAppearance({ astra: { grain: true, compactNav: false }, colors: { 'alias-text': '#112233' } });
  assert.equal(Object.hasOwn(appearance, 'astra'), false);
  assert.equal(appearance.colors['alias-text'], '#112233');
});

test('only supported wordmark motions persist with the profile', () => {
  for (const logoMotion of ['fade','flip','slide','spring','wipe','focus','still']) {
    assert.equal(normalizeAppearance({logoMotion}).logoMotion,logoMotion);
  }
  assert.equal(normalizeAppearance({logoMotion:'unknown'}).logoMotion,'fade');
});

test('page motion and footer text are bounded and safe for older profiles', () => {
  const defaults = normalizeAppearance();
  assert.equal(defaults.footer,'');
  assert.deepEqual(defaults.pageMotion,{style:'lift',duration:320});
  for (const style of ['off','lift','fade','reveal','glide','focus','zoom']) {
    assert.deepEqual(normalizeAppearance({pageMotion:{style,duration:490}}).pageMotion,{style,duration:490});
  }
  assert.deepEqual(normalizeAppearance({pageMotion:{style:'constructor',duration:980}}).pageMotion,{style:'lift',duration:650});
  assert.equal(normalizeAppearance({pageMotion:{duration:1}}).pageMotion.duration,140);
  assert.equal(normalizeAppearance({footer:'{name} · {year}'}).footer,'{name} · {year}');
  assert.equal(normalizeAppearance({footer:'a'.repeat(200)}).footer.length,96);
});

test('experimental effects are opt-in and shared background settings can be disabled', () => {
  assert.deepEqual(normalizeAppearance().effects, {
    typing:false,glow:false,tilt:false,arrow:false,ripple:false,dots:true,spotlight:true
  });
  const effects = {typing:true,glow:true,tilt:true,arrow:true,ripple:true,dots:false,spotlight:false};
  assert.deepEqual(normalizeAppearance({effects}).effects,effects);
  assert.deepEqual(normalizeAppearance({effects:{glow:'false',other:true}}).effects,normalizeAppearance().effects);
});


test('the carousel works with old profiles and keeps a stable order for partial edits', () => {
  const start = normalizeProjects();
  assert.deepEqual(start.order, ['instagram','calculator','matte']);
  assert.equal(start.autoplay, true);
  assert.ok(start.order.every(key=>start[key].enabled));
  const saved = normalizeProjects({
    order:['matte','matte','fake','constructor',['instagram']], autoplay:false,
    matte:{title:'Shade',art:'Matte.webp',accent:'#ec8a11'}, calculator:{enabled:false}
  },true);
  assert.deepEqual(saved.order,['matte','instagram','calculator']);
  assert.equal(saved.matte.title,'Shade');
  assert.equal(saved.matte.art,'Matte.webp');
  assert.equal(saved.calculator.enabled,false);
  assert.equal(saved.autoplay,false);
  assert.deepEqual(normalizeProjects(saved,true),saved);
});

test('project settings reject unsafe URLs on save and safely fall back on read', () => {
  for (const href of ['javascript:alert(0)','data:text/plain,x','http://example.org','https://name@example.org']) {
    assert.throws(()=>normalizeProjects({matte:{href}},true),/destination/);
    assert.equal(normalizeProjects({matte:{href}}).matte.href,projects.matte.href);
  }
  assert.throws(()=>normalizeProjects({calculator:{source:'https://github.com.example.org/'}},true),/github/);
  assert.throws(()=>normalizeProjects({instagram:{title:' '}},true),/project name/);
  const safe = normalizeProjects({instagram:{accent:['#abcdef'],art:'../private'}});
  assert.equal(safe.instagram.accent,projects.instagram.accent);
  assert.equal(safe.instagram.art,projects.instagram.art);
});

test('Temp keeps only new options and ignores obsolete project switches', () => {
  const saved=normalizeProjects({temp:{presets:false,analytics:false,liveCalc:false,other:true}},true);
  assert.deepEqual(saved.temp,{presets:false,zoom:true});
  assert.deepEqual(normalizeProjects(saved,true),saved);
});

test('carousel title effects are independent and older settings get project defaults', () => {
  const old=normalizeProjects({matte:{motion:'__proto__'},homeMotion:['float']});
  assert.deepEqual([old.homeMotion,...old.order.map(id=>old[id].motion)],['braces','wave','float','focus']);
  const custom=normalizeProjects({homeMotion:'still',instagram:{motion:'fade'},calculator:{motion:'focus'},matte:{motion:'settle'}});
  assert.deepEqual([custom.homeMotion,...custom.order.map(id=>custom[id].motion)],['still','fade','focus','settle']);
  assert.deepEqual(normalizeProjects(custom,true),custom);
});

test('only a fast stroke crossing an equation transfers velocity in the stroke direction', () => {
  const item={x:50,y:60,angle:0,phase:0,size:25,text:'sin θ',dx:0,dy:0};
  const swipe=(x,x2,y,ms)=>pointerStroke({x,y,time:0},{x:x2,y,time:ms});
  kickEquation(item,swipe(45,55,60,90),1);
  kickEquation(item,swipe(0,100,5,16),1);
  assert.equal(item.dx,0);
  kickEquation(item,swipe(100,0,60,30),1);
  assert.ok(item.dx<0 && item.dy===0);
  assert.equal(swipe(0,100,60,500),undefined);
});

test('a ribbon graze only cuts the touched part until a stroke crosses the remaining width', () => {
  const part={cuts:{},until:0};
  const section={x:0,y:0,nx:0,ny:30,spread:30,u:.5,t:.5};
  const points=[{},section,{}];
  const stroke=(y,y2)=>pointerStroke({x:0,y,time:0},{x:0,y:y2,time:50});
  assert.equal(cutSilk(part,points,stroke(-36,-17),1),undefined);
  assert.ok(part.cuts[1].high<0);
  assert.equal(cutSilk(part,points,stroke(-17,3),1.05),undefined);
  assert.equal(cutSilk(part,points,stroke(3,32),1.1),section);
});

test('the former live preset migrates only once, retaining edits in the new editor', () => {
  const old={instagram:{motion:'float'},calculator:{motion:'fade'},matte:{motion:'focus'}};
  const next=normalizeProjects(old);
  assert.deepEqual(next.order.map(id=>next[id].motion),['wave','float','focus']);
  const edited=normalizeProjects({...next,...old},true);
  assert.deepEqual(edited.order.map(id=>edited[id].motion),['float','fade','focus']);
  assert.equal(normalizeProjects({calculator:{motion:'tilt'}}).calculator.motion,'tilt');
});

test('equation momentum depends on velocity, direction and contact point', () => {
  function hit(y,duration){
    const item={x:80,y:50,angle:0,phase:0,halfWidth:52,size:32,dx:0,dy:0};
    const stroke=pointerStroke({x:0,y,time:0},{x:160,y,time:duration});
    kickEquation(item,stroke,0);
    return item;
  }
  const center=hit(50,40),lower=hit(60,40),upper=hit(40,40);
  assert.ok(center.dx>hit(50,95).dx && center.dx<2200);
  assert.ok(Math.abs(center.omega)<.001);
  assert.ok(upper.omega>0 && lower.omega<0);
  assert.equal(hit(76,25).dx,0);
  const rotated={x:80,y:50,phase:0,angle:Math.PI/2,halfWidth:52,size:32,dx:0,dy:0};
  kickEquation(rotated,pointerStroke({x:0,y:91,time:0},{x:160,y:91,time:40}),0);
  assert.ok(rotated.dx>0 && rotated.omega<0);
});

test('a diagonal slice connects adjacent sections, but separated nicks and old cuts do not', () => {
  const points=Array.from({length:35},(_,i)=>({x:(i-17)*5,y:0,nx:0,ny:40,spread:40,t:i/34,u:i/34}));
  const swipe=(x,y,a,b)=>pointerStroke({x,y,time:0},{x:a,y:b,time:80});
  const part={cuts:{},until:0};
  assert.equal(cutSilk(part,points,swipe(-50,-50,0,0),1),undefined);
  assert.ok(cutSilk(part,points,swipe(0,0,50,50),1.06));
  part.cuts={};
  assert.equal(cutSilk(part,points,swipe(-45,-50,-45,3),2),undefined);
  assert.equal(cutSilk(part,points,swipe(45,50,45,-3),2.04),undefined);
  assert.equal(cutSilk(part,points,swipe(-45,50,-45,-3),5),undefined);
  assert.equal(cutSilk({cuts:{},until:0},points,swipe(-70,0,70,0),5),undefined);
});

test('title intros have independent defaults, round-trip through the editor and reject invalid values', () => {
  const saved=normalizeProjects({homeIntro:'none',instagram:{motion:'wave',intro:'reveal'},matte:{intro:'wave'},calculator:{intro:'settle'}});
  assert.deepEqual([saved.homeIntro,...saved.order.map(id=>saved[id].intro)],['none','reveal','settle','wave']);
  assert.equal(saved.instagram.motion,'wave');
  assert.deepEqual(normalizeProjects(saved,true),saved);
  const invalid=normalizeProjects({homeIntro:'invalid',instagram:{intro:['wave']},matte:{intro:'__proto__'}});
  assert.deepEqual([invalid.homeIntro,...invalid.order.map(id=>invalid[id].intro)],['typing','auto','auto','auto']);
});

test('a deliberate return stroke works within the previous kick cooldown', () => {
  const item={x:50,y:60,angle:0,phase:0,size:25,text:'sin θ',dx:0,dy:0};
  const swipe=(x,x2)=>pointerStroke({x,y:60,time:0},{x:x2,y:60,time:30});
  kickEquation(item,swipe(0,100),1);
  assert.ok(item.dx>500);
  kickEquation(item,swipe(100,0),1.04);
  assert.ok(item.dx< -500);
  kickEquation(item,swipe(0,100),1.08);
  assert.ok(item.dx>500);
});

test('a stroke across all visible silk can end at the bottom edge', () => {
  const section={x:220,y:381,nx:0,ny:60,spread:60,u:.5,t:.5};
  const stroke=pointerStroke({x:220,y:306,time:0},{x:220,y:400,time:85});
  const cut=h=>cutSilk({cuts:{},until:0},[{},section,{}],stroke,1,600,h);
  assert.equal(cut(400),section);
  assert.equal(cut(490),undefined);
});

test('Vellayer upgrades stock Matte settings while keeping the same analytics key and owner choices',()=>{
  const saved=normalizeProjects({order:['matte'], matte:{...matteOrigin,art:'Matte.webp',motion:'wave',enabled:false}},true);
  assert.equal(saved.order[0],'matte');
  assert.equal(saved.matte.title,'Vellayer');
  assert.equal(saved.matte.art,'Matte.webp');
  assert.equal(saved.matte.motion,'wave');
  assert.equal(saved.matte.enabled,false);
  assert.equal(saved.matte.source,'https://github.com/MqMrMqR/Vellayer');
  assert.match(saved.matte.href,/Vellayer-Setup-x64.msi$/);
  assert.equal(saved.matte.description,projects.matte.description);
  const custom=normalizeProjects({matte:{...matteOrigin,description:'Personal copy',accent:'#abcdef'}},true);
  assert.equal(custom.matte.description,'Personal copy');
  assert.equal(custom.matte.accent,'#abcdef');
  assert.deepEqual(normalizeProjects(custom,true),custom);
});

test('all slide links round-trip, including the old Matte entry points',()=>{
  for(const id of Object.keys(projects)){
    projectTopics(id).forEach((_,page)=>assert.deepEqual(projectRoute(projectHash(id,page)),[id,page]));
  }
  assert.equal(projectHash('matte',0),'#vellayer');
  assert.deepEqual(projectRoute('#vellayer/nib'),['matte',3]);
  assert.deepEqual(projectRoute('#matte'),projectRoute('#vellayer/matte'));
  assert.deepEqual(projectRoute('#matte/demo'),projectRoute('#vellayer/masks'));
  assert.equal(projectRoute('#vellayer/unknown'),undefined);
});
