const phoneView=matchMedia('(max-width:767px), (pointer:coarse) and (max-height:600px)');
let desktopStarted=false;
function startDesktop(){
 if(phoneView.matches||desktopStarted)return;
 desktopStarted=true;
// The new portfolio uses native scrolling and accessible disclosure controls.
// Motion is decorative and disabled by the visitor's reduced-motion preference.
document.querySelectorAll('details').forEach(detail=>detail.addEventListener('toggle',()=>{
 if(detail.open)detail.parentElement.querySelectorAll('details').forEach(other=>{if(other!==detail)other.open=false});
}));

const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const finePointer=matchMedia('(hover: hover) and (pointer: fine)');
const mobileNavigation=matchMedia('(max-width: 809px)');
const menuButton=document.querySelector('.menu-toggle');
const menu=document.getElementById('primary-navigation');
if(menuButton&&menu){
 const chinese=document.documentElement.lang==='zh-CN';
 function setMenu(open,restoreFocus=false){
  document.body.classList.toggle('menu-open',open);
  menuButton.setAttribute('aria-expanded',String(open));
  menuButton.querySelector('span').textContent=chinese?(open?'关闭':'菜单'):(open?'Close':'Menu');
  document.querySelectorAll('main,body>.contact-band,body>footer').forEach(e=>{e.inert=open});
  if(restoreFocus)menuButton.focus();
 }
 menuButton.addEventListener('click',()=>setMenu(menuButton.getAttribute('aria-expanded')!=='true'));
 menu.addEventListener('click',event=>{if(event.target.closest('a'))setMenu(false)});
 mobileNavigation.addEventListener('change',()=>setMenu(false));
 document.addEventListener('keydown',event=>{
  if(menuButton.getAttribute('aria-expanded')!=='true')return;
  if(event.key==='Escape'){setMenu(false,true);return;}
  if(event.key==='Tab'){
   const focusable=[document.querySelector('.identity'),menuButton,...menu.querySelectorAll('a')];
   const first=focusable[0],last=focusable.at(-1);
   if(event.shiftKey&&document.activeElement===first){event.preventDefault();last.focus()}
   else if(!event.shiftKey&&document.activeElement===last){event.preventDefault();first.focus()}
  }
 });
}
function markEndings(element, pattern) {
  for(const mark of element.querySelectorAll('.headline-ending')) {
   const parent=mark.parentNode;
   mark.replaceWith(...mark.childNodes);
   parent.normalize();
  }
  if(document.documentElement.classList.contains('copy-editing')) return;

  // The editor may split a word across several colored text nodes.
  const runs=[];
  const walker=document.createTreeWalker(element,NodeFilter.SHOW_TEXT);
  let offset=0;
  while(walker.nextNode()) {
   const node=walker.currentNode;
   runs.push({node,start:offset,end:offset+node.length});
   offset+=node.length;
  }
  // Work backwards so splitting a text node preserves all earlier offsets.
  const endings=[...element.textContent.matchAll(pattern)];
  for(const ending of endings.reverse()) {
   const end=ending.index+ending[0].length;
   for(const run of runs) {
    const startInNode=Math.max(ending.index,run.start)-run.start;
    const endInNode=Math.min(end,run.end)-run.start;
    if(startInNode>=endInNode) continue;
    const range=document.createRange();
    range.setStart(run.node,startInNode);
    range.setEnd(run.node,endInNode);
    const mark=document.createElement('span');
    mark.className='headline-ending';
    range.surroundContents(mark);
   }
  }
}
if(document.querySelector('.home-page')) {
 const headline=document.querySelector('html[lang="en"] .hero h1 .hero-line-muted');
 const inscriptionLines=document.querySelectorAll('.calling-inscription > span');
 function markHomepageEndings() {
  if(headline) markEndings(headline,/(?<=\b(?:ide|cre|innov))ate\b/gi);
  for(const line of inscriptionLines) markEndings(line,/(?<=\bwe)bsite\b|(?<=\bbru)ce(?:\s*xie)?\b|(?<=\bport)folio\b/gi);
 }
 document.addEventListener('portfolio-copy-preview',markHomepageEndings);
 if(!headline?.querySelector('.headline-ending')) markHomepageEndings();
}

if(document.documentElement.hasAttribute('data-project-page') && !('onpagereveal' in window)) {
 document.body.classList.add('project-slide-fallback');
}
// Back navigation or a motion-preference change can cancel a slide before its
// snapshots are ready. The browser already displays the destination in that case.
function handleSlide(event) {
 event.viewTransition?.ready.catch(error=>{
  if(error.name!=='AbortError' && error.name!=='InvalidStateError') throw error;
 });
}
window.addEventListener('pageswap',handleSlide);
window.addEventListener('pagereveal',handleSlide);

// A trailing dot changes into the project label. Hit testing uses the real pointer.
const lens=document.createElement('div');
lens.className='pointer-lens';
lens.setAttribute('aria-hidden','true');
const lensLabel=document.createElement('span');
lensLabel.textContent=document.documentElement.lang.startsWith('zh')?'查看更多':'see more';
lens.append(lensLabel);
document.body.append(lens);
let lensFrame=0,lastFrame=0,lensX=0,lensY=0,targetX=0,targetY=0,pointedProject=null;
let leadX=0,leadY=0;
let lastLensElement=null,checkScrolledTarget=false;
const wrist=document.querySelector('.calling-wrist');
function createPointingFinger(host) {
 const image=host.querySelector('img');
 // A small transparent margin lets the fingertip extend beyond the original plate.
 const leftMargin=20, topMargin=90;
 const canvas=document.createElement('canvas');
 canvas.setAttribute('aria-hidden','true');
 canvas.width=890+leftMargin; canvas.height=375+topMargin;
 const ctx=canvas.getContext('2d');
 const base=document.createElement('canvas');
 base.width=canvas.width; base.height=canvas.height;
 const fixed=base.getContext('2d');
 const patch=document.createElement('canvas');
 const knuckleX=240, knuckleY=103, bendLength=145;
 patch.width=knuckleX+leftMargin; patch.height=topMargin+280;
 const paint=patch.getContext('2d');
 if(!ctx || !paint || !fixed) return;
 // Trace the transparent cleft between index and middle fingers. The palm,
 // sleeve and three curled fingers stay on the stationary base layer.
 const outline=new Path2D('M0 0 H240 V129 L185 131 L150 145 L130 154 L110 178 L88 206 L0 212 Z');
 const output=paint.createImageData(patch.width,patch.height);
 const restDirection=Math.atan2(.60,-.80);
 // At full extension the index still slopes six degrees down from horizontal.
 const maxExtension=Math.PI-restDirection-6*Math.PI/180;
 const maxCurl=-.47;
 let pixels,active=false,relaxedAtRest=false,pointerX=0,pointerY=0,lastAngle=NaN;

 // Bend the first 145 source pixels into an arc of the same length. Beyond it,
 // the fingertip follows the arc's tangent as one piece, preserving its shape.
 function pose(angle) {
  const radius=bendLength/angle;
  return {radius,cos:Math.cos(angle),sin:Math.sin(angle),
   endX:-radius*Math.sin(angle),endY:-2*radius*Math.sin(angle/2)**2};
 }
 function draw(angle) {
  const {radius,cos,sin,endX,endY}=pose(angle);
  const sign=Math.sign(radius), data=output.data;
  data.fill(0);
  for(let y=0;y<patch.height;y++) {
   const dy=y-topMargin-knuckleY;
   for(let x=0;x<patch.width;x++) {
    const dx=x-leftMargin-knuckleX;
    const along=(dx-endX)*cos+(dy-endY)*sin;
    let sx,sy;
    if(along<=0) {
     sx=knuckleX-bendLength+along;
     sy=knuckleY-(dx-endX)*sin+(dy-endY)*cos;
    } else {
     sx=knuckleX-radius*Math.atan2(-dx/radius,1+dy/radius);
     sy=knuckleY+sign*(Math.sqrt(dx*dx+(radius+dy)**2)-Math.abs(radius));
    }
    if(sx<0 || sx>=knuckleX || sy<0 || sy>=211) continue;
    const ix=Math.floor(sx), iy=Math.floor(sy), fx=sx-ix, fy=sy-iy;
    const p=(iy*(knuckleX+1)+ix)*4, q=p+(knuckleX+1)*4;
    const a=(1-fx)*(1-fy), b=fx*(1-fy), c=(1-fx)*fy, d=fx*fy;
    const dest=(y*patch.width+x)*4;
    for(let k=0;k<4;k++) data[dest+k]=a*pixels[p+k]+b*pixels[p+4+k]+c*pixels[q+k]+d*pixels[q+4+k];
   }
  }
  paint.putImageData(output,0,0);
  ctx.clearRect(0,0,patch.width,patch.height);
  ctx.drawImage(base,0,0,patch.width,patch.height,0,0,patch.width,patch.height);
  ctx.drawImage(patch,0,0);
  canvas.hidden=false;
  host.classList.add('is-pointing');
 }
 function showOriginalPose() {
  lastAngle=0;
  host.classList.remove('is-pointing');
  canvas.hidden=true;
 }
 function reset() {
  if(relaxedAtRest){relax();return;}
  active=false;
  showOriginalPose();
 }
 function relax(){
  active=false;relaxedAtRest=true;
  if(pixels&&lastAngle!==-.38){draw(-.38);lastAngle=-.38;}
 }
 // Height of the fingertip's sightline at the dot. Inside the hand's reach,
 // aim by fingertip height so moving across the joint cannot flip the finger.
 function sightlineY(angle,x) {
  const tipX=22-knuckleX, tipY=181-knuckleY;
  let xAtTip=tipX, yAtTip=tipY;
  if(angle!==0) {
   const p=pose(angle), distal=tipX+bendLength;
   xAtTip=p.endX+distal*p.cos-tipY*p.sin;
   yAtTip=p.endY+distal*p.sin+tipY*p.cos;
  }
  return yAtTip-Math.max(0,xAtTip-x)*Math.tan(restDirection+angle);
 }
 function reachableAngle(x,y) {
  if(y<=sightlineY(maxExtension,x)) return maxExtension;
  if(y>=sightlineY(maxCurl,x)) return maxCurl;
  let low=maxCurl, high=maxExtension;
  while(high-low>.0005) {
   const mid=(low+high)/2;
   if(y<sightlineY(mid,x)) low=mid;
   else high=mid;
  }
  return (low+high)/2;
 }
 function aim(x,y) {
  if(host.classList.contains('is-retreating')) return;
  active=true; pointerX=x; pointerY=y;
  if(!pixels) return;
  const rect=image.getBoundingClientRect();
  if(!rect.width || rect.bottom<0) return;
  const dx=(x-rect.left)*890/rect.width-knuckleX, dy=(y-rect.top)*375/rect.height-knuckleY;
  const angle=reachableAngle(dx,dy);
  if(Math.abs(lastAngle-angle)<.001) return;
  if(Math.abs(angle)<.001) {showOriginalPose();return;}
  lastAngle=angle;
  draw(angle);
 }
 function prepare() {
  fixed.translate(leftMargin,topMargin);
  fixed.drawImage(image,0,0);
  fixed.clip(outline); fixed.clearRect(0,0,knuckleX,212);
  ctx.drawImage(base,0,0);
  paint.save();
  paint.clip(outline); paint.drawImage(image,0,0);
  pixels=paint.getImageData(0,0,knuckleX+1,212).data;
  paint.restore();
  host.append(canvas);
  if(active)aim(pointerX,pointerY);
  else if(relaxedAtRest)relax();
 }
 reset();
 if(image.complete && image.naturalWidth) prepare();
 else image.addEventListener('load',prepare,{once:true});
 return {aim,reset,relax};
}
const pointingFinger=wrist && createPointingFinger(wrist);
const figures=document.querySelector('.calling-figures');
const paintedGaze=figures && createPaintedGaze(figures);
if(wrist) enableWinePour(wrist,pointingFinger);

function createPaintedGaze(image) {
 const plate=image.parentElement;
 // All painting landmarks, sprite sizes and travel ranges are in source-image pixels.
 const faces=[
  {anchor:[819,259],yaw:.31,pigment:['#21150c','#674731','#47301f'],eyes:[
   {box:[777,255,30,19],paintedIris:[796.4,263.4,5.9,7.2],white:[790,266],
    center:[792.4,265],iris:[5.9,6.5],travel:[6.1,3.8],rise:1,
    opening:'M780 268 C786 261 792 257 798 258 Q803 260 805 267 Q799 273 793 272 Q786 272 780 268Z'},
   {box:[830,245,25,18],paintedIris:[847.3,251.8,4.9,6.8],white:[842,255],
    center:[844.1,254.5],iris:[5.1,6],travel:[4.6,3.5],rise:1.3,
    opening:'M832 256 Q840 249 847 247 Q851 247 853 251 L852 257 Q848 261 841 260 Q836 260 832 256Z'},
  ]},
  {anchor:[1285,306],yaw:.36,pigment:['#261a14','#685247','#4c3023'],eyes:[
   {box:[1238,304,34,17],paintedIris:[1259.5,310.3,6.6,6.5],white:[1252,313],
    center:[1255.9,312.1],iris:[6.2,6.3],travel:[5.8,3.45],rise:1.5,
    opening:'M1240 315 Q1250 307 1262 306 Q1268 306 1270 310 Q1266 316 1258 318 Q1248 320 1240 315Z'},
   {box:[1296,289,26,17],paintedIris:[1311.4,295.7,5.6,6.7],white:[1305,298],
    center:[1308.2,297.7],iris:[5.5,6],travel:[4.9,3.4],rise:.9,
    opening:'M1298 299 Q1307 291 1315 291 Q1318 292 1320 295 Q1316 302 1311 304 Q1304 305 1298 299Z'},
  ]},
  {anchor:[1737,448],yaw:.67,pigment:['#2d170c','#68422e','#4f2b1b'],eyes:[
   {box:[1728,439,17,18],paintedIris:[1738.8,447.2,3.4,5.3],white:[1734,449],
    center:[1736.8,448.1],iris:[3.8,4.3],travel:[2.15,2.1],rise:.65,
    opening:'M1731 450.6 Q1735 446.1 1741 442.6 C1739.7 445.5 1738.8 448.2 1740.1 451 Q1735.7 452.1 1731 450.6Z'},
  ]},
 ];
 let ready=false,target=null;

 function makePupilSprite([dark,iris,rim]) {
  const sprite=document.createElement('canvas');
  sprite.width=sprite.height=48;
  const ink=sprite.getContext('2d');
  ink.translate(24,24);
  const tone=ink.createRadialGradient(-2,-3,1,0,0,23);
  tone.addColorStop(0,dark);
  tone.addColorStop(.43,dark);
  tone.addColorStop(.63,rim);
  tone.addColorStop(.79,iris);
  tone.addColorStop(.87,rim);
  tone.addColorStop(1,'transparent');
  ink.fillStyle=tone;
  ink.fillRect(-24,-24,48,48);

  ink.globalCompositeOperation='source-atop';
  const shadow=ink.createLinearGradient(-4,-21,2,16);
  shadow.addColorStop(0,'rgba(24,11,5,.51)');
  shadow.addColorStop(.48,'rgba(24,11,5,.12)');
  shadow.addColorStop(1,'rgba(24,11,5,0)');
  ink.fillStyle=shadow;
  ink.fillRect(-24,-24,48,48);
  const highlight=ink.createRadialGradient(-4,-6,0,-4,-6,4.1);
  highlight.addColorStop(0,'rgba(239,218,184,.89)');
  highlight.addColorStop(.42,'rgba(239,218,184,.58)');
  highlight.addColorStop(1,'rgba(237,218,186,0)');
  ink.fillStyle=highlight;
  ink.fillRect(-10,-12,12,12);
  return sprite;
 }

 function prepareEye({box,paintedIris,white,center,iris,travel,rise,opening},yaw,pigment) {
  const [left,top,width,height]=box;
  const [oldX,oldY,oldRadiusX,oldRadiusY]=paintedIris;
  const [whiteX,whiteY]=white;
  const canvas=document.createElement('canvas');
  const resolution=3;
  canvas.width=width*resolution;
  canvas.height=height*resolution;
  canvas.className='calling-eye';
  canvas.setAttribute('aria-hidden','true');
  canvas.style.left=`${100*left/image.naturalWidth}%`;
  canvas.style.top=`${100*top/image.naturalHeight}%`;
  canvas.style.width=`${100*width/image.naturalWidth}%`;
  canvas.style.height=`${100*height/image.naturalHeight}%`;
  const context=canvas.getContext('2d');
  if(!context)return;
  context.scale(resolution,resolution);
  const aperture=new Path2D();
  aperture.addPath(new Path2D(opening),new DOMMatrix().translate(-left,-top));
  const pupil=makePupilSprite(pigment);
  const sclera=document.createElement('canvas');
  sclera.width=width;
  sclera.height=height;
  const paint=sclera.getContext('2d',{willReadFrequently:true});
  paint.drawImage(image,left,top,width,height,0,0,width,height);
  const original=paint.getImageData(0,0,width,height).data;
  paint.clearRect(0,0,width,height);
  paint.filter='blur(.6px)';
  paint.ellipse(oldX-left,oldY-top,oldRadiusX,oldRadiusY,0,0,2*Math.PI);
  paint.fill();
  const filled=paint.getImageData(0,0,width,height);
  paint.clearRect(0,0,width,height);
  paint.filter='none';
  paint.fill(aperture);
  const eyelids=paint.getImageData(0,0,width,height).data;
  const lidBounds=Array.from({length:width},(_,x)=>{
   const rows=[];
   for(let y=0;y<height;y++)if(eyelids[(y*width+x)*4+3]>127)rows.push(y);
   return [rows[0]??0,rows.at(-1)??height-1];
  });
  // Sample the neighboring brush texture and keep the lid shadows fixed over the eyeball.
  for(let y=0;y<height;y++) {
   const sampleY=Math.max(0,Math.min(height-1,whiteY-top+Math.round((y+top-oldY)*.35)));
   for(let x=0;x<width;x++) {
    const index=(y*width+x)*4;
    if(!filled.data[index+3])continue;
    const [upper,lower]=lidBounds[x];
    const depth=Math.max(0,Math.min(1,(y-upper+.5)/Math.max(1,lower-upper+1)));
    const corner=Math.max(0,(x+left-oldX)/oldRadiusX);
    const shade=1-.31*Math.exp(-depth*6)-.12*Math.exp((depth-1)*7)-.13*corner;
    const texture=(x+y*2)%5;
    const sample=(sampleY*width+whiteX-left-(texture===4?1:0))*4;
    const blend=.25+texture*.12;
    for(let channel=0;channel<3;channel++) {
     filled.data[index+channel]=shade*(original[sample+channel]*(1-blend)+original[sample+channel+4]*blend);
    }
    filled.data[index+3]=filled.data[index+3]*1.35;
   }
  }
  paint.clearRect(0,0,width,height);
  paint.putImageData(filled,0,0);
  plate.append(canvas);
  let lastX=Infinity,lastY=Infinity;
  return (directionX,directionY)=>{
   if(Math.abs(directionX-lastX)<.003 && Math.abs(directionY-lastY)<.003)return;
   lastX=directionX;
   lastY=directionY;
   const turn=yaw+directionX*.40,tilt=directionY*.46;
   const axis=Math.atan2(Math.sin(tilt),Math.sin(turn)*Math.cos(tilt));
   // Project the disc as an ellipse along the tilt axis while preserving its other diameter.
   const foreshortening=Math.cos(turn)*Math.cos(tilt);
   context.clearRect(0,0,width,height);
   context.save();
   context.clip(aperture);
   context.drawImage(sclera,0,0);
   context.translate(center[0]-left+directionX*travel[0],center[1]-top+directionY*travel[1]-directionX*rise);
   context.rotate(axis);
   context.scale(foreshortening,1);
   context.rotate(-axis);
   context.drawImage(pupil,-iris[0],-iris[1],iris[0]*2,iris[1]*2);
   context.restore();
  };
 }
 function aim(x,y) {
  target=[x,y];
  if(!ready || reducedMotion.matches)return;
  const rect=image.getBoundingClientRect();
  if(!rect.width || rect.bottom<=0 || rect.top>=innerHeight){reset();return;}
  const scale=rect.width/image.naturalWidth;
  for(const {anchor:[eyeX,eyeY],paint} of faces) {
   const dx=x-rect.left-eyeX*scale,dy=y-rect.top-eyeY*scale;
   const horizontal=Math.tanh(dx/(rect.width*.23));
   const vertical=Math.tanh(dy/(rect.height*.59));
   for(const move of paint)move(horizontal,vertical);
  }
  plate.classList.add('is-looking');
 }
 function reset() {
  target=null;
  plate.classList.remove('is-looking');
 }
 function prepare() {
  for(const face of faces)face.paint=face.eyes.map(eye=>prepareEye(eye,face.yaw,face.pigment)).filter(Boolean);
  ready=true;
  if(target)aim(...target);
 }
 if(image.complete && image.naturalWidth)prepare();
 else image.addEventListener('load',prepare,{once:true});
 return {aim,reset};
}

function aimHeroArtwork(x,y) {
 pointingFinger?.aim(x,y);
 paintedGaze?.aim(x,y);
}

function enableWinePour(hand,finger) {
 const root=document.documentElement;
 let animation=null;
 function beginWine() {
  hand.classList.remove('is-retreating');
  finger?.relax();
  if(root.dataset.wineState!=='done')root.dataset.wineState='pouring';
  document.dispatchEvent(new Event('caravaggio-pour'));
 }
 if(root.dataset.wineState){beginWine();return;}
 hand.disabled=false;
 hand.addEventListener('click',async()=>{
  if(hand.disabled || root.classList.contains('copy-editing'))return;
  hand.disabled=true;
  try{sessionStorage.setItem('caravaggio-wine','0');}catch{}
  if(reducedMotion.matches){beginWine();return;}

  finger?.reset();
  hand.classList.add('is-retreating');
  const offscreen={transform:'translateX(110%)'};
  const atRest={transform:'translateX(0)'};
  const exit=animation=hand.animate([atRest,offscreen],
   {duration:3200,easing:'cubic-bezier(.45,0,.35,1)',fill:'forwards'});
  try{await exit.finished;}catch{return;}
  finger?.relax();
  const entrance=animation=hand.animate([offscreen,atRest],
   {delay:800,duration:3800,easing:'cubic-bezier(.35,0,.25,1)',fill:'both'});
  exit.cancel();
  try{await entrance.finished;}catch{return;}
  entrance.cancel();
  animation=null;
  beginWine();
 });
 window.addEventListener('pagehide',()=>{
  if(!animation)return;
  animation.cancel();
  animation=null;
  beginWine();
 });
}
if(wrist) window.addEventListener('resize',()=>{
 if(lens.classList.contains('is-visible')) aimHeroArtwork(lensX,lensY);
 else if(reducedMotion.matches && wrist.classList.contains('is-pointing')) pointingFinger?.aim(targetX,targetY);
});
function setPointedProject(link) {
 if(pointedProject===link) return;
 pointedProject?.classList.remove('has-project-cursor');
 pointedProject=link;
 link?.classList.add('has-project-cursor');
 lens.classList.toggle('over-project',Boolean(link));
}
function hideLens() {
 cancelAnimationFrame(lensFrame);
 lensFrame=0;
 lastLensElement=null;
 checkScrolledTarget=false;
 lens.classList.remove('is-visible');
 document.documentElement.classList.remove('has-dot-cursor');
 setPointedProject(null);
 pointingFinger?.reset();
 paintedGaze?.reset();
}
function followPointer(now) {
 if(checkScrolledTarget) {
  checkScrolledTarget=false;
  if(!updateLensTarget(document.elementFromPoint(targetX,targetY))) return;
 }
 // Two damped stages reproduce the short initial lag and longer settling tail.
 // Integrating them over elapsed time also keeps the response stable at 120 Hz.
 const dt=Math.max(0,now-lastFrame)/1000;
 const fast=Math.exp(-50*dt), slow=Math.exp(-10*dt);
 const coupling=(slow-fast)/4;
 lastFrame=now;
 lensX=targetX+(lensX-targetX)*slow+(leadX-targetX)*coupling;
 lensY=targetY+(lensY-targetY)*slow+(leadY-targetY)*coupling;
 leadX=targetX+(leadX-targetX)*fast;
 leadY=targetY+(leadY-targetY)*fast;
 const moving=Math.max(Math.hypot(targetX-lensX,targetY-lensY),Math.hypot(targetX-leadX,targetY-leadY))>.25;
 if(!moving) {lensX=leadX=targetX; lensY=leadY=targetY;}
 lens.style.transform=`translate3d(${lensX}px,${lensY}px,0)`;
 aimHeroArtwork(lensX,lensY);
 lensFrame=moving?requestAnimationFrame(followPointer):0;
}
function updateLensTarget(element) {
 if(element && element===lastLensElement) return true;
 if(!element || element.closest('dialog,input,textarea,video:not(.gallery-preview-video),[contenteditable]:not([contenteditable="false"]),aside[aria-label="Portfolio editor"]')) {
  hideLens(); return false;
 }
 setPointedProject(element.closest('.work-gallery a.project-image'));
 lastLensElement=element;
 return true;
}
function moveLens(event) {
 if(event.pointerType!=='mouse' || !finePointer.matches ||
    document.documentElement.classList.contains('copy-editing')) {
  hideLens(); return;
 }
 targetX=event.clientX; targetY=event.clientY;
 if(reducedMotion.matches) {
  // The reduced-motion dot is a native cursor with no trailing animation.
  pointingFinger?.aim(targetX,targetY);
  return;
 }
 if(!updateLensTarget(event.target)) return;
 if(!lens.classList.contains('is-visible')) {
  cancelAnimationFrame(lensFrame);
  lensFrame=0;
  checkScrolledTarget=false;
  lensX=leadX=targetX; lensY=leadY=targetY;
  lens.style.transform=`translate3d(${lensX}px,${lensY}px,0)`;
  aimHeroArtwork(lensX,lensY);
  lens.classList.add('is-visible');
  document.documentElement.classList.add('has-dot-cursor');
  return;
 }
 if(!lensFrame) {lastFrame=performance.now();lensFrame=requestAnimationFrame(followPointer);}
}
document.addEventListener('pointermove',moveLens,{passive:true});
document.addEventListener('pointerover',moveLens,{passive:true});
document.documentElement.addEventListener('pointerleave',hideLens);
document.addEventListener('pointercancel',hideLens);
document.addEventListener('keydown',hideLens);
document.addEventListener('portfolio-copy-preview',hideLens);
window.addEventListener('scroll',()=>{
 if(reducedMotion.matches && wrist?.classList.contains('is-pointing')) pointingFinger?.aim(targetX,targetY);
 if(!lens.classList.contains('is-visible')) return;
 checkScrolledTarget=true;
 if(!lensFrame) {lastFrame=performance.now();lensFrame=requestAnimationFrame(followPointer);}
},{passive:true,capture:true});
window.addEventListener('blur',hideLens);
window.addEventListener('pagehide',hideLens);
document.addEventListener('visibilitychange',()=>{if(document.hidden)hideLens()});
reducedMotion.addEventListener('change',hideLens);
finePointer.addEventListener('change',hideLens);
document.querySelectorAll('.project-image:not(.work-gallery .project-image)').forEach(link=>{
 link.addEventListener('pointermove',event=>{
  if(!finePointer.matches||reducedMotion.matches)return;
  const rect=link.getBoundingClientRect();link.classList.add('is-pointer');
  link.style.setProperty('--cursor-x',`${Math.max(38,Math.min(rect.width-38,event.clientX-rect.left))}px`);
  link.style.setProperty('--cursor-y',`${Math.max(38,Math.min(rect.height-38,event.clientY-rect.top))}px`);
 },{passive:true});
 link.addEventListener('pointerleave',()=>link.classList.remove('is-pointer'));
 link.addEventListener('blur',()=>link.classList.remove('is-pointer'));
});

// Homepage films loop only while visible; posters cover reduced motion.
const galleryPreviewVideos=[...document.querySelectorAll('.gallery-preview-video')];
if(galleryPreviewVideos.length){
 const visible=new Set(),pending=new Set(),started=new Set();
 let nextStart=0,timer=0;
 function queueStart(){
  if(timer || !pending.size) return;
  timer=setTimeout(()=>{
   timer=0;
   const pointed=pointedProject?.querySelector('video');
   const video=pending.has(pointed)?pointed:pending.values().next().value;
   pending.delete(video);
   started.add(video);
   video.play().catch(()=>{});
   // Let the browser present one first frame before opening another decoder.
   nextStart=performance.now()+250;
   queueStart();
  },Math.max(0,nextStart-performance.now()));
 }
 function syncGalleryPreviewVideos(){
  for(const video of galleryPreviewVideos){
   if(visible.has(video) && !document.hidden && !reducedMotion.matches){
    if(!started.has(video)) pending.add(video);
   } else {
    pending.delete(video);
    started.delete(video);
    video.pause();
   }
  }
  if(!pending.size){clearTimeout(timer);timer=0;}
  queueStart();
 }
 const previewObserver=new IntersectionObserver(entries=>{
  for(const entry of entries){
   if(entry.intersectionRatio>=.3) visible.add(entry.target);
   else visible.delete(entry.target);
  }
  syncGalleryPreviewVideos();
 },{threshold:[0,.3]});
 galleryPreviewVideos.forEach(v=>{v.muted=true;v.playbackRate=Number(v.dataset.playbackRate)||1;previewObserver.observe(v)});
 document.addEventListener('visibilitychange',syncGalleryPreviewVideos);
 reducedMotion.addEventListener('change',syncGalleryPreviewVideos);
}

// Autoplay only in view. Respect explicit pauses and reduced-motion preferences.
const pisonVideos=[...document.querySelectorAll('.pison-case video, .experimental-case video')];
const videoState=new WeakMap();
function pauseVideo(v){const s=videoState.get(v);if(!v.paused){s.systemPause=true;v.pause()}}
function tryVideo(v){const s=videoState.get(v);if(s.visible&&!s.userPaused&&!document.hidden&&!reducedMotion.matches)v.play().catch(()=>{});}
pisonVideos.forEach(v=>{
 const s={visible:false,userPaused:false,systemPause:false};videoState.set(v,s);
 v.muted=true;v.autoplay=false;
 pauseVideo(v);
 v.addEventListener('pause',()=>{if(s.systemPause)s.systemPause=false;else if(s.visible)s.userPaused=true});
 v.addEventListener('play',()=>{s.userPaused=false;pisonVideos.forEach(other=>{if(other!==v)pauseVideo(other)})});
});
const demoObserver=new IntersectionObserver(entries=>{entries.forEach(e=>{const s=videoState.get(e.target);s.visible=e.intersectionRatio>=.3;if(s.visible)tryVideo(e.target);else pauseVideo(e.target)})},{threshold:[0,.3]});
pisonVideos.forEach(v=>demoObserver.observe(v));
document.addEventListener('visibilitychange',()=>pisonVideos.forEach(v=>document.hidden?pauseVideo(v):tryVideo(v)));
reducedMotion.addEventListener('change',()=>pisonVideos.forEach(v=>reducedMotion.matches?pauseVideo(v):tryVideo(v)));
const eyePlayback=document.querySelector('[data-eye-playback]');
if(eyePlayback){
 const film=document.getElementById('eye-preview-film');
 const update=()=>{eyePlayback.dataset.paused=String(film.paused);eyePlayback.setAttribute('aria-label',film.paused?eyePlayback.dataset.play:eyePlayback.dataset.pause)};
 film.addEventListener('play',update);
 film.addEventListener('pause',update);
 eyePlayback.addEventListener('click',()=>{
  const state=videoState.get(film);
  state.userPaused=!film.paused;
  if(film.paused)film.play().catch(update);else film.pause();
 });
 update();eyePlayback.hidden=false;
}
document.querySelectorAll('[data-video-target]').forEach(button=>button.addEventListener('click',async()=>{
 const v=document.getElementById(button.dataset.videoTarget);if(!v)return;
 videoState.get(v).userPaused=false;
 if(button.dataset.videoTime!==undefined){
  if(v.readyState<1){await new Promise(resolve=>{v.addEventListener('loadedmetadata',resolve,{once:true});v.addEventListener('error',resolve,{once:true});v.load()});}
  if(Number.isFinite(v.duration))v.currentTime=Math.min(Number(button.dataset.videoTime),v.duration);
 }
 v.scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'});
 try{await v.play()}catch{const status=document.getElementById('pison-video-status');if(status)status.textContent=status.dataset.playError}
}));
// Decision reasoning expands in the document, without an overlay or navigation.
const decisionButtons=[...document.querySelectorAll('[data-expand-decision]')];
function closeDecisions(){
 decisionButtons.forEach(button=>{button.setAttribute('aria-expanded','false');document.getElementById(button.dataset.expandDecision).hidden=true});
}
decisionButtons.forEach(button=>button.addEventListener('click',()=>{
 const wasOpen=button.getAttribute('aria-expanded')==='true';
 closeDecisions();
 if(!wasOpen){
  button.setAttribute('aria-expanded','true');
  const panel=document.getElementById(button.dataset.expandDecision);panel.hidden=false;
  requestAnimationFrame(()=>{panel.scrollIntoView({block:'nearest',behavior:reducedMotion.matches?'instant':'smooth'})});
 }
}));
document.querySelectorAll('[data-close-decision]').forEach(button=>button.addEventListener('click',()=>{
 const trigger=document.getElementById(button.dataset.closeDecision);closeDecisions();trigger.focus({preventScroll:true});
 if(trigger.getBoundingClientRect().top<120)trigger.scrollIntoView({block:'center',behavior:reducedMotion.matches?'instant':'smooth'});
}));

// Scroll-scrubbed narratives, with explicit keyboard controls and a static motion fallback.
const pisonStories=[...document.querySelectorAll('[data-scroll-story]')];
const compactStory=matchMedia('(max-width:900px)');
function showStoryStep(story,step,staticMode=false){
 const count=Number(story.dataset.stepCount);step=Math.max(0,Math.min(count-1,step));
 const changed=Number(story.dataset.activeStep)!==step||story.dataset.static!==String(staticMode);
 story.dataset.activeStep=String(step);story.dataset.static=String(staticMode);
 if(!changed)return;
 story.querySelectorAll('[data-stage-copy]').forEach(el=>{el.hidden=Number(el.dataset.stageCopy)!==step});
 story.querySelectorAll('[data-scene-step]').forEach(button=>{if(Number(button.dataset.sceneStep)===step)button.setAttribute('aria-current','step');else button.removeAttribute('aria-current')});
 story.querySelectorAll('[data-reveal-at]').forEach(el=>{const show=staticMode||Number(el.dataset.revealAt)<=step;el.classList.toggle('is-revealed',show);el.setAttribute('aria-hidden',String(!show))});
 story.querySelectorAll('[data-tech-panel]').forEach(el=>{el.hidden=Number(el.dataset.techPanel)!==step});
 const thread=story.querySelector('.pison-chat-thread');
 if(thread){
  if(step===0||staticMode)thread.scrollTop=0;
  else {const last=[...thread.querySelectorAll('.is-revealed')].at(-1);if(last)thread.scrollTop=Math.max(0,thread.scrollTop+last.getBoundingClientRect().bottom-thread.getBoundingClientRect().top-thread.clientHeight+12)}
 }
}
let storyTick=false;
function updateStories(){
 storyTick=false;
 pisonStories.forEach(story=>{
  const staticMode=reducedMotion.matches||compactStory.matches;
  if(staticMode){showStoryStep(story,Number(story.dataset.activeStep)||0,true);return}
  const r=story.getBoundingClientRect(),scene=story.querySelector('.pison-sticky-scene');
  const top=parseFloat(getComputedStyle(scene).top)||122;
  const distance=Math.max(1,r.height-scene.offsetHeight);
  const progress=Math.max(0,Math.min(1,(top-r.top)/distance));
  const step=Math.min(Number(story.dataset.stepCount)-1,Math.floor(progress*Number(story.dataset.stepCount)));
  showStoryStep(story,step);
 });
}
function queueStories(){if(!storyTick){storyTick=true;requestAnimationFrame(updateStories)}}
pisonStories.forEach(story=>{
 showStoryStep(story,0,reducedMotion.matches||compactStory.matches);
 new IntersectionObserver(entries=>entries.forEach(e=>story.classList.toggle('is-in-view',e.isIntersecting))).observe(story);
 story.querySelectorAll('[data-scene-step]').forEach(button=>button.addEventListener('click',()=>{
  const step=Number(button.dataset.sceneStep);
  if(reducedMotion.matches||compactStory.matches){showStoryStep(story,step,true);return}
  const scene=story.querySelector('.pison-sticky-scene'),r=story.getBoundingClientRect();
  const top=parseFloat(getComputedStyle(scene).top)||122;
  const distance=Math.max(1,r.height-scene.offsetHeight);
  const target=window.scrollY+r.top-top+distance*((step+.1)/Number(story.dataset.stepCount));
  window.scrollTo({top:target,behavior:'smooth'});
 }));
});
if(pisonStories.length){window.addEventListener('scroll',queueStories,{passive:true});window.addEventListener('resize',()=>{pisonStories.forEach(story=>delete story.dataset.static);queueStories()});reducedMotion.addEventListener('change',queueStories);compactStory.addEventListener('change',queueStories);updateStories()}

// Keep chapter navigation accurate across the film and long conversation scene.
const pisonSections=[...document.querySelectorAll('.pison-case > section[id]')];
if(pisonSections.length){
 let chapterFrame=0;
 const chapterMap={'pison-concept':'pison-solution','pison-experience':'pison-solution'};
 function updateChapter(){
  chapterFrame=0;let active='pison-overview';
  for(const section of pisonSections)if(section.getBoundingClientRect().top<=190)active=chapterMap[section.id]||section.id;
  document.querySelectorAll('.pison-chapters a').forEach(link=>{if(link.hash==='#'+active)link.setAttribute('aria-current','location');else link.removeAttribute('aria-current')});
 }
 function queueChapter(){if(!chapterFrame)chapterFrame=requestAnimationFrame(updateChapter)}
 window.addEventListener('scroll',queueChapter,{passive:true});window.addEventListener('resize',queueChapter);updateChapter();
}

}
phoneView.addEventListener('change',()=>{
 if(phoneView.matches)document.querySelectorAll('video').forEach(video=>video.pause());
 else startDesktop();
});
startDesktop();

