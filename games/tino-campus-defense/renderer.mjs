import {WIDTH,HEIGHT,GROUND,PLATFORMS,ZONES,RECOVERY_X,SKY_RETURN_Y,facilitySite} from './engine.mjs';
export async function loadArt(){const art={};await Promise.all(Object.entries({background:'campus-panorama.svg',tino:'tino-mini.png',signal:'barricade.svg',bumper:'turret.svg',goal:'professor-goal.svg',fieldFx:'defense-field.svg',sparkFx:'attack-spark.svg'}).map(async([key,file])=>{const im=new Image();im.src=new URL('art/'+file,import.meta.url);await im.decode();art[key]=im;}));return art;}
// Source walking and flying frames face right (nose right, dorsal spines left).
export function facingDirection(u){return Math.abs(u.vx)>.1?Math.sign(u.vx):(u.facing===1?1:-1);}
// Two authored profiles per campus zone. The primary dark line is at the
// exact physical surface; glass, ribs, arches and planters are scenery beneath it.
const deckLooks={
 lower:{accent:'#d1aa76',body:'#8e7566',shade:'#655b4d',shape:'canopy'},
 court:{accent:'#c7b08b',body:'#8d8a71',shade:'#686e58',shape:'stone'},
 loft:{accent:'#d7bc8c',body:'#8e7568',shade:'#69584f',shape:'loft'},
 arcade:{accent:'#c5c9ab',body:'#688c81',shade:'#426860',shape:'loggia'},
 middle:{accent:'#a7c5b4',body:'#678581',shade:'#496464',shape:'arcade'},
 bridge:{accent:'#b3ccd3',body:'#577c86',shade:'#3d5967',shape:'truss'},
 upper:{accent:'#b6d7cf',body:'#4f7e81',shade:'#3c656b',shape:'glass'},
 east:{accent:'#d4c896',body:'#627779',shade:'#405b63',shape:'terminal'},
};
function polygon(c,points,fill){c.fillStyle=fill;c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.closePath();c.fill();}
function deckSupports(c,p,look){
 const {x,y,w}=p,bottom=GROUND.y,top=y+24,span=bottom-top;
 if(look.shape==='loft'){
  // Cantilever shelf: a knuckle bracket rather than two copies of a tower leg.
  polygon(c,[[x+8,top-2],[x+w*.68,top-2],[x+w*.68,top+7],[x+35,top+7],[x+12,top+40],[x+8,top+40]],'#897769');
  c.fillStyle='#998d78';c.fillRect(x+5,top+28,8,bottom-top-28);return;
 }
 if(look.shape==='loggia'){
  const repeat=56;
  for(let px=x+10;px<x+w-46;px+=repeat){
   const y2=top+42;
   polygon(c,[[px,top],[px+54,top],[px+54,y2],[px+47,y2],[px+47,top+22],[px+39,top+13],[px+17,top+13],[px+8,top+22],[px+8,y2],[px,y2]],'#7e9b90');
  }
  return;
 }
 const positions=look.shape==='stone'?[x+20,x+w*.48,x+w-24]:[x+18,x+w-25];
 for(const sx of positions){
  c.fillStyle=look.shape==='stone'?'#879680':'#789287';c.fillRect(sx,top,12,span);
  c.fillStyle='#a5b29b';c.fillRect(sx,top,3,span);
  c.fillStyle='#83a092';c.fillRect(sx-6,bottom-7,25,7);
 }
 if(look.shape==='stone'){
  c.fillStyle='#909d86';c.fillRect(x+12,y+29,w-24,11);c.fillRect(x+25,y+42,w-53,6);
 } else if(look.shape==='arcade'){
  for(let px=x+33;px<x+w-22;px+=53){
   polygon(c,[[px,top],[px+24,top],[px+24,top+5],[px+12,top+5],[px,top+16]],'#8da699');
  }
  c.fillStyle='#829c91';c.fillRect(x+16,top+51,w-36,4);
 } else if(look.shape==='truss'||look.shape==='terminal'){
  c.strokeStyle='#809d93';c.lineWidth=4;const braceY=y+(look.shape==='terminal'?112:74);
  c.beginPath();c.moveTo(x+23,top);c.lineTo(x+w*.32,braceY);c.lineTo(x+w*.59,top);
  c.lineTo(x+w-19,braceY);c.stroke();
  if(look.shape==='terminal'){c.fillStyle='#77998f';c.fillRect(x+45,top+63,w-89,5);}
 } else if(look.shape==='glass'){
  c.fillStyle='#8ca99f';c.fillRect(x+23,top+55,w-43,4);
 }
}
function drawDeck(c,p,look){
 const {x,y,w}=p;
 c.fillStyle='#294b53';c.fillRect(x,y,w,9);
 c.fillStyle=look.accent;c.fillRect(x+2,y+2,w-4,3);
 if(look.shape==='canopy'){
  polygon(c,[[x+1,y+9],[x+w-1,y+9],[x+w-23,y+27],[x+29,y+27]],look.body);
  for(let px=x+25;px<x+w-13;px+=30){
   polygon(c,[[px,y+10],[px+19,y+10],[px+8,y+23],[px-7,y+23]],look.accent);
  }
  c.fillStyle=look.shade;c.fillRect(x+29,y+27,w-52,5);
 } else if(look.shape==='stone'){
  c.fillStyle=look.body;c.fillRect(x+4,y+9,w-8,25);
  for(let px=x+12;px<x+w-18;px+=28){
   c.fillStyle=look.accent;c.fillRect(px,y+11,18,5);
   c.fillStyle=look.shade;c.fillRect(px+6,y+24,18,4);
  }
  c.fillStyle='#8ca28a';c.fillRect(x+5,y+27,34,5);c.fillRect(x+w-39,y+27,34,5);
 } else if(look.shape==='loft'){
  polygon(c,[[x+1,y+9],[x+w-2,y+9],[x+w-9,y+20],[x+15,y+20]],look.body);
  c.fillStyle=look.shade;c.fillRect(x+16,y+20,w-27,5);
  c.fillStyle=look.accent;
  for(let px=x+16;px<x+w-13;px+=18)c.fillRect(px,y+11,12,4);
 } else if(look.shape==='loggia'){
  c.fillStyle=look.body;c.fillRect(x+1,y+8,w-2,18);
  for(let px=x+7;px<x+w-25;px+=25){
   c.fillStyle=look.shade;c.fillRect(px,y+11,17,8);
   c.fillStyle=look.accent;c.fillRect(px+2,y+12,12,3);
  }
  c.fillStyle=look.shade;c.fillRect(x+5,y+24,w-10,4);
 } else if(look.shape==='arcade'){
  c.fillStyle=look.body;c.fillRect(x+2,y+9,w-4,27);
  for(let px=x+11;px<x+w-24;px+=34){
   polygon(c,[[px,y+29],[px,y+20],[px+6,y+14],[px+20,y+14],[px+25,y+20],[px+25,y+29]],look.shade);
   c.fillStyle=look.accent;c.fillRect(px+7,y+16,12,3);
  }
  c.fillStyle=look.shade;c.fillRect(x+2,y+31,w-4,5);
 } else if(look.shape==='truss'){
  c.fillStyle=look.shade;c.fillRect(x+2,y+9,w-4,29);
  for(let px=x+12;px<x+w-16;px+=29){
   polygon(c,[[px,y+11],[px+24,y+11],[px+13,y+29]],look.body);
   polygon(c,[[px+13,y+29],[px+25,y+12],[px+25,y+29]],look.accent);
  }
  c.fillStyle=look.body;c.fillRect(x+4,y+31,w-8,5);
 } else if(look.shape==='glass'){
  c.fillStyle=look.body;c.fillRect(x+2,y+9,w-4,26);
  for(let px=x+9;px<x+w-14;px+=22){
   c.fillStyle=look.accent;c.fillRect(px,y+11,17,15);
   c.fillStyle='#d7e3cc';c.fillRect(px+2,y+13,4,10);
   c.fillStyle='#82b5b3';c.fillRect(px,y+23,17,3);
  }
  c.fillStyle=look.shade;c.fillRect(x+4,y+30,w-8,5);
 } else {
  polygon(c,[[x+3,y+9],[x+w-3,y+9],[x+w-19,y+35],[x+18,y+35]],look.body);
  c.fillStyle=look.shade;c.fillRect(x+24,y+12,w-46,18);
  for(let px=x+36;px<x+w-31;px+=21){
   c.fillStyle=look.accent;c.fillRect(px,y+18,11,4);
   c.fillStyle='#9cac9e';c.fillRect(px+2,y+24,6,3);
  }
 }
 // A pair of cap lamps tie the six authored profiles together.
 c.fillStyle='#274650';c.fillRect(x,y+7,6,18);c.fillRect(x+w-6,y+7,6,18);
 c.fillStyle='#e1cf91';c.fillRect(x+2,y+12,2,5);c.fillRect(x+w-4,y+12,2,5);
}
function drawGround(c){
 const {x,y,w}=GROUND;
 c.fillStyle='#274648';c.fillRect(x,y,w,8);
 c.fillStyle='#c5c59e';c.fillRect(x,y+2,w,2);
 c.fillStyle='#7a9081';c.fillRect(x,y+8,w,HEIGHT-y-8);
 c.fillStyle='#6b8179';c.fillRect(x,y+21,w,5);c.fillRect(x,y+38,w,3);
 for(let px=x;px<x+w;px+=39){
  c.fillStyle='#98a28d';c.fillRect(px,y+10,Math.min(34,x+w-px),5);
 }
 // Small painted chevrons on the actual ground flow, not extra colliders.
 c.fillStyle='#d9d6ab';
 for(let px=x+147;px<RECOVERY_X-72;px+=96){
  c.beginPath();c.moveTo(px,y+12);c.lineTo(px+7,y+7);c.lineTo(px+13,y+7);c.lineTo(px+6,y+12);c.lineTo(px+13,y+17);c.lineTo(px+7,y+17);c.fill();
 }
}
function recoveryCue(c){
 const x=RECOVERY_X,y=SKY_RETURN_Y;
 const sideFade=c.createLinearGradient(x-66,0,x,0);
 sideFade.addColorStop(0,'#e0ecca03');sideFade.addColorStop(1,'#e4f5c66a');
 c.fillStyle=sideFade;c.fillRect(x-66,90,WIDTH-(x-66),GROUND.y-90);
 const skyFade=c.createLinearGradient(0,0,0,y);
 skyFade.addColorStop(0,'#daeddb38');skyFade.addColorStop(1,'#e8f3d73b');
 c.fillStyle=skyFade;c.fillRect(0,0,WIDTH,y);
 c.lineWidth=2;c.setLineDash([4,11]);c.strokeStyle='#3b6a666c';
 c.beginPath();c.moveTo(0,y);c.lineTo(WIDTH,y);c.stroke();
 c.strokeStyle='#496d68';c.beginPath();c.moveTo(x,90);c.lineTo(x,GROUND.y);c.stroke();c.setLineDash([]);
 for(const cy of [105,GROUND.y-55]){
  polygon(c,[[x-29,cy-6],[x-24,cy-6],[x-17,cy],[x-24,cy+6],[x-29,cy+6],[x-22,cy]],'#436b65');
 }
 // Each crop has a high throw cue; the pale sky strip is never a walkable ledge.
 for(const zone of ZONES)for(const dx of [-95,95]){
  const xx=zone.focus+dx,yy=y-11;
  polygon(c,[[xx-10,yy+4],[xx,yy-6],[xx+10,yy+4],[xx+5,yy+4],[xx,yy-1],[xx-5,yy+4]],'#547974');
 }
}
export function createRenderer(canvas,art,reduced=false){
 const c=canvas.getContext('2d');
 canvas.width=WIDTH;canvas.height=HEIGHT;c.imageSmoothingEnabled=false;
 function draw(s){
  c.clearRect(0,0,WIDTH,HEIGHT);
  c.drawImage(art.background,0,0,WIDTH,HEIGHT);
  recoveryCue(c);
  const decks=PLATFORMS.filter(p=>p!==GROUND);
  for(const p of decks)deckSupports(c,p,deckLooks[p.id]||deckLooks.middle);
  for(const p of decks)drawDeck(c,p,deckLooks[p.id]||deckLooks.middle);
  drawGround(c);
 // A fictional professor, tweed jacket and graded papers form the protected goal.
 c.drawImage(art.goal,19,GROUND.y-144,112,144);
 for(const f of s.facilities){const p=facilitySite(f);
  if(f.kind==='signal'){c.fillStyle='#52e1b523';c.beginPath();c.ellipse(p.x,p.y-6,125,105,0,0,Math.PI*2);c.fill();c.strokeStyle='#66ffe450';c.setLineDash([6,8]);c.stroke();c.setLineDash([]);}
  c.drawImage(art[f.kind],p.x-22,p.y-54,44,54);
 }
 for(const u of s.units){const rate=u.kind==='swift'?13:7;
  const rect=u.held||!u.grounded?[98,543,343,361]:(Math.floor(s.time*rate)%2?[590,58,336,375]:[1106,57,341,379]);
  c.save();c.translate(u.x,u.y);if(u.thrown&&!u.grounded&&!reduced)c.rotate(Math.max(-.45,Math.min(.45,u.vx/1500)));c.scale(facingDirection(u),1);
  if(u.slowed){c.strokeStyle='#5bffd6';c.lineWidth=2;c.beginPath();c.ellipse(0,25,24,7,0,0,Math.PI*2);c.stroke();}
  if(u.kind==='swift'){c.fillStyle='#ffd27c';c.fillRect(-38,-1,22,4);c.fillStyle='#ff8155';c.fillRect(-34,7,13,3);c.filter='hue-rotate(310deg) saturate(1.55)';}
  if(u.kind==='tank')c.filter='hue-rotate(140deg) saturate(.75)';
  c.drawImage(art.tino,...rect,-34,-43,68,73);c.filter='none';
  if(u.kind==='tank'){c.fillStyle='#273d68';c.fillRect(-24,-4,24,18);c.fillStyle='#657cbc';c.fillRect(-24,-4,24,6);c.fillStyle='#c6dcff';c.fillRect(-18,0,3,3);c.fillRect(-7,0,3,3);}
  if(u.kind==='swift'){c.fillStyle='#f77b42';c.fillRect(-11,-10,20,6);c.fillStyle='#ffe282';c.fillRect(-16,-9,16,3);}
  c.restore();
  if(u.kind==='tank'){for(let i=0;i<u.maxHp;i++){c.fillStyle=i<u.hp?'#e6dbff':'#4c4e61';c.fillRect(u.x-13+i*9,u.y-47,7,3);}}
 }
 const activeFx=new Set();
 for(const e of s.events){const age=s.time-e.at;
  if(e.kind==='pulse'||e.kind==='field'){const alpha=Math.max(0,1-age/(e.kind==='field'?.56:.34));if(!alpha)continue;
   c.save();c.globalAlpha=alpha;c.strokeStyle=e.kind==='field'?'#63ffe1':'#ffce80';c.lineWidth=e.kind==='field'?3:4;
   if(e.kind==='pulse'){c.beginPath();c.moveTo(e.x,e.y);c.lineTo(e.toX,e.toY);c.stroke();}
   const field=e.kind==='field',gfx=field?art.fieldFx:art.sparkFx;
   const frame=reduced?1:Math.max(0,Math.min(3,Math.floor(age/(field?.14:.085))));
   if(gfx){
    const w=field?250:62,h=field?116:62,x=field?e.x:e.toX,y=field?e.y-24:e.toY;
    c.drawImage(gfx,frame*32,0,32,32,x-w/2,y-h/2,w,h);
    activeFx.add(e.kind);
   }
   c.restore();
  }else{c.fillStyle='#234d48';c.font='bold 16px system-ui';c.fillText(e.text,e.x,e.y-age*30);}
 }
 const signature=Array.from(activeFx).join(' ');if(canvas.dataset&&canvas.dataset.activeTowerEffects!==signature)canvas.dataset.activeTowerEffects=signature;
 }return {render:draw,destroy(){}};}