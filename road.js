// Perspective road preview. Track distances are in metres, time in seconds.
export function drive(scene){
  const canvas=scene.querySelector('canvas'), c=canvas.getContext('2d',{alpha:false});
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const clock=scene.querySelector('b:nth-child(2)');
  const speed=scene.querySelector('strong').firstChild;
  const w=960,h=540,mid=w/2,horizon=237;
  const sky=c.createLinearGradient(0,0,0,horizon);
  ['#266398','#83c7ea','#ffdca2'].forEach((s,i)=>sky.addColorStop(i*.5,s));
  const glow=c.createRadialGradient(703,156,6,703,156,177);
  glow.addColorStop(0,'#fffbdd');glow.addColorStop(.16,'#ffcf6b99');glow.addColorStop(1,'#ffda8c00');
  const road=c.createLinearGradient(0,horizon,0,h);
  road.addColorStop(0,'#a39d92');road.addColorStop(.4,'#595861');road.addColorStop(1,'#32323c');
  function poly(color,...points){
    c.fillStyle=color;c.beginPath();c.moveTo(points[0],points[1]);
    for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
    c.closePath();c.fill();
  }
  function ridge(x,y,scale){
    for(let n=0;n<3;n++){
      const a=x+n*17,peak=y+Math.sin(a*.013)*26*scale;
      poly(['#927d88','#6a6477','#655750'][n],a-184,255,a+18,peak,a+222,255);
      poly('#ffd59c60',a+18,peak,a+48,peak+27,a+44,peak+26,a+152,255,a+222,255);
    }
  }
  let travel=0,elapsed=0,raf,last;
  function draw(){
    const bend=Math.sin(travel/113);
    c.fillStyle=sky;c.fillRect(0,0,w,h);
    c.fillStyle=glow;c.fillRect(0,0,w,360);
    c.fillStyle='#fff6d7';c.beginPath();c.arc(703,156,19,0,Math.PI*2);c.fill();
    for(let i=-1;i<9;i++){
      const x=i*158-24*bend;
      ridge(x,142+Math.sin(i*3.32)*55,1);
    }
    c.fillStyle='#547f8b';c.fillRect(0,horizon,w,h);
    for(let i=1;i<31;i++){
      c.fillStyle=i%2?'#ffe2a850':'#326479';
      c.fillRect((Math.sin(i*283.2)*420+535),horizon+i*2,137,1);
    }
    const offset=travel%2;
    const project=d=>{
      const scale=620/d;
      const x=mid+scale*(.0016*d*d*bend+Math.sin(d/54)*d*.034+Math.sin(travel/46)*.53);
      return {x,y:horizon+scale*2.25,s:scale};
    };
    function band(a,b,left,right,color){
      poly(color,a.x+a.s*left,a.y,a.x+a.s*right,a.y,b.x+b.s*right,b.y,b.x+b.s*left,b.y);
    }
    let far=project(240-offset);
    for(let i=119;i>=0;i--){
      const d=Math.max(2.15,i*2-offset),near=project(d);
      const n=i+Math.floor(travel/2);
      const {x,y,s}=near;
      band(near,far,-80,-5,n%2?'#74813d':'#79863f');
      band(near,far,5,9,n%2?'#a29452':'#ad9e59');
      band(near,far,-5,5,road);
      for(const side of [-1,1]){
        band(near,far,side*4.54,side*5,n%2?'#f7eee0':'#ca4537');
        band(near,far,side*4.3,side*4.42,'#fff3cc');
        const ax=x+side*6.1*s,bx=far.x+side*6.1*far.s;
        poly('#9f9a91',ax,y-s*.84,bx,far.y-far.s*.84,bx,far.y-far.s*.48,ax,y-s*.48);
        poly('#fff3d5',ax,y-s*.84,bx,far.y-far.s*.84,bx,far.y-far.s*.8,ax,y-s*.8);
        if(n%3===0){
          c.fillStyle='#514b46';c.fillRect(ax,y-.5*s,.18*s,.5*s);
          c.fillStyle='#ffd581';c.fillRect(ax,y-.87*s,.25*s,.22*s);
        }
      }
      if(n%5<2)band(near,far,-.085,.085,'#fce8aa');
      if(n%3===0){
        const px=x-s*(7.7+Math.sin(n));
        const high=s*(3.4+1.7*Math.cos(38*n));
        for(let k=0;k<3;k++){
          const r=high*(.32-k*.055),by=y-1-k*.21*high;
          poly(k===2?'#1e423f':'#193233',px-r,by,px,by-high*.54,px+r,by);
          poly('#84905088',px,by-high*.54,px+r,by,px+r*.3,by-1);
        }
      }
      if(n%13===0){
        const px=x+s*6.55;
        c.fillStyle='#363539';c.fillRect(px,y-s*2,.12*s,s*2);
        c.fillStyle='#ffc947';c.fillRect(px-s*.5,y-s*2.3,s,s);
        poly('#333132',px+s*.34,y-s*2.19,px,y-s*1.8,px+s*.34,y-s*1.43,px,y-s*1.43,px-s*.37,y-s*1.8,px,y-s*2.19);
      }
      far=near;
    }
    // A coupe on the far lane, with suspension and brake lights.
    const car=project(29+Math.cos(elapsed*.6)*6);
    c.save();c.translate(car.x-car.s*1.6,car.y);c.scale(car.s,car.s);
    c.fillStyle='#211c21b0';c.beginPath();c.ellipse(0,0,1.31,.23,0,0,Math.PI*2);c.fill();
    c.fillStyle='#261c1a';c.fillRect(-1,-.5,.38,.52);c.fillRect(.63,-.5,.38,.52);
    poly('#ed472e',-1,-.2,-1.08,-.8,-.76,-.91,-.53,-1.32,.57,-1.32,.8,-.91,1.08,-.8,1,-.2);
    poly('#282935',-.69,-.93,-.48,-1.25,.48,-1.25,.69,-.93);
    c.fillStyle='#541b23';c.fillRect(-1,-.73,2,.4);
    c.fillStyle='#ffd295';c.fillRect(-.97,-.68,.6,.12);c.fillRect(.37,-.68,.6,.12);
    c.restore();
    const ms=Math.floor((elapsed+137.89)*100);
    const pad=v=>String(v).padStart(2,'0');
    clock.textContent=pad(Math.floor(ms/6000)%60)+':'+pad(Math.floor(ms/100)%60)+'.'+pad(ms%100);
    speed.nodeValue=Math.round(184+11*Math.sin(elapsed*1.12)-Math.abs(bend)*13)+' ';
  }
  function tick(now){
    raf=requestAnimationFrame(tick);
    if(last && now-last<1000/32)return;
    const dt=last?Math.min(.08,(now-last)/1000):0;
    last=now;elapsed+=dt;
    travel+=dt*(184+11*Math.sin(elapsed*1.12)-Math.abs(Math.sin(travel/113))*13)/3.6;
    draw();
  }
  function start(){
    cancelAnimationFrame(raf);last=0;
    if(!reduced.matches&&!document.hidden&&scene.isConnected)raf=requestAnimationFrame(tick);
    else draw();
  }
  document.addEventListener('visibilitychange',start);
  reduced.addEventListener('change',start);
  start();
  return ()=>{cancelAnimationFrame(raf);document.removeEventListener('visibilitychange',start);reduced.removeEventListener('change',start);};
}
