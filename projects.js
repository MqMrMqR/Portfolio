import { tempSettings } from './temp.js?v=88f4d7664c74';
const base = 'https://github.com/MqMrMqR/';
export const projects = {
  instagram: {
    title: 'Instagram replica', label: 'iOS 17+  /  SwiftUI',
    description: 'Switch accounts, build a feed and write both sides of a conversation. Everything stays on your iPhone.',
    action: 'Download IPA', href: base + 'Instagram-replica/releases/latest/download/Instagram-replica.ipa',
    source: base + 'Instagram-replica', accent: '#ff5989', art: 'ios/cover.webp', demo: 'App screens',
    note: 'Unofficial project. The IPA requires signing.'
  },
  calculator: {
    title: 'MqR Calculator', label: 'Web  /  Scientific & symbolic',
    description: 'A 50-key scientific calculator that shows its work. Factor expressions and follow each step on a dot-matrix display.',
    action: 'Open calculator', href: 'https://mqmrmqr.github.io/MqR-Calculator/?edition=MqR',
    source: base + 'MqR-Calculator', accent: '#b0d752', art: 'Calculator.png', demo: 'Try calculator',
    note: 'Runs in your browser. Also available offline.'
  },
  matte: {
    title: 'Matte', label: 'Windows 10 & 11  /  Rust',
    description: 'Hide a scoreboard or toolbar behind a movable mask. Lock it in place or black out an entire display.',
    action: 'Download for Windows', href: base + 'Matte/releases/latest/download/Matte-Setup-x64.msi',
    source: base + 'Matte', accent: '#ff794c', art: 'Matte-Key.webp', demo: 'Try Matte',
    note: 'Windows x64 · MSI installer'
  }
};
export const motionVersion=2;
export const titleIntros={
  auto:'Match title motion',none:'None',wave:'Silk wave',rise:'Soft rise',
  reveal:'Curtain reveal',focus:'Soft focus',settle:'Settle',fade:'Fade in'
};
export const homeIntros={typing:'Typewriter',...titleIntros};
const intro=(key,items,fallback)=>typeof key==='string'&&Object.hasOwn(items,key)?key:fallback;
export const titleMotions={
  still:'Still', rise:'Soft rise', float:'Pointer float', tilt:'Pointer tilt', drift:'Gentle drift', sheen:'Light sweep',
  focus:'Focus light', settle:'Settle', fade:'Fade in'
};
export const projectTitleMotions={...titleMotions,wave:'Silk wave'};
const defaultMotion={instagram:'wave',calculator:'float',matte:'focus'};
export const fields = {
  title: ['Project name',36], label: ['Platform & technology',52], description: ['Description',220],
  action: ['Button text',32], href: ['Destination URL',400], source: ['GitHub URL',400], note: ['Link caption',90]
};

export function normalizeProjects(raw, strict = false) {
  // Upgrade the old live preset once. Explicit choices in the new editor always win.
  const oldPreset=raw?.motionVersion==null && raw?.instagram?.motion==='float' &&
    raw?.calculator?.motion==='fade' && raw?.matte?.motion==='focus';
  const result = { motionVersion, order: [], temp:tempSettings(raw?.temp), autoplay: raw?.autoplay !== false };
  result.homeIntro=intro(raw?.homeIntro,homeIntros,'typing');
  result.homeMotion = typeof raw?.homeMotion !== 'string' || !Object.hasOwn(titleMotions,raw?.homeMotion)
    ? 'braces' : raw.homeMotion;
  for (const id of [...(Array.isArray(raw?.order) ? raw.order : []), ...Object.keys(projects)]) {
    if (typeof id !== 'string' || !Object.hasOwn(projects,id) || result.order.includes(id)) continue;
    result.order.push(id);
    const item = raw?.[id];
    const defaults = projects[id];
    const record = result[id] = {
      intro:intro(item?.intro,titleIntros,'auto'),
      motion: !oldPreset && typeof item?.motion==='string' && Object.hasOwn(projectTitleMotions,item.motion) ? item.motion : defaultMotion[id],
      enabled: item?.enabled !== false,
      accent: typeof item?.accent === 'string' && /^#[a-f0-9]{6}$/i.test(item?.accent) ? item.accent : defaults.accent,
      art: id === 'matte' && item?.art === 'Matte.webp' ? item.art : defaults.art
    };
    for (const [key,[label,max]] of Object.entries(fields)) {
      const value = typeof item?.[key] === 'string' ? item[key].trim() : defaults[key];
      let valid = value.length <= max && (value.length || key === 'note');
      if (key === 'href' || key === 'source') {
        try {
          const u = new URL(value);
          valid = valid && u.protocol === 'https:' && !u.username && !u.password &&
            (key !== 'source' || u.origin === 'https://github.com');
        } catch { valid = false; }
      }
      if (!valid && strict) throw Error(defaults.title + ' — check the ' + label.toLowerCase() + '.');
      record[key] = valid ? value : defaults[key];
    }
  }
  return result;
}
