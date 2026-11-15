/** Campus Window: deterministic grab-and-throw platform defense, no DOM or clocks. */
export const WIDTH=720, HEIGHT=540, STEP=1/120, DURATION=180;
export const GROUND={x:60,y:490,w:660};
// Ledges create upper spawn lanes before actors descend to the ground goal.
export const PLATFORMS=[{x:360,y:220,w:220},{x:170,y:320,w:220},GROUND];
export const PADS=PLATFORMS.flatMap(p=>Array.from({length:Math.floor((p.w-48)/48)+1},(_,i)=>({x:p.x+24+i*48,y:p.y,lane:p===GROUND?'통로':p.y===220?'상부':'중간'}))).filter(p=>p.y!==GROUND.y||p.x>=145);
export const UNIT_CAP=48;
export const VARIANTS={normal:{name:'기본 티노',speed:1,hp:1},swift:{name:'질주 티노',speed:1.7,hp:1},tank:{name:'갑옷 티노',speed:.73,hp:3}};
// Pointer drops snap to the nearest visible surface, but keep the chosen horizontal position.
export function dropSite(x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y))return null;
 let best=null,dist=Infinity;
 for(const p of PLATFORMS){
  const min=p===GROUND?145:p.x+24,max=p.x+p.w-24;
  if(x<min-14||x>max+14||y<p.y-88||y>p.y+24)continue;
  const d=Math.abs(y-(p.y-24));
  if(d<dist){dist=d;best={x:Math.round(Math.max(min,Math.min(max,x))),y:p.y};}
 }
 return best;
}
export function facilitySite(f){return f.site??PADS[f.slot];}
export function occupiedSite(s,site){
 return Boolean(site)&&s.facilities.some(f=>{const a=facilitySite(f);return a.y===site.y&&Math.abs(a.x-site.x)<44;});
}
export const FACILITIES={signal:{name:'공학 방어탑',cost:40,description:'주변의 티노에게 감속장을 펼쳐요'},bumper:{name:'전자 공격탑',cost:55,description:'아래 통로를 겨냥해 티노를 밀쳐요'}};
export function createGame(){return {phase:'ready',time:0,hp:10,energy:75,units:[],facilities:[],events:[],nextId:1,nextSpawn:1.5,waveEvents:0,spawned:0,saved:0,leaked:0,held:null,score:0};}
export function command(s,action,arg){
 if(action==='start'&&s.phase==='ready'){s.phase='playing';return true;}
 if(action==='pause'&&s.phase==='playing'){if(s.held!==null)release(s,0,0);s.phase='paused';return true;}
 if(action==='resume'&&s.phase==='paused'){s.phase='playing';return true;}
 if(s.phase!=='playing')return false;
 if(action==='build'||action==='buildAt'){
  const m=action==='build'?/^(signal|bumper):(0|[1-9][0-9]*)$/.exec(String(arg)):null;
  const kind=m?.[1]??arg?.kind;if(!Object.hasOwn(FACILITIES,kind))return false;
  const slot=m?Number(m[2]):null;
  const site=m?PADS[slot]:action==='buildAt'?dropSite(arg?.x,arg?.y):null;
  const f=FACILITIES[kind];
  if(!site||occupiedSite(s,site)||s.energy<f.cost)return false;
  s.energy-=f.cost;s.facilities.push({kind,slot,site,cooldown:0});return true;
 }
 return false;
}
export function spawn(s,origin,kind){
 const n=s.spawned,t=s.time;
 origin??=t<15?'ground':(['ground','sky','platform','ground','platform'][n%5]);
 kind??=t>50&&n%7===0?'tank':t>20&&n%4===0?'swift':'normal';
 const def=VARIANTS[kind];const ledge=PLATFORMS[n%2];
 const place=origin==='sky'?{x:544+n%6*22,y:-34,vx:-18,grounded:false}:origin==='platform'?{x:ledge.x+ledge.w-28,y:ledge.y-26,vx:0,grounded:true}:{x:680,y:464,vx:0,grounded:true};
 const u={id:s.nextId++,...place,kind,origin,hp:def.hp,maxHp:def.hp,vy:0,r:26,facing:-1,held:false,thrown:false,age:0,flash:0};
 s.units.push(u);s.spawned++;return u;
}
export function grab(s,x,y,hitId=null){if(s.phase!=='playing'||s.held!==null||!Number.isFinite(x)||!Number.isFinite(y))return null;const choices=s.units.filter(u=>Math.abs(u.x-x)<52&&Math.abs(u.y-y)<57).sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y));const u=hitId===null?choices[0]:choices.find(v=>v.id===hitId);if(!u)return null;u.held=true;u.grounded=false;u.vx=0;u.vy=0;s.held=u.id;return u.id;}
export function drag(s,x,y){const u=s.units.find(u=>u.id===s.held);if(s.phase!=='playing'||!u||!Number.isFinite(x)||!Number.isFinite(y))return false;const delta=x-u.x;if(Math.abs(delta)>.1)u.facing=Math.sign(delta);u.x=Math.max(-40,Math.min(WIDTH+40,x));u.y=Math.max(30,Math.min(HEIGHT-30,y));return true;}
export function release(s,vx,vy){const u=s.units.find(u=>u.id===s.held);if(!u)return false;u.held=false;u.thrown=true;u.vx=Math.max(-900,Math.min(900,Number.isFinite(vx)?vx:0));u.vy=Math.max(-750,Math.min(750,Number.isFinite(vy)?vy:0));if(Math.abs(u.vx)>.1)u.facing=Math.sign(u.vx);s.held=null;return true;}
const progress=time=>Math.max(0,Math.min(1,Number.isFinite(time)?time/DURATION:0));
export function spawnInterval(time){return 3.4-2.85*progress(time);}
export function walkSpeed(time){return 28+38*progress(time);}
export function scoreGame(s){return s.saved*100+(s.phase==='won'?1000+s.hp*100:0);}
export function step(s,dt=STEP){if(s.phase!=='playing')return;dt=Math.max(0,Math.min(.05,Number.isFinite(dt)?dt:0));s.time+=dt;s.energy=Math.min(150,s.energy+dt*1.5);s.events=s.events.filter(e=>s.time-e.at<.65);
 if(s.time<DURATION&&s.time>=s.nextSpawn&&s.units.length<UNIT_CAP){const n=s.waveEvents++;const burst=s.time>=120&&n%3===0?3:s.time>=72&&n%3===0?2:1;for(let i=0;i<burst&&s.units.length<UNIT_CAP;i++)spawn(s);s.nextSpawn=s.time+spawnInterval(s.time);}
 for(const f of s.facilities)f.cooldown=Math.max(0,f.cooldown-dt);
 for(const u of s.units){u.age+=dt;u.flash=Math.max(0,u.flash-dt);if(u.held)continue;
 const oldFeet=u.y+u.r;let slowed=false;
 for(const f of s.facilities){const pad=facilitySite(f),dx=u.x-pad.x,dy=u.y+u.r-pad.y;
 if(Math.abs(dx)>126||Math.abs(dy)>114)continue;
 if(f.kind==='signal'&&dx*dx/15876+dy*dy/12996<=1){
  slowed=true;if(f.cooldown<=0){f.cooldown=1.05;s.events.push({at:s.time,kind:'field',x:pad.x,y:pad.y-5,toX:u.x,toY:u.y});}
 }else if(f.kind==='bumper'&&f.cooldown<=0&&!u.thrown&&u.flash===0){
  u.hp--;u.flash=.26;f.cooldown=1.45;
  if(u.hp<=0){u.vx=420;u.vy=-390;u.grounded=false;u.thrown=true;}
  else{u.vx=110;u.vy=-130;u.grounded=false;}
  s.events.push({at:s.time,kind:'pulse',x:pad.x,y:pad.y-40,toX:u.x,toY:u.y});
 }}
 u.slowed=slowed;
 if(u.grounded&&!u.thrown)u.vx=-walkSpeed(s.time)*VARIANTS[u.kind].speed*(slowed?.48:1);
 if(Math.abs(u.vx)>.1)u.facing=Math.sign(u.vx);
 u.vy+=900*dt;u.x+=u.vx*dt;u.y+=u.vy*dt;u.grounded=false;
 for(const p of PLATFORMS){if(u.vy>=0&&oldFeet<=p.y+2&&u.y+u.r>=p.y&&u.x>p.x&&u.x<p.x+p.w){u.y=p.y-u.r;u.vy=0;u.grounded=true;if(u.thrown){u.vx*=Math.pow(.08,dt);if(Math.abs(u.vx)<35)u.thrown=false;}break;}}
 if(!u.grounded)u.vx*=Math.pow(.85,dt);
 if(u.x>WIDTH+35||u.x< -35||u.y>HEIGHT+65){u.done=true;s.saved++;s.energy=Math.min(150,s.energy+5);s.events.push({at:s.time,x:Math.max(40,Math.min(WIDTH-40,u.x)),y:Math.min(HEIGHT-30,u.y),text:'+100 잘 가!'});}
 else if(u.grounded&&u.y>400&&u.x<105){u.done=true;s.hp--;s.leaked++;s.events.push({at:s.time,x:100,y:440,text:'F 시험지 -1'});}
 }
 s.units=s.units.filter(u=>!u.done);if(s.held!==null&&!s.units.some(u=>u.id===s.held))s.held=null;
 if(s.hp<=0){s.phase='lost';s.held=null;for(const u of s.units)u.held=false;}
 else if(s.time>=DURATION&&!s.units.length)s.phase='won';s.score=scoreGame(s);
}