function liquidDotStyle() {
  return {
    ink: '#494949',
    pitch() {
      const host = window.frameElement;
      const scale = host && host.offsetWidth ? host.getBoundingClientRect().width / host.offsetWidth : 1;
      if (!scale) return 7.1;
      const width = Math.min(414, innerHeight * scale * .56, innerWidth * scale * .43);
      return width > 0 ? 1.55 * width / (90 * scale) : 7.1;
    },
    grain: (col, row) => ((col * 53 + row * 79 + col * row * 13) % 97) / 97,
    visible: (value, grain) => grain <= .26 + value * .66,
    radius: (pitch, value, grain) => pitch * (.125 + value * .128 + grain * .028),
    band: value => Math.min(4, Math.floor(value * 5)),
    opacity: band => .28 + band * .14
  };
}
// The half-tone and reveal share a single image placement so the paint stays registered.
(function mountFruitCollage() {
  const stage = document.querySelector('.fruit-stage');
  if (!stage) return;
  const source = stage.querySelector('img');
  const dots = stage.querySelector('.fruit-dots');
  const reveal = stage.querySelector('.fruit-reveal');
  const ink = dots.getContext('2d');
  const paint = reveal.getContext('2d');
  const sampler = document.createElement('canvas').getContext('2d', {willReadFrequently: true});
  if (!ink || !paint || !sampler) return;

  const dotStyle = liquidDotStyle();
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const linger = 720;
  let width, height, imageX, imageY, imageWidth, imageHeight, radius;
  let pointer = null;
  let trail = [];
  let frame = 0;
  let pinned = false;

  function layout() {
    if (!source.naturalWidth || !stage.clientWidth) return;
    width = stage.clientWidth;
    height = stage.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    for (const canvas of [dots, reveal]) {
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
    }
    ink.setTransform(dpr, 0, 0, dpr, 0, 0);
    paint.setTransform(dpr, 0, 0, dpr, 0, 0);
    radius = Math.min(76, Math.max(36, height * .22));
    const pitch = dotStyle.pitch();
    imageHeight = Math.min(height, width * source.naturalHeight / source.naturalWidth);
    imageWidth = imageHeight * source.naturalWidth / source.naturalHeight;
    imageX = width - imageWidth;
    imageY = height - imageHeight;

    // One averaged luminance sample per dot retains highlights on the grapes and basket weave.
    const cols = Math.ceil(width / pitch);
    const rows = Math.ceil(height / pitch);
    sampler.canvas.width = cols;
    sampler.canvas.height = rows;
    sampler.imageSmoothingQuality = 'high';
    sampler.drawImage(source, imageX / pitch, imageY / pitch, imageWidth / pitch, imageHeight / pitch);
    const pixels = sampler.getImageData(0, 0, cols, rows).data;
    ink.fillStyle = dotStyle.ink;
    for (let row = 0; row < rows; row++) {
      const y = (row + .5) * pitch;
      for (let col = 0; col < cols; col++) {
        const x = (col + .5) * pitch;
        const i = (row * cols + col) * 4;
        const alpha = pixels[i + 3] / 255;
        if (alpha < .15) continue;
        const luminance = (.2126 * pixels[i] + .7152 * pixels[i + 1] + .0722 * pixels[i + 2]) / 255;
        const shadow = Math.pow(1 - luminance, 1.65);
        const density = alpha * (.18 + .82 * shadow);
        if (density < 38 / 255) continue;
        const value = Math.sqrt(density);
        const grain = dotStyle.grain(col, row);
        if (!dotStyle.visible(value, grain)) continue;
        const fade = .52 + .48 * Math.min(1, x / (width * .38));
        ink.globalAlpha = fade * dotStyle.opacity(dotStyle.band(value));
        ink.beginPath();
        ink.arc(x, y, dotStyle.radius(pitch, value, grain), 0, Math.PI * 2);
        ink.fill();
      }
    }
    stage.disabled = false;
    pointer = null;
    trail = [];
    drawReveal(performance.now());
  }

  function stamp(point, strength) {
    const brush = paint.createRadialGradient(point.x, point.y, radius * .46, point.x, point.y, radius);
    brush.addColorStop(0, 'rgba(0,0,0,' + strength + ')');
    brush.addColorStop(1, 'transparent');
    paint.fillStyle = brush;
    paint.fillRect(point.x - radius, point.y - radius, radius * 2, radius * 2);
  }

  function drawReveal(now) {
    paint.clearRect(0, 0, width, height);
    if (pinned) {
      paint.drawImage(source, imageX, imageY, imageWidth, imageHeight);
      return;
    }
    trail = trail.filter(point => now - point.time < linger);
    for (const point of trail) stamp(point, (1 - (now - point.time) / linger) ** 2);
    if (pointer) stamp(pointer, 1);
    if (pointer || trail.length) {
      paint.globalCompositeOperation = 'source-in';
      paint.drawImage(source, imageX, imageY, imageWidth, imageHeight);
      paint.globalCompositeOperation = 'source-over';
    }
  }

  function wake() {
    if (frame) return;
    frame = requestAnimationFrame(now => {
      frame = 0;
      drawReveal(now);
      if (trail.length && !pinned) wake();
    });
  }

  stage.addEventListener('pointermove', event => {
    if (event.pointerType === 'touch' || pinned || stage.disabled) return;
    const bounds = stage.getBoundingClientRect();
    const next = {x:(event.clientX - bounds.left) * width / bounds.width,
                  y:(event.clientY - bounds.top) * height / bounds.height};
    if (pointer && !reducedMotion.matches) {
      const distance = Math.hypot(next.x - pointer.x, next.y - pointer.y);
      const steps = Math.ceil(distance / (radius * .3));
      const time = performance.now();
      for (let n = 0; n < steps; n++) {
        trail.push({x:pointer.x + (next.x - pointer.x) * n / steps,
                    y:pointer.y + (next.y - pointer.y) * n / steps, time});
      }
      trail = trail.slice(-30);
    }
    pointer = next;
    wake();
  });
  stage.addEventListener('pointerleave', () => {
    if (pointer && !reducedMotion.matches) trail.push({...pointer, time:performance.now()});
    pointer = null;
    wake();
  });
  stage.addEventListener('click', () => {
    pinned = !pinned;
    stage.setAttribute('aria-pressed', String(pinned));
    pointer = null;
    trail = [];
    wake();
  });
  source.addEventListener('load', layout);
  new ResizeObserver(layout).observe(stage);
  window.addEventListener('resize', layout);
  layout();
})();
