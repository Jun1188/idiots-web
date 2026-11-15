import {PLATFORMS,facilitySite,GROUND} from './engine.mjs';
export async function loadArt(){const art={};await Promise.all(Object.entries({background:'campus-battlefield.png',tino:'tino-mini.png',signal:'barricade.svg',bumper:'turret.svg',goal:'professor-goal.svg',fieldFx:'defense-field.svg',sparkFx:'attack-spark.svg'}).map(async([key,file])=>{const im=new Image();im.src=new URL('art/'+file,import.meta.url);await im.decode();art[key]=im;}));return art;}
// Source walking and flying frames face right (nose right, dorsal spines left).
export function facingDirection(u){return Math.abs(u.vx)>.1?Math.sign(u.vx):(u.facing===1?1:-1);}
export function createRenderer(canvas,art,reduced=false){const c=canvas.getContext('2d');canvas.width=720;canvas.height=540;c.imageSmoothingEnabled=false;function draw(s){c.clearRect(0,0,720,540);c.fillStyle='#cfddd9';c.fillRect(0,0,720,540);c.globalAlpha=.4;c.drawImage(art.background,0,0,720,360);c.globalAlpha=1;
 // Upper transit decks flow into the broad ground promenade.
 for(const [i,p] of PLATFORMS.entries()){const ground=p===GROUND;c.fillStyle='#315461';c.fillRect(p.x-8,p.y,p.w+16,8);c.fillStyle=ground?'#99aaa5':'#c1c9b5';c.fillRect(p.x,p.y+8,p.w,ground?42:25);c.fillStyle='#73958c';c.fillRect(p.x,p.y+29,p.w,4);for(let x=p.x+12;x<p.x+p.w-15;x+=35){c.fillStyle=ground?'#b8c5b9':'#547e89';c.fillRect(x,p.y+12,24,ground?2:12);}if(!ground){c.fillStyle='#78948d';c.fillRect(p.x+12,p.y+33,8,GROUND.y-p.y-33);c.fillRect(p.x+p.w-20,p.y+33,8,GROUND.y-p.y-33);}}
 // A fictional professor, tweed jacket and graded papers form the protected goal.
 c.drawImage(art.goal,19,346,112,144);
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
