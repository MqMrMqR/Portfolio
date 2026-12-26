const motion = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
const strands = [
  { color: 'trail-primary', delay: 0, offset: 0, width: 2 },
  { color: 'trail-secondary', delay: 28, offset: 7, width: 1.45 },
  { color: 'trail-tertiary', delay: 58, offset: -5, width: 1.1 }
];

export function cursorTrail(surface, canvas) {
  const context = canvas.getContext('2d');
  if (!context) return () => {};

  let appearance;
  let bounds;
  let frame = 0;
  const points = [];
  const silk=[{delay:0,offset:0,width:2.05}];
  const onSilk=()=>surface.dataset.project==='instagram';
  const enabled = () => motion.matches && appearance?.trail &&
    (!surface.dataset.project || onSilk());

  function clear() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    points.length = 0;
    if (bounds) context.clearRect(0, 0, bounds.width, bounds.height);
  }

  function resize() {
    clear();
    if (!enabled()) return;
    bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) {bounds=null;return;}
    const scale = Math.min(devicePixelRatio || 1, 1.75, Math.sqrt(2400000 / (bounds.width * bounds.height)));
    canvas.width = Math.max(1, Math.round(bounds.width * scale));
    canvas.height = Math.max(1, Math.round(bounds.height * scale));
    context.setTransform(scale, 0, 0, scale, 0, 0);
    context.lineCap = context.lineJoin = 'round';
  }

  function draw(now) {
    frame = 0;
    context.clearRect(0, 0, bounds.width, bounds.height);
    const single=onSilk(), lifetime=single?1230:620;
    while (points.length && now - points[0].time > lifetime) points.shift();
    if (points.length < 2) return;

    const latest = points.at(-1);
    const fade = Math.max(0, 1 - (now - latest.time) / lifetime);
    for (const strand of single?silk:strands) {
      const end = points.findLastIndex(point => point.time <= now - strand.delay);
      if (end < 1) continue;

      let lastX = points[0].x, lastY = points[0].y;
      let startX = lastX, startY = lastY;
      if(single){
        // Use distance along the tail, including loops and direction reversals.
        let length=0;
        points[0].distance=0;
        for(let i=1;i<=end;i++){
          const p=points[i],prev=points[i-1];
          length+=Math.hypot(p.x-prev.x,p.y-prev.y);
          p.distance=length;
        }
      } else context.strokeStyle=appearance.colors[strand.color];
      for (let i = 1; i <= end; i++) {
        const previous = points[i - 1];
        const point = points[i];
        const age = now - point.time;
        const fraction = Math.max(0, 1 - age / lifetime);
        const wave = Math.sin(age / 105 + i / 7) * strand.offset * (1 - .5 * fraction);
        const next = points[Math.min(i + 1, end)];
        const tangent = Math.hypot(next.x - previous.x, next.y - previous.y) || 1;
        const x = point.x - (next.y - previous.y) / tangent * wave;
        const y = point.y + (next.x - previous.x) / tangent * wave;
        const endX = i === end ? x : (lastX + x) * .5;
        const endY = i === end ? y : (lastY + y) * .5;
        if(single){
          const t=point.distance/(latest.distance||1);
          context.strokeStyle='hsl('+(274+t*106)+' 57% 72%)';
        }
        context.beginPath();
        context.moveTo(startX, startY);
        context.quadraticCurveTo(lastX, lastY, endX, endY);
        context.globalAlpha = fade * fraction ** 1.15 * (single ? .59 : strand.delay ? .72 : .94);
        context.lineWidth = strand.width * (.34 + .66 * fraction);
        context.stroke();
        startX = endX;
        startY = endY;
        lastX = x;
        lastY = y;
      }
    }
    context.globalAlpha = 1;
    frame = requestAnimationFrame(draw);
  }

  function move(event) {
    if (!enabled() || event.pointerType !== 'mouse') return;
    if (!bounds) resize();
    if (!bounds) return;
    const time = performance.now();
    const x = event.clientX - bounds.left;
    const y = event.clientY - bounds.top;
    const last = points.at(-1);
    if (last && time - last.time > 160) points.length = 0;
    else if (last && Math.hypot(x - last.x, y - last.y) < 2) return;
    points.push({ x, y, time });
    const limit=onSilk()?228:70;
    if (points.length > limit)points.splice(0,points.length-limit);
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function sync() {
    canvas.hidden = !enabled();
    clear();
    bounds=null;
  }

  surface.addEventListener('pointermove', move, { passive: true });
  surface.addEventListener('pointerenter', resize, { passive: true });
  motion.addEventListener('change', sync);
  const invalidate = () => { clear(); bounds = null; };
  window.addEventListener('scroll', invalidate, { passive: true });
  // Nested scroll areas can move the live preview without moving the window.
  for (let parent = surface.parentElement; parent && parent !== document.body; parent = parent.parentElement) {
    if (parent.matches('.workspace-scroll, .appearance-preview')) {
      parent.addEventListener('scroll', invalidate, { passive: true });
    }
  }
  window.addEventListener('blur', clear);
  new ResizeObserver(invalidate).observe(surface);
  if(surface.classList.contains('profile-home')){
    new MutationObserver(sync).observe(surface,{attributes:true,attributeFilter:['data-project']});
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  return next => {
    const wasEnabled = !!enabled();
    appearance = next;
    if (wasEnabled !== !!enabled()) sync();
  };
}
